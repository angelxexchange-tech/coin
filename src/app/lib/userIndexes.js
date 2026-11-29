// Explicit extension so scripts/migrate-mobile-login.mjs can import this under plain Node
import User from './models/User.js';

// Databases created before mobile login have a plain unique index on email, which treats
// every account without an email as a duplicate (null) and would block all new signups.
// This replaces it with the partial index from the schema and makes sure the mobile index exists.
// Safe to run repeatedly; it runs once per server process before the first signup.
let ensured = null;

export function ensureUserIndexes() {
  if (!ensured) {
    ensured = migrateIndexes().catch((err) => {
      ensured = null; // retry on the next request
      throw err;
    });
  }
  return ensured;
}

async function migrateIndexes() {
  const indexes = await User.collection.indexes();
  const email = indexes.find((i) => i.name === 'email_1');
  if (email && !email.partialFilterExpression) {
    await User.collection.dropIndex('email_1');
    console.log('Dropped legacy non-partial unique index users.email_1');
  }
  // Creates any missing schema indexes (email/mobile partial unique); never drops others
  try {
    await User.createIndexes();
  } catch (err) {
    // Usually duplicate mobiles left over from the old free-text profile field.
    // Signups keep working (the routes check for an existing number first); fix the data with
    // `node scripts/migrate-mobile-login.mjs` so the database can enforce uniqueness too.
    console.error('⚠️ Could not create unique user indexes; run scripts/migrate-mobile-login.mjs:', err.message);
  }
}
