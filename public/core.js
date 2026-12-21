export const TESTNET_PASSPHRASE = 'Test SDF Network ; September 2015';
export const HORIZON_URL = 'https://horizon-testnet.stellar.org';
export const USDC_TESTNET_ISSUER = 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';

export function parseAmountToStroops(value) {
  const text = String(value).trim();
  if (!/^\d+(\.\d{1,7})?$/.test(text)) throw new Error('Amount must be positive with at most 7 decimals');
  const [whole, fraction = ''] = text.split('.');
  const stroops = BigInt(whole) * 10000000n + BigInt(fraction.padEnd(7, '0'));
  if (stroops <= 0n) throw new Error('Amount must be positive');
  return stroops;
}

export function formatStroops(stroops) {
  const value = BigInt(stroops);
  const whole = value / 10000000n;
  const fraction = String(value % 10000000n).padStart(7, '0');
  return `${whole}.${fraction}`;
}

export function splitAmount(total, recipients) {
  const totalStroops = parseAmountToStroops(total);
  if (!Array.isArray(recipients) || recipients.length === 0) throw new Error('Recipients required');
  const basisPoints = recipients.map((item) => {
    const bp = Math.round(Number(item.percent) * 100);
    if (!Number.isFinite(bp) || bp <= 0) throw new Error('Each percent must be positive');
    return bp;
  });
  if (basisPoints.reduce((a, b) => a + b, 0) !== 10000) throw new Error('Percents must total 100');
  let allocated = 0n;
  return recipients.map((item, index) => {
    const stroops = index === recipients.length - 1
      ? totalStroops - allocated
      : (totalStroops * BigInt(basisPoints[index])) / 10000n;
    allocated += stroops;
    return { ...item, stroops: stroops.toString(), amount: formatStroops(stroops) };
  });
}

export function assetConfig(code) {
  if (code === 'XLM') return { code: 'XLM', native: true };
  if (code === 'USDC') return { code: 'USDC', issuer: USDC_TESTNET_ISSUER, native: false };
  throw new Error('Only XLM and Circle testnet USDC are supported');
}

export async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function canonicalInvoice(invoice) {
  return JSON.stringify({
    client: String(invoice.client || '').trim(),
    freelancer: String(invoice.freelancer || '').trim(),
    milestone: String(invoice.milestone || '').trim(),
    amount: String(invoice.amount || ''),
    asset: String(invoice.asset || ''),
    dueAt: String(invoice.dueAt || ''),
  });
}
