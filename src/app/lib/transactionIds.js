import crypto from 'crypto';

// Transaction IDs are a prefix and 14 digits: DEP12345678901234, SELL12345678901234
export const newTransactionId = (prefix) => `${prefix}${crypto.randomInt(1e6, 1e7)}${crypto.randomInt(1e6, 1e7)}`;
