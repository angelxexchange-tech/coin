import mongoose from 'mongoose';
import dns from 'dns';

// Force Node.js to use Google DNS for SRV lookups
dns.setServers(['8.8.8.8', '8.8.4.4']);

const MONGODB_URI = process.env.MONGO_DB_URI;

if (!MONGODB_URI) {
  throw new Error('Please define the DATABASE_URL or MONGO_DB_URI environment variable inside .env.local');
}

let cached = global.mongoose;

if (!cached) {
  cached = global.mongoose = { conn: null, promise: null, indexBuilds: new Map() };
}

// Models are imported before the connection opens, and with bufferCommands off Mongoose's
// automatic index build fails silently at that point, so unique indexes (wallet per user,
// unique Txid, ...) would never be created. Build each model's indexes once per process,
// after connecting. createIndexes() only adds missing indexes and is a no-op otherwise.
function ensureIndexes() {
  return Promise.all(Object.values(mongoose.models).map((model) => {
    if (!cached.indexBuilds.has(model.modelName)) {
      cached.indexBuilds.set(
        model.modelName,
        model.createIndexes().catch((err) => {
          // 85/86: an index with this name exists with older options. For users that's the
          // pre-mobile-login email index, which lib/userIndexes.js replaces on the first login.
          if (model.modelName === 'User' && (err.code === 85 || err.code === 86)) {
            console.warn('Legacy users.email_1 index found; it is replaced on the first login (or run scripts/migrate-mobile-login.mjs).');
            return;
          }
          console.error(`⚠️ Could not build indexes for ${model.modelName}:`, err.message);
        })
      );
    }
    return cached.indexBuilds.get(model.modelName);
  }));
}

async function dbConnect() {
  if (cached.conn) {
    await ensureIndexes();
    return cached.conn;
  }

  if (!cached.promise) {
    const opts = {
      bufferCommands: false,
      family: 4,
    };

    cached.promise = mongoose.connect(MONGODB_URI, opts).then((mongoose) => {
      return mongoose;
    }).catch((err) => {
      cached.promise = null;
      throw err;
    });
  }
  cached.conn = await cached.promise;
  await ensureIndexes();
  return cached.conn;
}

export default dbConnect;
