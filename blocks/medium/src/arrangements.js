import { alpha, grouped, parts, read, tiles, wordIndex, blank } from "./organize.js"
import { el, button, count, paint, contains } from "./dom.js"

function dotLine(rows, focus) {
  const line = el("span", "dots")
  for (const r of rows.slice(0, 12)) line.append(el("i", r.id === focus ? "tracked" : ""))
  if (rows.length > 12) line.append(el("small", "", "+" + (rows.length - 12)))
  return line
}
function pickGroup(ctx, label, rows, cls, content) {
  const selected = contains(rows, ctx.focus)
  return button(
    cls + (selected ? " marked" : ""),
    content,
    () => ctx.group(label, rows),
    label + " · " + count(rows.length),
  )
}
const sortSize = ([a, x], [b, y]) => y.length - x.length || alpha(a, b)

function cross(ctx, groups) {
  const { items, across, field, focus } = ctx
  const values = (r) => parts(read(r, across))
  const axes = grouped(items, values)
  const list = el("div", "matrix-wrap")
  const grid = el("table", "matrix")
  const header = el("tr", "", el("th", "axis", field))
  const limit = 24
  const visible = axes.slice(0, limit)
  const remaining = axes.slice(limit)
  if (remaining.length)
    visible.push([
      "Other (" + remaining.length + ")",
      Array.from(new Set(remaining.flatMap(([, rows]) => rows))),
    ])
  for (const [key, rows] of visible)
    header.append(el("th", "", pickGroup(ctx, key, rows, "axisBtn", key)))
  header.append(el("th", "total", "Total"))
  const body = el("tbody")
  const colSets = visible.map(([, rows]) => new Set(rows))
  for (const [i, [name, rows]] of groups.entries()) {
    const r = paint(el("tr"), i)
    const label = el("span", "inline", el("i", "swatch"), name)
    r.append(el("th", "", pickGroup(ctx, name, rows, "rowLabel", label)))
    visible.forEach(([val], j) => {
      const both = rows.filter((row) => colSets[j].has(row))
      const cell = el(
        "td",
        "",
        both.length
          ? pickGroup(ctx, name + " × " + val, both, "cell", dotLine(both, focus))
          : el("span", "emptyMark", "·"),
      )
      r.append(cell)
    })
    r.append(el("td", "total", String(rows.length)))
    body.append(r)
  }
  grid.append(el("thead", "", header), body)
  list.append(grid)
  const total = groups.reduce((n, [, a]) => n + a.length, 0)
  const duplicates =
    total > items.length || axes.reduce((n, [, a]) => n + a.length, 0) > items.length
  return el(
    "div",
    "",
    list,
    el(
      "div",
      "legend",
      el(
        "span",
        "",
        "One dot per record" + (duplicates ? ". A record can appear in several groups." : "."),
      ),
      el("span", "", groups.length + " × " + visible.length),
    ),
  )
}
function stacks(ctx, groups) {
  const wrap = el("div", "stacks")
  for (const [i, [key, rows]] of groups.entries()) {
    const h = pickGroup(
      ctx,
      key,
      rows,
      "stackHeading",
      el(
        "span",
        "line",
        el("span", "inline", el("i", "swatch"), key),
        el("small", "", String(rows.length)),
      ),
    )
    const card = paint(el("section", "stack", h), i)
    const first = rows.slice(0, 6)
    if (ctx.focus && contains(rows, ctx.focus) && !contains(first, ctx.focus))
      first[5] = rows.find((r) => r.id === ctx.focus)
    for (const row of first) card.append(ctx.item(row))
    if (rows.length > 6) card.append(pickGroup(ctx, key, rows, "more", "Show all " + rows.length))
    wrap.append(card)
  }
  return wrap
}

