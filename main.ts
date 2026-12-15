const fs = require('node:fs')
const toCsv = require('./csv.cjs')

const input = process.env.MAKEFUN_INPUT_DIR || '/input'
const output = process.env.MAKEFUN_OUTPUT_DIR || '/output'
const file = fs.readdirSync(input).find(name => name.endsWith('.in'))
if (!file) throw new Error('Expected one JSON input file ending in .in')
const rows = JSON.parse(fs.readFileSync(input + '/' + file, 'utf8'))
const target = output + '/' + file.slice(0, -3) + '.out'
fs.writeFileSync(target, toCsv(rows))
