import mongoose from 'mongoose';

const AdminSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['admin', 'agent', 'moderator'], default: 'admin' },
  // Brute-force protection for sign in
  failedLogins: { type: Number, default: 0 },
  lockUntil: { type: Date, default: null },
  // Bumped on password change or "sign out other sessions" so existing sessions stop working
  tokenVersion: { type: Number, default: 0 },
  // A disabled account can't sign in and its sessions stop working
  disabled: { type: Boolean, default: false },
  // Agent mode: unique referral code, separate custom commission %, and paid total tracker
  agent: {
    enabled: { type: Boolean, default: true },
    code: { type: String },
    commissionPercent: { type: Number, default: 0 },
    paidTotal: { type: Number, default: 0 },
  },
  // Two-factor login: secrets encrypted, recovery codes hashed
  totp: {
    enabled: { type: Boolean, default: false },
    secret: { type: String, default: null },
    pendingSecret: { type: String, default: null },
    enabledAt: { type: Date, default: null },
    lastStep: { type: Number, default: null },
    recoveryCodes: { type: [String], default: undefined },
  },
}, { timestamps: true });

AdminSchema.index({ 'agent.code': 1 }, { unique: true, partialFilterExpression: { 'agent.code': { $type: 'string' } } });

export default mongoose.models.Admin || mongoose.model('Admin', AdminSchema);
