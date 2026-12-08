// Shared by the admin API and the admin pages. No server imports, so client components can use it.

export const REJECT_REASONS = {
  DEPOSIT: [
    'Payment not received',
    'Amount does not match',
    'Invalid or duplicate Txid',
    'Wrong network',
    'Suspicious activity',
  ],
  SELL: [
    'Invalid bank details',
    'Account holder name mismatch',
    'Bank account not reachable',
    'Duplicate request',
    'Suspicious activity',
  ],
  // Crypto withdrawals go back to a wallet, so nothing here is about a bank account
  WITHDRAW: [
    'Invalid wallet address',
    'Wrong network for this address',
    'Address flagged as high risk',
    'Duplicate request',
    'Suspicious activity',
  ],
  AGENT_WITHDRAWAL: [
    'Invalid wallet address or bank details',
    'Wrong network for this address',
    'Commission under review or reversed',
    'Duplicate request',
    'Suspicious activity',
  ],
};

export const STATUS_LABELS = {
  PENDING: 'Pending',
  PROCESSING: 'Processing',
  SUCCESS: 'Approved',
  PAID: 'Paid',
  COMPLETED: 'Completed',
  FAILED: 'Rejected',
  CANCELLED: 'Cancelled',
  VOIDED: 'Voided',
  REVERSED: 'Reversed',
};

// A sell is "paid" (INR reached the bank), a withdrawal is "sent" (USDT left on-chain).
// Takes either the stored type or the queue a row belongs to.
export function statusLabel(status, typeOrQueue) {
  if (status === 'SUCCESS') {
    if (typeOrQueue === 'WITHDRAW') return 'Sent';
    if (typeOrQueue === 'SELL') return 'Paid';
  }
  return STATUS_LABELS[status] || status;
}

