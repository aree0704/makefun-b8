const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const fs = require('node:fs')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const { test } = require('node:test')
const toCsv = require('./csv.cjs')

// Exercise the file interface, including the filename and exact UTF-8 bytes.
function verify(input, expected) {
  const dir = fs.mkdtempSync(join(tmpdir(), 'dotted-csv-'))
  try {
    const src = join(dir, 'source')
    const dst = join(dir, 'result')
    fs.mkdirSync(src)
    fs.mkdirSync(dst)
    fs.writeFileSync(join(src, 'check.one.in'), input)
    execFileSync(process.execPath, [join(__dirname, 'main.ts')], {
      env: { MAKEFUN_INPUT_DIR: src, MAKEFUN_OUTPUT_DIR: dst },
      stdio: ['ignore', 'ignore', 'pipe']
    })
    assert.deepEqual(fs.readdirSync(dst), ['check.one.out'])
    const actual = fs.readFileSync(join(dst, 'check.one.out'))
    assert.ok(actual.equals(Buffer.from(expected)), 'CSV byte mismatch')
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
}

test('empty tables still include the header and every record', () => {
  verify('[]', '\n')
  verify('[{},{"empty":{"deeper":{}}},{}]', '\n\n\n\n')
})

test('null-only columns, empty strings, zero and sparse rows', () => {
  verify('[{"b":null,"e":false},{"a":0,"c":"","d":1},{}]',
    'a,b,c,d,e\n,,,,false\n0,,,1,\n,,,,\n')
})

test('literal dots and object paths share columns across rows', () => {
  verify('[{"x":{"y":{"z":1}}},{"x.y.z":2},{"x":3},{"x":{"y.z":4}},{"x":[]}]',
    'x,x.y.z\n,1\n,2\n3,\n,4\n[],\n')
})

test('names sort by UTF-16 units and never access inherited properties', () => {
  const input = '[{"2":2,"10":10,"\\uE001":"p","😀":"s","constructor":5,' +
    '"toString":1,"__proto__":{"q":7},"a0":8,"a.b":2,"a-b":0,"Z":3}]'
  verify(input, '10,2,Z,__proto__.q,a-b,a.b,a0,constructor,toString,😀,\uE001\n' +
    '10,2,3,7,0,2,8,5,1,s,p\n')
})

test('built-in property names can be scalar columns or path segments', () => {
  const input = '[{"__proto__":true,"constructor":"x","hasOwnProperty":null},' +
    '{"constructor":{"name":"y"},"__proto__":"z"}]'
  verify(input, '__proto__,constructor,constructor.name,hasOwnProperty\ntrue,x,,\nz,,y,\n')
})

test('sparse fields on either side of a gap wider than 16 bits', () => {
  const width = 65538
  const keys = Array.from({ length: width }, (_, i) => 'k' + String(i).padStart(5, '0'))
  const row = Object.fromEntries(keys.map(key => [key, null]))
  const ends = { [keys[0]]: 'left', [keys[width - 1]]: 'right' }
  const gap = ','.repeat(width - 1)
  const expected = keys.join(',') + '\n' + gap + '\nleft' + gap + 'right\n'
  assert.ok(toCsv([row, ends]) === expected)
})

test('CSV quotes only comma, double quote, CR and LF, including in headers', () => {
  const input = [{ 'a,b': '  ', 'b"': '"', 'c\r': '\t', d: 'x\ry', e: 'x\ny', f: ',,' }]
  verify(JSON.stringify(input), '"a,b","b""","c\r",d,e,f\n  ,"""",\t,"x\ry","x\ny",",,"\n')
})

test('escaped text, compact arrays, and whitespace between JSON tokens', () => {
  const input = ' \r\n[ { "\\u0061": "\\uD83D\\uDE03\\/\\u0000", "b": [ {"v":\t' +
    '"[ ] x" },\n[null, 3] ], "c": [true] } ]\t'
  verify(input, 'a,b,c\n😃/\0,"[{""v"":""[ ] x""},[null,3]]",[true]\n')
})

test('depth 32 with canonical decimals, exponents and large integers', () => {
  const row = '{"k":'.repeat(30) +
    '{"n":-2.5,"f":0.000001,"g":1e-7,"b":1e+21,"x":9007199254740991}' +
    '}'.repeat(30)
  const header = ['b', 'f', 'g', 'n', 'x'].map(k => 'k.'.repeat(30) + k)
  verify('[' + row + ']', header.join(',') + '\n1e+21,0.000001,1e-7,-2.5,9007199254740991\n')
})

test('250 seeded tables agree with independently rendered flat rows', () => {
  let state = 8591
  function pick(n) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return Math.floor(n * state / 4294967296)
  }
  const suffixes = ['a', '2', 'A', '10', '☀', '"', ',', 'toString', 'a.b', '𐀀', '\uE023']
  const values = [0, true, false, 1e-8, null, '', '\t', 'a\r\nb', '"', 'a,b', '🙂',
    [1], [], ['a"b', 'x,y', null, { k: [true, false] }]]

  function render(items) {
    return items.map(value => {
      if (value == null) return ''
      const raw = typeof value === 'string' ? value : JSON.stringify(value)
      if (![',', '"', '\n', '\r'].some(ch => raw.includes(ch))) return raw
      return '"' + raw.split('"').join('""') + '"'
    }).join(',') + '\n'
  }

  for (let trial = 0; trial < 250; trial++) {
    const rows = []
    const expected = []
    const headers = new Set()
    const length = pick(26)
    for (let i = 0; i < length; i++) {
      const row = { p: {} }
      const flat = new Map()
      for (const key of suffixes) {
        if (pick(4) !== 0) continue
        const value = values[pick(values.length)]
        const name = 'p.' + key
        if (pick(2)) row.p[key] = value
        else row[name] = value
        headers.add(name)
        flat.set(name, value)
      }
      rows.push(row)
      expected.push(flat)
    }
    const names = [...headers].sort()
    const csv = render(names) + expected.map(row => render(names.map(k => row.get(k)))).join('')
    assert.equal(toCsv(rows), csv, 'table ' + trial)
  }
})
