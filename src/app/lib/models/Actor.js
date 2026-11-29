import mongoose from 'mongoose';

// Snapshot of the admin/moderator who acted, so records stay readable if the account is deleted
export const ActorSchema = new mongoose.Schema({
  id: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
  email: String,
  role: String,
}, { _id: false });

// From the session returned by verifyAdminCookie
export const actorRef = (admin) => ({ id: admin.id, email: admin.email, role: admin.role });
