export const lenses = [
  {
    id: "place",
    title: "Location",
    modes: [
      ["mosaic", "Mosaic"],
      ["route", "Route"],
    ],
  },
  {
    id: "letter",
    title: "Alphabet",
    modes: [
      ["index", "Index"],
      ["words", "Concordance"],
    ],
  },
  {
    id: "time",
    title: "Time",
    modes: [
      ["timeline", "Timeline"],
      ["rhythm", "Rhythm"],
    ],
  },
  {
    id: "group",
    title: "Category",
    modes: [
      ["matrix", "Cross table"],
      ["stacks", "Stacks"],
    ],
  },
  {
    id: "measure",
    title: "Continuum",
    modes: [
      ["ranking", "Ranking"],
      ["distribution", "Distribution"],
    ],
  },
]

const collate = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" })
export const alpha = (a, b) => collate.compare(a, b)
export const parts = (value) =>
  Array.from(
    new Set(
      (Array.isArray(value) ? value : [value])
        .filter((item) => item !== null && item !== undefined)
        .map((v) => String(v).trim())
        .filter(Boolean),
    ),
  )
export const text = (value) => parts(value).join(" · ")
export const blank = "—"
const initial = (value) => Array.from(value.trim())[0]?.toLocaleUpperCase() || blank
export function dateNumber(input) {
  const s = text(input)
  if (!/^\d{4}(?:-\d{2}(?:-\d{2}(?:[T ].+)?)?)?$/.test(s)) return null
  const t = Date.parse(s)
  if (!Number.isFinite(t)) return null
  if (s.length === 10 && new Date(t).toISOString().slice(0, 10) !== s) return null
  return t
}
export function number(input) {
  const s = text(input)
  return s && Number.isFinite(Number(s)) ? Number(s) : null
}

export function fields(table, titleKey) {
  const { columns, rows } = table
  const title =
    columns.find((c) => c.key === titleKey) || columns.find((c) => c.type === "title") || columns[0]
  const locations = columns.filter(
    (c) =>
      c.type === "location" ||
      /\b(place|location|city|room|country|shelf|region|venue|office|branch|neighborhood|neighbourhood|address|site|building|station|studio|floor|folder|town|district|campus)\b/i.test(
        c.label,
      ),
  )
  const times = columns.filter(
    (c) =>
      c.type === "date" ||
      rows.some(
        (r) =>
          dateNumber(r.values[c.key]) !== null &&
          (text(r.values[c.key]).length > 4 || /year|date|when|time/i.test(c.label)),
      ),
  )
  const measures = columns.filter(
    (c) =>
      c.type === "number" ||
      (c.type === "text" && rows.some((r) => number(r.values[c.key]) !== null)),
  )
  measures.sort((a, b) => Number(times.includes(a)) - Number(times.includes(b)))
  const categories = columns.filter((c) => c.type === "category" || c.type === "boolean")
  const others = columns.filter((c) => c !== title && !times.includes(c) && !measures.includes(c))
  const first = { label: "Initial", derived: "initial" }
  const length = { label: "Title length", derived: "length" }
  const dedupe = (array) => [...new Set(array)]
  const groups = dedupe([...categories, ...others, ...locations, first, ...columns])
  return {
    title,
    place: dedupe([...locations, ...others, ...columns]),
    letter: dedupe([title, ...columns]),
    time: times,
    measure: [...measures, length],
    group: groups,
    across: dedupe([...locations, ...categories, ...others, first, ...columns]),
    hasPlace: locations.length > 0,
  }
}
export const same = (a, b) => a && b && (a.derived ? a.derived === b.derived : a.key === b.key)
export function read(row, column) {
  if (!column) return null
  if (column.derived === "initial") return initial(row.title)
  if (column.derived === "length") return Array.from(row.title).length
  return row.values[column.key]
}
export function convert(rows, title, lens, field) {
  return rows.map((row) => {
    const label = text(row.values[title.key]) || "Untitled"
    const item = { ...row, title: label }
    const raw = read(item, field)
    item.value = lens === "time" ? dateNumber(raw) : lens === "measure" ? number(raw) : text(raw)
    item.groups = lens === "letter" ? [initial(text(raw))] : parts(raw)
    if (!item.groups.length) item.groups = [blank]
    return item
  })
}
export function grouped(items, by = (i) => i.groups) {
  const buckets = new Map()
  for (const row of items) {
    const values = by(row)
    for (const value of values.length ? values : [blank]) {
      if (!buckets.has(value)) buckets.set(value, [])
      buckets.get(value).push(row)
    }
  }
  return [...buckets].sort(([a], [b]) => (a === blank ? 1 : b === blank ? -1 : alpha(a, b)))
}
export function wordIndex(items) {
  const index = new Map()
  for (const row of items) {
    const matches = String(row.value).matchAll(/[\p{L}\p{N}][\p{L}\p{M}\p{N}'’-]*/gu)
    for (const m of matches) {
      const term = m[0].toLocaleLowerCase()
      if (!index.has(term)) index.set(term, [])
      index.get(term).push({ row, offset: m.index, length: m[0].length })
    }
  }
  return [...index].sort(([a, x], [b, y]) => y.length - x.length || alpha(a, b))
}

// Binary splits preserve relative area without implying geographic coordinates.
export function tiles(groups, w = 100, h = 100, x = 0, y = 0) {
  if (!groups.length) return []
  if (groups.length === 1) return [{ group: groups[0], x, y, w, h }]
  const total = groups.reduce((n, [, rr]) => n + rr.length, 0)
  let i = 1,
    size = groups[0][1].length
  while (i < groups.length - 1 && size + groups[i][1].length / 2 < total / 2)
    size += groups[i++][1].length
  const cut = size / total
  const left = groups.slice(0, i),
    right = groups.slice(i)
  return w * 1.5 >= h
    ? [...tiles(left, w * cut, h, x, y), ...tiles(right, w * (1 - cut), h, x + w * cut, y)]
    : [...tiles(left, w, h * cut, x, y), ...tiles(right, w, h * (1 - cut), x, y + h * cut)]
}

// Compare like with like. Sets use shared values, numbers and dates use distance.
export function neighbors(rows, title, lens, field, id) {
  const items = convert(rows, title, lens, field)
  const current = items.find((r) => r.id === id)
  if (!current || !field) return null
  const other = items.filter((r) => r !== current)
  if (lens === "time" || lens === "measure") {
    if (current.value == null) return null
    const gap = (r) => Math.abs(r.value - current.value)
    const ranked = other
      .filter((r) => r.value != null)
      .sort((a, b) => gap(a) - gap(b) || alpha(a.title, b.title))
    const distance = ranked.length ? gap(ranked[0]) : null
    const suffix = lens === "time" ? " day" : ""
    const diff = lens === "time" ? distance / 86400000 : distance
    const label =
      distance == null
        ? "No comparison"
        : distance === 0
          ? "Same value"
          : diff.toLocaleString(undefined, { maximumSignificantDigits: 4 }) +
            suffix +
            (suffix && diff !== 1 ? "s" : "") +
            " apart"
    return { label, rows: ranked.filter((r) => gap(r) === distance) }
  }
  const values = current.groups.filter((g) => g !== blank)
  if (!values.length) return null
  return {
    label: values.join(" · "),
    rows: other.filter((r) => r.groups.some((g) => values.includes(g))),
  }
}
