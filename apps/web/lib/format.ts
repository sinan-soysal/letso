export function formatPrice(amount: number | string, currency: string): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Number(amount));
}

export function formatBathrooms(value: string | number): string {
  const n = typeof value === 'string' ? Number(value) : value;
  return n % 1 === 0 ? String(n) : n.toFixed(1);
}
