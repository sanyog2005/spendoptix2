export function formatPeople(n: number): string {
  const rounded = Math.max(0, Math.round(n))
  if (rounded >= 10_000_000) {
    const crore = rounded / 10_000_000
    return `${crore >= 10 ? crore.toFixed(1) : crore.toFixed(2)} Cr`
  }
  if (rounded >= 100_000) {
    const lakh = rounded / 100_000
    return `${lakh >= 10 ? lakh.toFixed(1) : lakh.toFixed(2)} L`
  }
  return rounded.toLocaleString("en-IN")
}

export function formatFull(n: number): string {
  return Math.round(n).toLocaleString("en-IN")
}

export function formatInr(n: number): string {
  return `₹${Math.round(n).toLocaleString("en-IN")}`
}

export function formatPct(share: number): string {
  return `${Math.round(share * 100)}%`
}