function mosaic(ctx, groups) {
  const sorted = [...groups].sort(sortSize)
  const main = sorted.slice(0, 14)
  if (sorted.length > 14)
    main.push(["Other places", Array.from(new Set(sorted.slice(14).flatMap(([, rs]) => rs)))])
  const area = el("div", "area")
  const list = el("div", "areaKey")
  for (const [
    i,
    {
      group: [name, rows],
      x,
      y,
      w,
      h,
    },
  ] of tiles(main).entries()) {
    const label = el(
      "span",
      "tileLabel",
      el("small", "", String(i + 1).padStart(2, "0")),
      el("strong", "", name),
      el("span", "", count(rows.length)),
    )
    const b = paint(pickGroup(ctx, name, rows, "tile", label), i)
    Object.assign(b.style, { left: x + "%", top: y + "%", width: w + "%", height: h + "%" })
    area.append(b)
    list.append(
      paint(
        pickGroup(
          ctx,
          name,
          rows,
          "areaKeyItem",
          el(
            "span",
            "inline",
            el("i", "swatch"),
            String(i + 1).padStart(2, "0") + " " + name + " · " + rows.length,
          ),
        ),
        i,
      ),
    )
  }
  return el(
    "div",
    "",
    area,
    list,
    el("div", "legend", "Area represents the number of records in each place."),
  )
}

function route(ctx, groups) {
  const { sequence, items } = ctx
  const all = [...items].sort((a, b) => {
    if (!sequence) return 0
    const x = read(a, sequence),
      y = read(b, sequence)
    return x == null ? (y == null ? 0 : 1) : y == null ? -1 : alpha(String(x), String(y))
  })
  const keys = new Map(groups.map(([key], i) => [key, i]))
  const path = el("div", "path")
  let prev,
    stops = 0
  for (const r of all) {
    const place = r.groups.join(" · ")
    if (prev !== place) {
      stops++
      path.append(
        paint(
          el(
            "div",
            "station",
            el("span", "stationNo", String(stops).padStart(2, "0")),
            el("i", "halt"),
            el("b", "", place),
          ),
          keys.get(r.groups[0]),
        ),
      )
      prev = place
    }
    path.append(el("div", "stop", ctx.item(r, sequence ? String(read(r, sequence) || blank) : "")))
  }
  return el(
    "div",
    "",
    el(
      "div",
      "legend",
      stops +
        " stops in " +
        (sequence ? sequence.label + " order" : "source order") +
        ". Consecutive records in one place share a stop.",
    ),
    path,
  )
}

function index(ctx, groups) {
  const jump = el("div", "jump")
  const list = el("div", "index")
  for (const [key, rows] of groups) {
    const head = pickGroup(ctx, key, rows, "cap", key)
    jump.append(
      button("jumpLink", key, () => {
        head.focus({ preventScroll: true })
        head.scrollIntoView?.({ block: "nearest" })
      }),
    )
    const cluster = el("section", "initial", head)
    for (const row of [...rows].sort((a, b) => alpha(a.value, b.value)))
      cluster.append(ctx.item(row, row.value !== row.title ? row.value : ""))
    list.append(cluster)
  }
  return el("div", "", jump, list)
}
function words(ctx) {
  const words = wordIndex(ctx.items)
  if (!words.length) return el("div", "empty", "Choose a column with words to build a concordance.")
  const [term, hits] = words.find(([w]) => w === ctx.term) || words[0]
  const terms = el("div", "terms")
  for (const [w, v] of words) {
    const b = button("term", el("span", "line", w, el("small", "", String(v.length))), () =>
      ctx.chooseWord(w),
    )
    b.setAttribute("aria-pressed", String(w === term))
    terms.append(b)
  }
  const entries = el(
    "div",
    "lines",
    el(
      "div",
      "legend",
      term + " · " + hits.length + " occurrence" + (hits.length === 1 ? "" : "s"),
    ),
  )
  for (const { row, offset, length } of hits) {
    const s = row.value
    const content = el(
      "span",
      "kwic",
      el("span", "before", s.slice(Math.max(0, offset - 40), offset)),
      el("mark", "", s.slice(offset, offset + length)),
      el("span", "after", s.slice(offset + length, offset + length + 40)),
    )
    const b = button(
      "match" + (ctx.focus === row.id ? " marked" : ""),
      content,
      () => ctx.select(row),
      row.title,
    )
    entries.append(b)
  }
  return el("div", "concordance", terms, entries)
}

export function arrange(ctx) {
  const groups = grouped(ctx.items)
  return { matrix: cross, stacks, mosaic, route, index, words }[ctx.view](ctx, groups)
}
