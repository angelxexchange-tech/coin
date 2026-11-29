// Selling USDT for INR and withdrawing USDT back out to a crypto wallet are different
// products, but both are stored as Transaction type "SELL" (the admin queue, analytics and
// permissions are all built on that type, so it stays as it is). What separates them is the
// destination: a bank sell carries network "BANK" and real bankDetails, while a crypto
// withdrawal carries the chain, "TRC20" or "ERC20", and a wallet address.
//
// This is the single place that knows that rule, so the history screens can show one kind
// each: sells in Exchange history, withdrawals in Withdraw history.

export const BANK_NETWORK = 'BANK';

// Sell rows predating the network field have no network. Bank sales were the original
// product, so treat a missing network as a bank sell rather than a withdrawal.
const NO_NETWORK = [null, '', BANK_NETWORK];

// True when this transaction pays out to a crypto wallet rather than to a bank account
export function isCryptoPayout(tx) {
  const network = tx?.network ? String(tx.network).toUpperCase() : null;
  return Boolean(network) && network !== BANK_NETWORK;
}

// What the user sees it as, regardless of how it is stored
export function kindOf(tx) {
  if (tx?.type !== 'SELL') return tx?.type || null;
  return isCryptoPayout(tx) ? 'WITHDRAW' : 'SELL';
}

// Mongo filter fragments for the two halves of type "SELL"
export const BANK_SELL_MATCH = { type: 'SELL', network: { $in: NO_NETWORK } };
export const CRYPTO_WITHDRAW_MATCH = { type: 'SELL', network: { $nin: NO_NETWORK } };

// The filter for a ?type= value on the history API, or null for an unknown type
export function matchForType(type) {
  switch (String(type || '').toUpperCase()) {
    case 'SELL':
      return BANK_SELL_MATCH;
    case 'WITHDRAW':
    case 'WITHDRAWAL':
      return CRYPTO_WITHDRAW_MATCH;
    case '':
      return null;
    default:
      return { type: String(type).toUpperCase() };
  }
}

// ── Admin queues ────────────────────────────────────────────────────────
// Three queues over two stored types. SELL and WITHDRAW are both type "SELL" in the
// database (changing that would hide every open request from the admin queue), separated
// by where the money goes.

export const QUEUES = ['DEPOSIT', 'SELL', 'WITHDRAW'];

// The channel a queue works on, as sent by the admin pages (?channel=)
export const CHANNEL = { BANK: 'BANK', CRYPTO: 'CRYPTO' };

export function channelOf(tx) {
  return isCryptoPayout(tx) ? CHANNEL.CRYPTO : CHANNEL.BANK;
}

// Mongo fragment for a ?channel= value on a SELL listing, or null when it doesn't apply
export function channelMatch(channel) {
  if (channel === CHANNEL.BANK) return { network: { $in: NO_NETWORK } };
  if (channel === CHANNEL.CRYPTO) return { network: { $nin: NO_NETWORK } };
  return null;
}

// Transaction hash formats, used to record what was actually sent on-chain
export const TXID_PATTERNS = { TRC20: /^[0-9a-fA-F]{64}$/, ERC20: /^0x[0-9a-fA-F]{64}$/ };

// What finishing a request has to be given: a bank UTR for a sell, the on-chain transaction
// hash for a withdrawal. A hash is 64+ characters, so it never fits the UTR pattern.
export function payoutRefRule(tx) {
  if (!isCryptoPayout(tx)) {
    return {
      field: 'UTR',
      label: 'Bank reference (UTR) of the transfer',
      pattern: /^[A-Z0-9]{6,30}$/,
      error: 'Enter the bank reference (UTR) of the transfer: 6-30 letters or digits',
      normalize: (v) => String(v || '').replace(/\s/g, '').toUpperCase(),
    };
  }
  const network = String(tx?.network || '').toUpperCase();
  const pattern = TXID_PATTERNS[network];
  return {
    field: 'TXID',
    label: `${network || 'Chain'} transaction hash`,
    // An unknown chain still has to be given something, just not a specific shape
    pattern: pattern || /^\S{6,120}$/,
    error: pattern
      ? `Enter the ${network} transaction hash of the transfer`
      : 'Enter the transaction hash of the transfer',
    // Hashes are case-sensitive on some chains, so only whitespace is stripped
    normalize: (v) => String(v || '').replace(/\s/g, ''),
  };
}

// The same rule as an aggregation expression, so reports can group by queue instead of by
// the stored type: DEPOSIT, SELL (paid to a bank) or WITHDRAW (sent to a wallet).
export const QUEUE_EXPR = {
  $cond: [
    { $ne: ['$type', 'SELL'] },
    '$type',
    { $cond: [{ $in: [{ $ifNull: ['$network', null] }, NO_NETWORK] }, 'SELL', 'WITHDRAW'] },
  ],
};
