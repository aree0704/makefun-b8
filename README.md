# Dotted CSV

[![make.fun · Fastest Nested JSON Flattener to Dotted CSV](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![rank](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/aree0704/makefun-b8/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![reward](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/aree0704/makefun-b8/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)

Dotted CSV turns a JSON array of objects into a UTF-8 CSV table using only Node.js 22 built-ins. It preserves row order and sorts dotted column names by UTF-16 code unit.

## Run it

Use Node.js 22.18 or newer in the 22.x series. The competition runtime uses 22.23.4.

```sh
mkdir -p input output
printf '%s\n' '[{"team":{"name":"Red, Blue"},"n":2},{"tags":[1,2]}]' > input/teams.in
MAKEFUN_INPUT_DIR=input MAKEFUN_OUTPUT_DIR=output node main.ts
cat output/teams.out
```

```csv
n,tags,team.name
2,,"Red, Blue"
,"[1,2]",
```

Each invocation reads a single `<id>.in` and writes `<id>.out`. The directories default to `/input` and `/output`. The input must follow the competition's JSON constraints, including at most 32 levels and no two fields mapping to the same column in one row.

## How it works

Each leaf registers a column, even if its value is null. A nested empty object contributes no columns. Literal dots and dots joining path segments have the same meaning. Arrays stay in one cell as compact JSON.

Each column stores pairs of row numbers and nonempty values. Visiting the columns in sorted order lets the writer fill a gap in a row with a single slice of commas. A sparse table needs no rectangular grid of empty cells. The writer holds the CSV in memory until it writes the file.

Headers and data use the same quoting rule. A comma, double quote, CR or LF triggers quotes around a field, and embedded quotes double. Every record ends in LF, including the header of an empty table.

## Test

```sh
node test.cjs
```

The tests exercise the file interface and compare 250 seeded tables against a separate row-oriented CSV writer.

## License

[MIT](LICENSE)

---

<sub>Built for [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)</sub>
