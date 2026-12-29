const titleLabel =
  /^(title|name|item|subject|headline|label|task|titre|nom|título|nombre|titel|名称|名前|标题)$/iu
const placeLabel =
  /\b(location|place|city|town|country|region|address|state|continent|venue|office|site|zip code|postcode|ciudad|ville|pays|país|stadt)\b|^(場所|所在地|城市|国家)$/iu
const groupLabel =
  /\b(category|categories|topic|topics|type|tags?|status|stage|group|department|team|priority|genre|section|class|kind|categoría|catégorie)\b/iu
const multiLabel = /\b(tags|categories|topics|genres|keywords|labels)\b/i
const idLabel = /^(id|uuid|key|identifier|code)$/i

// The first record determines the delimiter. A comma inside a TSV cell is ordinary text.
function delimiter(text) {
  let quoted = false,
    separator = ""
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (c === '"' && (quoted || !i || /[,\t]/.test(text[i - 1]))) {
      if (quoted && text[i + 1] === '"') i++
      else quoted = !quoted
    } else if (!quoted) {
      if (c === "\t") return c
      if (c === ",") separator = c
      if (c === "\n" || c === "\r") break
    }
  }
  return separator
}

function delimited(text) {
  const separator = delimiter(text)
  if (!separator) {
    const items = text.split(/\r\n?|\n/).filter((line) => line.trim())
    return { headers: ["Title"], rows: items.map((line) => [line]) }
  }
  const records = []
  let row = [],
    cell = "",
    quoted = false,
    closed = false
  for (let i = 0; i <= text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === undefined) throw new Error(`Unclosed quote in record ${records.length + 1}.`)
      if (c !== '"') cell += c
      else if (text[i + 1] === '"') {
        cell += '"'
        i++
      } else {
        quoted = false
        closed = true
      }
    } else if (c === separator || c === "\n" || c === "\r" || c === undefined) {
      row.push(closed ? cell : cell.trim())
      cell = ""
      closed = false
      if (c === separator) continue
      if (row.length > 1 || row[0].trim()) records.push(row)
      row = []
      if (c === "\r" && text[i + 1] === "\n") i++
    } else if (closed) {
      if (!/\s/.test(c))
        throw new Error(`Unexpected text after a quoted cell in record ${records.length + 1}.`)
    } else if (c === '"' && !cell.trim()) {
      cell = ""
      quoted = true
    } else cell += c
  }
  const headers = records.shift() ?? []
  records.forEach((record, i) => {
    if (record.length > headers.length)
      throw new Error(
        `Record ${i + 2} has more fields than its header. Quote cells containing a delimiter.`,
      )
  })
  return { headers, rows: records }
}

function jsonRecords(text) {
  let records
  try {
    records = JSON.parse(text, (key, value, context) =>
      typeof value === "number" && Math.abs(value) > Number.MAX_SAFE_INTEGER && context?.source
        ? context.source
        : value,
    )
  } catch {
    throw new Error("Invalid JSON. Paste an array of objects with quoted field names.")
  }
  if (
    !Array.isArray(records) ||
    records.some((row) => !row || typeof row !== "object" || Array.isArray(row))
  )
    throw new Error("Expected a JSON array of objects, one per record.")
  const headers = [...new Set(records.flatMap(Object.keys))]
  const rows = records.map((row) => headers.map((key) => (Object.hasOwn(row, key) ? row[key] : "")))
  return { headers, rows }
}

function normalize(value, label) {
  if (value == null) return ""
  if (Array.isArray(value)) return value.map((v) => (typeof v === "string" ? v : JSON.stringify(v)))
  if (typeof value === "object") return JSON.stringify(value)
  if (typeof value === "string" && multiLabel.test(label) && /[,;|]/.test(value))
    return value
      .split(/[,;|]/)
      .map((part) => part.trim())
      .filter(Boolean)
  return value
}

function isDate(value) {
  const match = /^(\d{4}-\d{2}-\d{2})(?:[T ].+)?$/.exec(value)
  return Boolean(
    match &&
    Number.isFinite(Date.parse(value)) &&
    new Date(match[1]).toISOString().slice(0, 10) === match[1],
  )
}

function isNumber(value) {
  return (
    /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(value) &&
    Math.abs(Number(value)) <= Number.MAX_SAFE_INTEGER
  )
}

function infer(label, cells) {
  const present = cells.filter((value) => value !== "")
  if (placeLabel.test(label)) return "location"
  if (idLabel.test(label)) return "text"
  if (present.some(Array.isArray)) return "category"
  if (present.length) {
    if (present.every((value) => /^(true|false)$/i.test(value))) return "boolean"
    if (present.every(isNumber)) return "number"
    if (present.every(isDate)) return "date"
  }
  if (groupLabel.test(label) || multiLabel.test(label)) return "category"
  const unique = new Set(present).size
  return present.length >= 3 && unique <= Math.ceil(present.length / 2) ? "category" : "text"
}

function uniqueName(suffix) {
  const next = new Map()
  return (base) => {
    let name = base,
      n = next.get(base) ?? 2
    while (next.has(name)) name = suffix(base, n++)
    next.set(base, n)
    next.set(name, 2)
    return name
  }
}

export function parseTable(text, name = "Imported table") {
  if (typeof text !== "string" || !text.trim()) throw new Error("Paste at least one record.")
  const source = text.replace(/^\uFEFF/, "").replace(/^(?:[ \t]*[\r\n])+/, "")
  const { headers, rows } = /^\s*(?:\[|\{)/.test(source) ? jsonRecords(source) : delimited(source)
  if (!headers.length || !rows.length)
    throw new Error("Add at least one record with fields below the header.")
  // Generated keys keep arbitrary input names, including duplicate or inherited names, out of object keys.
  const labelFor = uniqueName((base, n) => `${base} (${n})`)
  const columns = headers.map((header, i) => {
    const label = labelFor(header.trim() || `Column ${i + 1}`)
    for (const row of rows) row[i] = normalize(row[i], label)
    return {
      key: `c${i}`,
      label,
      type: infer(
        label,
        rows.map((row) => row[i]),
      ),
    }
  })
  const title =
    columns.find((col) => titleLabel.test(col.label)) ??
    columns.find(
      (col) =>
        (col.type === "text" && !idLabel.test(col.label)) ||
        (col.type === "category" && !groupLabel.test(col.label) && !multiLabel.test(col.label)),
    ) ??
    columns.find((col) => col.type === "text")
  if (title) title.type = "title"
  const id = columns.findIndex((col) => idLabel.test(col.label))
  const idFor = uniqueName((base, n) => `${base}-${n}`)
  return {
    name,
    columns,
    rows: rows.map((row, i) => {
      const base = (id >= 0 ? String(row[id]) : "") || `row-${i + 1}`
      const values = {}
      columns.forEach(({ key, type }, j) => {
        const value = row[j]
        if (type === "number" && value !== "") values[key] = Number(value)
        else if (type === "boolean" && value !== "")
          values[key] = String(value).toLowerCase() === "true"
        else values[key] = value
      })
      return { id: idFor(base), values }
    }),
  }
}
