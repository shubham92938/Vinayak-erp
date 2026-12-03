export function financialYearRange(reference = new Date()) {
  const year = reference.getMonth() >= 3
    ? reference.getFullYear()
    : reference.getFullYear() - 1
  return {
    fromDate: `${year}-04-01`,
    toDate: `${year + 1}-03-31`,
    label: `FY ${year}-${String(year + 1).slice(2)}`,
  }
}

export function monthLabel(month) {
  const [year, value] = String(month).split('-')
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  return `${names[Number(value) - 1] ?? ''} ${year ?? ''}`.trim()
}

export function groupRowsByMonth(rows = [], fields = ['count', 'total']) {
  const map = new Map()
  rows.forEach((row) => {
    const month = String(row.date ?? '').slice(0, 7)
    if (!month) return
    const entry = map.get(month) ?? {
      month,
      ...Object.fromEntries(fields.map((field) => [field, 0])),
    }
    fields.forEach((field) => {
      entry[field] += Number(row[field] ?? 0)
    })
    map.set(month, entry)
  })
  return [...map.values()].sort((left, right) => left.month.localeCompare(right.month))
}
