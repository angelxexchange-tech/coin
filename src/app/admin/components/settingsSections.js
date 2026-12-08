// The sections of the settings page, listed in the sidebar. `fields` are the settings each one saves.
export const SETTINGS_SECTIONS = [
  { id: 'display', label: 'To show users', icon: 'eye', fields: ['tickers', 'wazirxAvg', 'wazirxMin', 'wazirxMax', 'binanceAvg', 'binanceMin', 'binanceMax'] },
  { id: 'payments', label: 'Payments & wallets', icon: 'wallet', fields: ['rate', 'rateTiers', 'depositMin', 'withdrawMin', 'withdrawMax', 'withdrawFee', 'withdrawFeePercent', 'trc20Address', 'trc20QrUrl', 'erc20Address', 'erc20QrUrl'] },
  { id: 'content', label: 'App content', icon: 'mobile-alt', fields: ['supportUrl', 'apkUrl', 'businessUrl', 'appVersion'] },
  { id: 'referral', label: 'Referral program', icon: 'share-alt', fields: ['referralLevel1', 'referralLevel2', 'referralLevel3', 'referralLevel4', 'referralLevel5'] },
  { id: 'team', label: 'Agents & affiliates', icon: 'user-tag', fields: ['agentMaxCommission', 'agentHoldDays', 'agentWithdrawMin', 'agentWithdrawMax'] },
  { id: 'security', label: 'Security', icon: 'shield-alt' },
  { id: 'history', label: 'History', icon: 'history' },
];

// Links from before the sections were reorganised
const OLD_TABS = { general: 'payments', rates: 'display', crypto: 'payments', moderators: 'team' };

export const settingsSection = (requested) => SETTINGS_SECTIONS.find((s) => s.id === (OLD_TABS[requested] || requested)) || SETTINGS_SECTIONS[0];
