const crypto = require('node:crypto');

function invoiceHash(invoice) {
  const canonical = JSON.stringify({
    client: String(invoice.client || '').trim(),
    freelancer: String(invoice.freelancer || '').trim(),
    milestone: String(invoice.milestone || '').trim(),
    amountXlm: String(invoice.amountXlm || ''),
    dueAt: String(invoice.dueAt || ''),
  });
  return crypto.createHash('sha256').update(canonical).digest('hex');
}

function splitAmount(totalXlm, recipients) {
  const totalStroops = Math.round(Number(totalXlm) * 10_000_000);
  if (!Number.isFinite(totalStroops) || totalStroops <= 0) throw new Error('totalXlm must be positive');
  if (!Array.isArray(recipients) || recipients.length === 0) throw new Error('recipients required');
  const percentTotal = recipients.reduce((sum, item) => sum + Number(item.percent), 0);
  if (Math.abs(percentTotal - 100) > 0.000001) throw new Error('percents must total 100');
  let allocated = 0;
  return recipients.map((item, index) => {
    const stroops = index === recipients.length - 1
      ? totalStroops - allocated
      : Math.floor(totalStroops * Number(item.percent) / 100);
    allocated += stroops;
    return { ...item, stroops, amountXlm: (stroops / 10_000_000).toFixed(7) };
  });
}

module.exports = { invoiceHash, splitAmount };
