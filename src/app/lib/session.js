"use client";

// Everything in localStorage that belongs to the signed-in account. Clearing only the token
// leaves the next person on this device with the previous user's saved bank and crypto
// wallet, which are the default payout destinations on the sell and withdraw screens.
const ACCOUNT_KEYS = [
  "token",
  "selectedBank",
  "selectedWallet",
  "otpCooldownExpiry",
  "skipFeeReminder",
  "txid",
  "mobile",
  "email", // left over from the old email login
];

// `referralCode` is deliberately kept: it belongs to the invite link this device arrived
// through, not to the account that just ended.
const ACCOUNT_KEY_PREFIXES = ["depositExpiryTime"];

export function clearSession() {
  if (typeof window === "undefined") return;
  try {
    ACCOUNT_KEYS.forEach((key) => localStorage.removeItem(key));
    Object.keys(localStorage)
      .filter((key) => ACCOUNT_KEY_PREFIXES.some((prefix) => key.startsWith(prefix)))
      .forEach((key) => localStorage.removeItem(key));
  } catch {
    // A blocked or full localStorage must not stop the user being sent to the login screen
  }
}
