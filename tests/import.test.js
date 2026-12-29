import test from "node:test"
import assert from "node:assert/strict"
import { parseTable } from "../blocks/medium/src/import.js"

test("quoted CSV keeps punctuation, newlines, Unicode, and missing fields", () => {
  const table = parseTable(
    "\uFEFFTitle,Year,City,Tags,Published,Verified,Cost,Note\r\n" +
      '"A, B",2021,東京,"recording, radio",2021-02-10,TRUE,12.50,"She said ""hi""\r\nthen left"\r\n' +
      "Été,2024,Québec,archive,2024-02-29,false,0\r\n",
    "Transmissions",
  )
  assert.equal(table.name, "Transmissions")
  assert.deepEqual(
    table.columns.map((c) => c.type),
    ["title", "number", "location", "category", "date", "boolean", "number", "text"],
  )
  assert.deepEqual(Object.values(table.rows[0].values), [
    "A, B",
    2021,
    "東京",
    ["recording", "radio"],
    "2021-02-10",
    true,
    12.5,
    'She said "hi"\r\nthen left',
  ])
  assert.deepEqual(Object.values(table.rows[1].values), [
    "Été",
    2024,
    "Québec",
    "archive",
    "2024-02-29",
    false,
    0,
    "",
  ])
})

test("pasted TSV keeps commas and disambiguates duplicate labels and IDs", () => {
  const table = parseTable(
    'ID\tName\tName\t\tName (2)\r01\tDoe, Alex\tX\tY\tZ\r01\tDoe, Alex\tY\tZ\t"Hello\tworld"\r01-2\tOther',
  )
  assert.equal(new Set(table.columns.map((c) => c.label)).size, 5)
  assert.equal(new Set(table.rows.map((r) => r.id)).size, 3)
  assert.equal(table.rows[0].id, "01")
  assert.equal(table.columns[1].type, "title")
  assert.deepEqual(Object.values(table.rows[1].values), [
    "01",
    "Doe, Alex",
    "Y",
    "Z",
    "Hello\tworld",
  ])
  assert.equal(table.rows[2].values.c4, "")
})

test("JSON unions object keys, retains arrays, and avoids prototype keys", () => {
  const table = parseTable(
    '[{"__proto__":"first","id":"x","nombre":"Sol","medios":["prensa","radio"],"extra":{"a":1}},' +
      '{"nombre":"Luna","constructor":0,"hasOwnProperty":false,"medios":[],"extra":null}]',
  )
  assert.equal(table.name, "Imported table")
  assert.equal(table.rows[0].id, "x")
  assert.deepEqual(Object.values(table.rows[0].values), [
    "first",
    "x",
    "Sol",
    ["prensa", "radio"],
    '{"a":1}',
    "",
    "",
  ])
  assert.deepEqual(Object.values(table.rows[1].values), ["", "", "Luna", [], "", 0, false])
  assert.equal(table.columns[2].type, "title")
  assert.equal(table.columns[3].type, "category")
  assert.strictEqual(Object.getPrototypeOf(table.rows[0].values), Object.prototype)
})

test("a newline list keeps its first item and repeated items", () => {
  const table = parseTable("光\n\n빛\n光\n")
  assert.equal(table.columns[0].type, "title")
  assert.deepEqual(
    table.rows.map((row) => row.values.c0),
    ["光", "빛", "光"],
  )
  assert.equal(new Set(table.rows.map((row) => row.id)).size, 3)
})

test("inference leaves identifiers and invalid dates intact", () => {
  const table = parseTable(
    "Name,Ref,Code,When,Desk\nA,001,12345678901234567890,2025-02-29,North\nB,002,0,2025-03-01,North\nC,003,,2025-03-02,South",
  )
  assert.deepEqual(
    table.columns.map((c) => c.type),
    ["title", "text", "text", "text", "category"],
  )
  assert.equal(table.rows[0].values.c2, "12345678901234567890")
  assert.equal(table.rows[0].values.c1, "001")
})

test("invalid input provides an actionable error instead of dropping values", () => {
  assert.throws(() => parseTable(" \n"), /at least one record/)
  assert.throws(() => parseTable("Name,Group"), /below the header/)
  assert.throws(() => parseTable('Name,Group\n"Missing,A'), /Unclosed quote in record 2/)
  assert.throws(() => parseTable('Name,Group\n"A"extra,B'), /quoted cell/)
  assert.throws(() => parseTable("Name,Group\nA,B,C"), /more fields/)
  assert.throws(() => parseTable("[bad]"), /Invalid JSON/)
  assert.throws(() => parseTable("[1,2]"), /array of objects/)
  assert.throws(() => parseTable("[]"), /at least one record/)
})

test("tables without titles retain their numeric dimensions, including years", () => {
  const table = parseTable("Year, Visits, Ratio\n1995, 0, 0.2\n1996, 13, 0.8")
  assert.deepEqual(
    table.columns.map((c) => c.type),
    ["number", "number", "number"],
  )
  assert.deepEqual(Object.values(table.rows[0].values), [1995, 0, 0.2])
  assert.deepEqual(Object.values(table.rows[1].values), [1996, 13, 0.8])
})