export const AUDIT_ACTIONS = {
  DEPOSIT_APPROVED: { label: 'Deposit approved', tone: 'green' },
  SELL_CLAIMED: { label: 'Sell claimed', tone: 'blue' },
  SELL_RELEASED: { label: 'Sell released', tone: 'yellow' },
  SELL_PAID: { label: 'Sell paid', tone: 'green' },
  SELL_REJECTED: { label: 'Sell rejected', tone: 'red' },
  WITHDRAWAL_SENT: { label: 'Withdrawal sent', tone: 'green' },
  DEPOSIT_REJECTED: { label: 'Deposit rejected', tone: 'red' },
  WITHDRAWAL_CLAIMED: { label: 'Withdrawal claimed', tone: 'blue' },
  WITHDRAWAL_RELEASED: { label: 'Withdrawal released', tone: 'yellow' },
  WITHDRAWAL_PAID: { label: 'Withdrawal paid', tone: 'green' },
  WITHDRAWAL_REJECTED: { label: 'Withdrawal rejected', tone: 'red' },
  WALLET_ADJUSTED: { label: 'Wallet adjusted', tone: 'purple' },
  SETTINGS_UPDATED: { label: 'Settings updated', tone: 'purple' },
  MODERATOR_CREATED: { label: 'Moderator created', tone: 'blue' },
  MODERATOR_DELETED: { label: 'Moderator deleted', tone: 'red' },
  PASSWORD_CHANGED: { label: 'Password changed', tone: 'yellow' },
  EMAIL_CHANGED: { label: 'Email changed', tone: 'yellow' },
  ADMIN_LOGIN: { label: 'Signed in', tone: 'blue' },
  ADMIN_LOGIN_FAILED: { label: 'Failed sign-in', tone: 'red' },
  ADMIN_LOCKED: { label: 'Account locked', tone: 'red' },
  ADMIN_LOGOUT: { label: 'Signed out', tone: 'blue' },
  EXPORT_CSV: { label: 'Data exported', tone: 'yellow' },
  USER_SUSPENDED: { label: 'User suspended', tone: 'red' },
  USER_REACTIVATED: { label: 'User reactivated', tone: 'green' },
  USER_NOTE_ADDED: { label: 'Note added', tone: 'blue' },
  USER_NOTE_DELETED: { label: 'Note deleted', tone: 'yellow' },
  MODERATOR_UPDATED: { label: 'Moderator updated', tone: 'blue' },
  MODERATOR_DISABLED: { label: 'Moderator disabled', tone: 'red' },
  MODERATOR_ENABLED: { label: 'Moderator enabled', tone: 'green' },
  SESSIONS_REVOKED: { label: 'Sessions signed out', tone: 'yellow' },
  TWO_FACTOR_ENABLED: { label: 'Two-factor turned on', tone: 'green' },
  TWO_FACTOR_DISABLED: { label: 'Two-factor turned off', tone: 'red' },
  TWO_FACTOR_RESET: { label: 'Two-factor reset', tone: 'yellow' },
  RECOVERY_CODE_USED: { label: 'Recovery code used', tone: 'yellow' },
  RECOVERY_CODES_RENEWED: { label: 'Recovery codes renewed', tone: 'yellow' },
  AGENT_UPDATED: { label: 'Agent updated', tone: 'blue' },
  AGENT_CODE_CHANGED: { label: 'Agent code changed', tone: 'yellow' },
  AGENT_PAYOUT: { label: 'Agent paid', tone: 'green' },
  AGENT_COMMISSION_REVERSED: { label: 'Commission reversed', tone: 'red' },
  USER_AGENT_CHANGED: { label: 'User agent changed', tone: 'yellow' },
  AGENT_PAYOUT_VOIDED: { label: 'Agent payout voided', tone: 'red' },
  DEPOSIT_REVERSED: { label: 'Deposit reversed', tone: 'red' },
  REFERRAL_REVERSED: { label: 'Referral commission reversed', tone: 'red' },
  USER_UPDATED: { label: 'User details changed', tone: 'yellow' },
  USER_DELETED: { label: 'User deleted', tone: 'red' },
  USER_BANK_REMOVED: { label: 'Bank account removed', tone: 'red' },
  MODERATOR_PASSWORD_RESET: { label: 'Moderator password reset', tone: 'yellow' },
  AGENT_CREATED: { label: 'Agent created', tone: 'blue' },
  AGENT_DELETED: { label: 'Agent deleted', tone: 'red' },
  AGENT_DISABLED: { label: 'Agent disabled', tone: 'red' },
  AGENT_ENABLED: { label: 'Agent enabled', tone: 'green' },
  AGENT_PASSWORD_RESET: { label: 'Agent password reset', tone: 'yellow' },
  AGENT_WITHDRAWAL_REQUESTED: { label: 'Withdrawal requested', tone: 'blue' },
  AGENT_WITHDRAWAL_CANCELLED: { label: 'Withdrawal cancelled', tone: 'yellow' },
  AGENT_WITHDRAWAL_CLAIMED: { label: 'Withdrawal claimed', tone: 'blue' },
  AGENT_WITHDRAWAL_RELEASED: { label: 'Withdrawal released', tone: 'yellow' },
  AGENT_WITHDRAWAL_PAID: { label: 'Agent withdrawal paid', tone: 'green' },
  AGENT_WITHDRAWAL_REJECTED: { label: 'Agent withdrawal rejected', tone: 'red' },
};

// Works on the server session and on the admin object in the shell. Admins can do everything; agents cannot perform administrative tasks.
export function adminCan(admin) {
  if (!admin) return false;
  return admin.role === 'admin';
}

// Settings that move money: changing them asks for the password again (and the two-factor code)
export const RISKY_SETTINGS = [
  'rate', 'rateTiers',
  'withdrawMin', 'withdrawMax', 'withdrawFee', 'withdrawFeePercent',
  'trc20Address', 'erc20Address', 'trc20QrUrl', 'erc20QrUrl',
  'referralLevel1', 'referralLevel2', 'referralLevel3', 'referralLevel4', 'referralLevel5',
  'agentMaxCommission', 'agentHoldDays', 'agentWithdrawMin', 'agentWithdrawMax',
];

