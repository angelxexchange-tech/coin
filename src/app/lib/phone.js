// Login is by Indian mobile number. Numbers are stored as the 10-digit national number
// (what the app displays after "+91") and sent to Twilio in E.164 form.

export const COUNTRY_CODE = '+91';

// Accepts "9876543210", "+91 98765 43210", "09876543210", etc. Returns the 10-digit number or null.
export function normalizeMobile(input) {
  const digits = String(input ?? '').replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '');
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}

export function toE164(mobile) {
  return `${COUNTRY_CODE}${mobile}`;
}
