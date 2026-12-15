'use strict'

const special = /[",\r\n]/

function quote(text) {
  if (!special.test(text)) return text
  return '"' + text.replace(/"/g, '""') + '"'
}

function collect(object, prefix, row, columns) {
  for (const key in object) {
    const value = object[key]
    let text = value
    if (typeof value === 'string') {
      text = quote(value)
    } else if (value !== null && typeof value === 'object') {
      if (!Array.isArray(value)) {
        collect(value, prefix + key + '.', row, columns)
        continue
      }
      text = quote(JSON.stringify(value))
    }

    // Register a name even when its only occurrences have empty cells.
    const cells = columns[prefix + key] ??= []
    if (text !== null && text !== '') cells.push(row, text)
  }
}

function toCsv(rows) {
  // Any decoded path, including "__proto__", is a valid column name.
  const columns = Object.create(null)
  for (let i = 0; i < rows.length; i++) collect(rows[i], '', i, columns)

  const names = Object.keys(columns).sort()
  if (names.length === 0) return '\n'.repeat(rows.length + 1)

  // Append in column order. Each gap, including a leading or trailing gap,
  // needs one comma per column crossed, regardless of the contents.
  const separators = ','.repeat(names.length - 1)
  const lines = new Array(rows.length).fill('')
  const last = new Uint32Array(rows.length)
  for (let c = 0; c < names.length; c++) {
    const cells = columns[names[c]]
    for (let i = 0; i < cells.length; i += 2) {
      const r = cells[i]
      // Concatenation spells finite JSON numbers and booleans canonically.
      lines[r] += separators.slice(0, c - last[r]) + cells[i + 1]
      last[r] = c
    }
  }
  for (let r = 0; r < lines.length; r++) {
    lines[r] += separators.slice(last[r])
  }
  return names.map(quote).join(',') + '\n' + lines.join('\n') + '\n'
}

module.exports = toCsv
