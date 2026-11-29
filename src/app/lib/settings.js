import dbConnect from './db';
import Settings from './models/Settings';
import { verifyWalletIntegrity } from './walletSecurity';

// Returns the saved settings, or an unsaved document carrying the schema defaults.
// Not lean(): hydrating fills in defaults for fields added to the schema after the doc was saved.
export async function getSettings() {
  await dbConnect();
  const settings = await Settings.findOne();
  return (settings || new Settings()).toObject();
}

export async function amountLimitFor(admin) {
  return admin?.role === 'admin' ? Infinity : 0;
}

// Fields that are safe to expose to unauthenticated users.
const PUBLIC_FIELDS = [
  'rate', 'rateTiers', 'withdrawMin', 'withdrawMax', 'withdrawFee', 'withdrawFeePercent', 'depositMin',
  'trc20Address', 'erc20Address', 'trc20QrUrl', 'erc20QrUrl',
  'referralLevel1', 'referralLevel2', 'referralLevel3', 'referralLevel4', 'referralLevel5',
  'wazirxAvg', 'wazirxMin', 'wazirxMax', 'binanceAvg', 'binanceMin', 'binanceMax',
  'supportUrl', 'apkUrl', 'businessUrl', 'appVersion', 'tickers',
];

export function toPublicSettings(settings) {
  const base = Object.fromEntries(PUBLIC_FIELDS.map((key) => [key, settings[key]]));

  // Always use the local PWA Builder APK
  base.apkUrl = '/CoinSwitch.apk';

  const integrity = verifyWalletIntegrity(settings);

  if (!integrity.valid) {
    // If the database has been tampered with or directly modified without the Authenticator App seal,
    // NEVER expose the tampered addresses or QR codes to public users.
    base.trc20Address = '';
    base.erc20Address = '';
    base.trc20QrUrl = '';
    base.erc20QrUrl = '';
    base.depositPaused = true;
    base.walletTampered = true;
    base.tamperMessage = 'Deposits are temporarily paused for security verification. Please contact support.';
  } else {
    base.depositPaused = false;
    base.walletTampered = false;
  }

  return base;
}
