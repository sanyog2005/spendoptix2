export function largestRemainder(total: number, parts: Array<{ label: string; pct: number }>) {
  const rows = parts.map((part) => {
    const exact = (total * part.pct) / 100
    return { ...part, count: Math.floor(exact), fraction: exact - Math.floor(exact) }
  })
  let left = Math.round(total) - rows.reduce((sum, row) => sum + row.count, 0)
  const order = [...rows].sort((a, b) => b.fraction - a.fraction)
  for (const row of order) {
    if (left <= 0) break
    row.count += 1
    left -= 1
  }
  return rows
}
