/**
 * Normalize and aggregate payment splits by account.
 *
 * A single invoice can technically contain more than one split for the same
 * account. The ledger stores one entry per account, so those values are added
 * together before balances are updated.
 */
export function groupPaymentsByAccount(paymentBreakdown) {
  if (!Array.isArray(paymentBreakdown)) return [];

  const grouped = new Map();

  for (const payment of paymentBreakdown) {
    const accountId = payment?.accountId ? String(payment.accountId) : "";
    const amount = Number(payment?.amount);

    if (!accountId || !Number.isFinite(amount) || amount <= 0) continue;

    const current = grouped.get(accountId);
    if (current) {
      current.amount += amount;
      if (payment.method && !current.methods.includes(payment.method)) {
        current.methods.push(payment.method);
      }
    } else {
      grouped.set(accountId, {
        accountId,
        amount,
        methods: payment.method ? [payment.method] : [],
      });
    }
  }

  return Array.from(grouped.values()).map((payment) => ({
    ...payment,
    amount: Number(payment.amount.toFixed(2)),
  }));
}

export function toInclusiveEndDate(value) {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return new Date(`${value}T23:59:59.999`);
  }
  return new Date(value);
}
