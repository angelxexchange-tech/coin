// Shared by the browser and the API so the quoted payout always matches the recorded one.
// Kept free of DB imports so client components can use it.

// INR per USDT for a sell of `amount` USDT: the platform rate plus the bonus of the
// highest tier the amount reaches
export function effectiveRate(amount, settings) {
  const base = settings?.rate || 0;
  const tier = (settings?.rateTiers || [])
    .filter((t) => amount >= t.minAmount)
    .reduce((best, t) => (!best || t.minAmount > best.minAmount ? t : best), null);
  return base + (tier?.bonus || 0);
}

export function inrPayout(amount, settings) {
  return parseFloat((amount * effectiveRate(amount, settings)).toFixed(2));
}