// Names for settings history
export const SETTING_LABELS = {
  rate: 'Exchange rate', rateTiers: 'Price tiers', depositMin: 'Minimum deposit',
  withdrawMin: 'Minimum withdrawal (USDT)',
  withdrawMax: 'Maximum withdrawal (USDT)',
  withdrawFee: 'Withdrawal fee (flat USDT)',
  withdrawFeePercent: 'Withdrawal fee (%)',
  trc20Address: 'TRC20 address', erc20Address: 'ERC20 address', trc20QrUrl: 'TRC20 QR code', erc20QrUrl: 'ERC20 QR code',
  referralLevel1: 'Referral level 1', referralLevel2: 'Referral level 2', referralLevel3: 'Referral level 3',
  referralLevel4: 'Referral level 4', referralLevel5: 'Referral level 5',
  agentMaxCommission: 'Highest agent commission', agentHoldDays: 'Commission hold days',
  agentWithdrawMin: 'Minimum agent withdrawal (USDT)', agentWithdrawMax: 'Maximum agent withdrawal (USDT)',
  wazirxAvg: 'WazirX average', wazirxMin: 'WazirX minimum', wazirxMax: 'WazirX maximum',
  binanceAvg: 'Binance average', binanceMin: 'Binance minimum', binanceMax: 'Binance maximum',
  supportUrl: 'Support link', apkUrl: 'APK link', businessUrl: 'Business link', appVersion: 'App version', tickers: 'Home page tickers',
};

// Why an admin changed a balance. `user` is the line the user sees in their history; the
// admin's note stays internal (ledger and audit log).
export const ADJUSTMENT_REASONS = {
  BONUS: { label: 'Bonus or promotion', user: 'Bonus' },
  MISSED_DEPOSIT: { label: 'Deposit that was not credited', user: 'Deposit credit' },
  REFUND: { label: 'Refund', user: 'Refund' },
  CORRECTION: { label: 'Correcting a mistake', user: 'Balance correction' },
  REVERSAL: { label: 'Reversing a wrong credit', user: 'Balance correction' },
  OTHER: { label: 'Other (explain in the note)', user: 'Balance adjustment' },
};

export const SUSPEND_REASONS = [
  'Suspicious activity',
  'Fraud or payment dispute',
  'Bank details belong to someone else',
  'Duplicate account',
  'Requested by the user',
];

// Lines in a user's wallet ledger (lib/ledger.js)
export const LEDGER_KINDS = {
  DEPOSIT: { label: 'Deposit approved', icon: 'arrow-down' },
  WITHDRAWAL: { label: 'Withdrawal', icon: 'arrow-up' },
  WITHDRAWAL_RETURNED: { label: 'Withdrawal returned', icon: 'undo' },
  ADJUSTMENT: { label: 'Admin adjustment', icon: 'sliders-h' },
  REFERRAL: { label: 'Referral commission', icon: 'gift' },
  DEPOSIT_REVERSED: { label: 'Deposit reversed', icon: 'undo' },
  REFERRAL_REVERSED: { label: 'Referral commission reversed', icon: 'undo' },
};

// Bank reference numbers (IMPS/NEFT/RTGS UTR) are alphanumeric
export const UTR_PATTERN = /^[A-Z0-9]{6,30}$/;

// Block-explorer links for deposit transaction hashes
export function explorerUrl(network, txid) {
  if (!txid) return null;
  if (network === 'TRC20') return `https://tronscan.org/#/transaction/${encodeURIComponent(txid)}`;
  if (network === 'ERC20') return `https://etherscan.io/tx/${encodeURIComponent(txid)}`;
  return null;
}
