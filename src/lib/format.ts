export function money(v: number, currency: string): string {
  try {
    return new Intl.NumberFormat('de-CH', { style: 'currency', currency, maximumFractionDigits: Math.abs(v) >= 1000 ? 0 : 2 }).format(v)
  } catch {
    return `${v.toFixed(2)} ${currency}`
  }
}

export function num(v: number, digits = 0): string {
  return new Intl.NumberFormat('de-CH', { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(v)
}
