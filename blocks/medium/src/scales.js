import { el as node, count, contains, button } from "./dom.js"

const day = 86400000
const monthNames = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ")
const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
const numbers = new Intl.NumberFormat("en-US", { maximumSignificantDigits: 14 })

function number(n) {
  return Math.abs(n) >= 1e10 || (n && Math.abs(n) < 1e-4)
    ? n.toExponential(4).replace(/\.?0+e/, "e")
    : numbers.format(n || 0)
}

const el = (tag, name, ...children) => node(tag, "s-" + name, ...children)
const year = (d) => d.getUTCFullYear()
const month = (d) => monthNames[d.getUTCMonth()]
const annual = (rows) =>
  rows.every((r) => {
    const d = new Date(r.value)
    return d.getUTCMonth() === 0 && d.getUTCDate() === 1
  })
const date = (d) => month(d) + " " + d.getUTCDate() + ", " + year(d)
const byTime = (a, b) => a.value - b.value

function bucket(ctx, cls, label, rows, ...children) {
  const b = button(
    "s-" + cls,
    null,
    () => ctx.group(label, rows),
    label + " · " + count(rows.length),
  )
  b.append(...children)
  b.disabled = !rows.length
  if (contains(rows, ctx.focus)) b.classList.add("s-selected")
  return b
}

function record(ctx, row, detail) {
  const node = ctx.item(row, detail)
  if (row.id === ctx.focus) node.classList.add("s-selected")
  return node
}

function timeline(ctx, rows) {
  rows.sort(byTime)
  const short = rows.at(-1).value - rows[0].value <= 730 * day
  const onlyYears = annual(rows)
  const periods = new Map()
  for (const row of rows) {
    const d = new Date(row.value)
    const key = short && !onlyYears ? month(d) + " " + year(d) : String(year(d))
    if (!periods.has(key)) periods.set(key, [])
    periods.get(key).push(row)
  }

  const out = el("div", "timeline")
  let last
  for (const [label, group] of periods) {
    const section = el("section", "period")
    section.append(
      bucket(
        ctx,
        "caption",
        label,
        group,
        el("span", "period-name", label),
        el("span", "amount", count(group.length)),
      ),
    )
    for (const row of group) {
      const d = new Date(row.value)
      const gap = Math.floor(row.value / day) - Math.floor(last / day)
      if (gap > 30 && !onlyYears)
        section.append(el("div", "gap", number(gap) + " days since the previous record"))
      const detail = onlyYears
        ? ""
        : short
          ? weekdays[(d.getUTCDay() + 6) % 7] + " " + d.getUTCDate()
          : month(d) + " " + d.getUTCDate()
      section.append(record(ctx, row, detail))
      last = row.value
    }
    out.append(section)
  }
  return out
}

// The calendar switches resolution with its span. Even very sparse dates use a bounded grid.
function calendar(rows) {
  const start = new Date(rows[0].value),
    end = new Date(rows.at(-1).value)
  const first = Math.floor(start.getTime() / day)
  const last = Math.floor(end.getTime() / day)
  const span = year(end) - year(start)
  if (last - first <= 98 && !annual(rows)) {
    const monday = first - ((start.getUTCDay() + 6) % 7)
    return {
      unit: "Day",
      headers: weekdays,
      start: monday,
      lines: 1 + Math.floor((last - monday) / 7),
      key: (d) => Math.floor(d.getTime() / day),
      valid: (n) => n >= first && n <= last,
      side: (n) => {
        const d = new Date(Math.max(n, first) * day)
        return month(d) + " " + d.getUTCDate()
      },
      label: (n) => date(new Date(n * day)),
    }
  }
  if (span < 10 && !annual(rows)) {
    return {
      unit: "Month",
      headers: monthNames,
      start: 12 * year(start),
      lines: span + 1,
      key: (d) => year(d) * 12 + d.getUTCMonth(),
      valid: (n) =>
        n >= year(start) * 12 + start.getUTCMonth() && n <= year(end) * 12 + end.getUTCMonth(),
      side: (n) => String(n / 12),
      label: (n) => monthNames[((n % 12) + 12) % 12] + " " + Math.floor(n / 12),
    }
  }
  const step = Math.max(1, Math.ceil((span + 1) / 60))
  const width = Math.min(10, Math.floor(span / step) + 1)
  const boundary = (n) => year(start) + n * step
  return {
    unit: step === 1 ? "Year" : step + " years",
    headers: Array(width).fill(""),
    start: 0,
    lines: 1 + Math.floor(span / (step * width)),
    key: (d) => Math.floor((year(d) - year(start)) / step),
    valid: (n) => boundary(n) <= year(end),
    side: () => "",
    label: (n) =>
      step === 1
        ? String(boundary(n))
        : boundary(n) + "–" + Math.min(year(end), boundary(n + 1) - 1),
    stamps: true,
  }
}

function rhythm(ctx, rows) {
  rows.sort(byTime)
  const cal = calendar(rows)
  const groups = new Map()
  for (const row of rows) {
    const key = cal.key(new Date(row.value))
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(row)
  }
  const peak = Math.max(...Array.from(groups.values(), (g) => g.length))
  const grid = el("div", "grid")
  grid.style.setProperty("--s-width", cal.headers.length)
  const legend = el("div", "legend")
  if (cal.stamps) grid.classList.add("s-years")
  else {
    grid.append(el("span", "tick", cal.unit === "Day" ? String(year(new Date(rows[0].value))) : ""))
    for (const h of cal.headers) grid.append(el("span", "tick", h))
  }
  const show = (label, group) => {
    legend.textContent = label + " · " + count(group.length)
  }
  let selected
  for (let i = 0; i < cal.lines; i++) {
    const offset = cal.start + i * cal.headers.length
    if (!cal.stamps) grid.append(el("span", "side", cal.side(offset)))
    for (let j = 0; j < cal.headers.length; j++) {
      const key = offset + j
      if (!cal.valid(key)) {
        grid.append(el("span", "blank"))
        continue
      }
      const group = groups.get(key) || []
      const label = cal.label(key)
      const cell = bucket(ctx, "cell", label, group, String(group.length || ""))
      if (cal.stamps) cell.prepend(el("span", "stamp", label))
      if (group.length) cell.style.setProperty("--s-density", 12 + (group.length / peak) * 49 + "%")
      if (cell.classList.contains("s-selected")) selected = [label, group]
      for (const event of ["mouseenter", "focus"])
        cell.addEventListener(event, () => show(label, group))
      grid.append(cell)
    }
  }
  const peakKey = Array.from(groups).find(([, g]) => g.length === peak)[0]
  show(...(selected || [cal.label(peakKey), groups.get(peakKey)]))
  return el(
    "div",
    "rhythm",
    el("div", "eyebrow", ctx.field + " · " + cal.unit + " · UTC"),
    grid,
    el("div", "line", legend, el("span", "amount", "Peak " + peak)),
  )
}

function ranking(ctx, rows) {
  rows.sort((a, b) => b.value - a.value)
  const min = Math.min(rows.at(-1).value, 0),
    max = Math.max(rows[0].value, 0)
  const scale = Math.max(Math.abs(min), max) || 1
  const x = (n) => ((n / scale - min / scale) / (max / scale - min / scale || 1)) * 100
  const out = el("div", "ranks")
  out.append(
    el("div", "line", el("span", "eyebrow", ctx.field), el("span", "amount", "High to low")),
  )
  let rank = 0
  rows.forEach((row, i) => {
    if (!i || row.value !== rows[i - 1].value) rank = i + 1
    const bar = el("span", "bar")
    bar.style.left = Math.min(x(0), x(row.value)) + "%"
    bar.style.width = Math.abs(x(row.value) - x(0)) + "%"
    const axis = el("span", "zero")
    axis.style.left = x(0) + "%"
    const b = record(ctx, row, number(row.value))
    b.prepend(el("span", "rank", String(rank).padStart(2, "0")))
    b.append(el("span", "scale", bar, axis))
    out.append(b)
  })
  return out
}

function distribution(ctx, rows) {
  rows.sort(byTime)
  const low = rows[0].value,
    high = rows.at(-1).value
  const n = low === high ? 1 : Math.min(10, Math.ceil(Math.sqrt(rows.length)))
  // Interpolating from both ends keeps opposite-sign limits finite.
  const edges = [low]
  for (let i = 1; i < n; i++) {
    const edge = low * (1 - i / n) + high * (i / n)
    if (edge > edges.at(-1) && edge < high) edges.push(edge)
  }
  edges.push(high)
  const bins = edges.slice(1).map(() => [])
  let k = 0
  for (const row of rows) {
    while (k < bins.length - 1 && row.value >= edges[k + 1]) k++
    bins[k].push(row)
  }
  const peak = Math.max(...bins.map((g) => g.length))
  const hist = el("div", "hist")
  const detail = el("div", "legend")
  const format = new Set(edges.map(number)).size === edges.length ? number : String
  let selected, largest
  bins.forEach((bin, i) => {
    const last = i === bins.length - 1
    const label =
      low === high
        ? number(low)
        : format(edges[i]) + (last ? " to " : " to < ") + format(edges[i + 1])
    const bar = el("span", "pillar")
    bar.style.height = (bin.length / peak) * 100 + "%"
    const b = bucket(ctx, "bin", label, bin, el("span", "amount", String(bin.length)), bar)
    if (b.classList.contains("s-selected")) selected = b
    if (bin.length === peak && !largest) largest = b
    for (const event of ["mouseenter", "focus"])
      b.addEventListener(event, () => {
        detail.textContent = b.title
      })
    hist.append(b)
  })
  detail.textContent = (selected || largest).title
  const mid = Math.floor(rows.length / 2)
  const median = rows.length % 2 ? rows[mid].value : rows[mid - 1].value / 2 + rows[mid].value / 2
  return el(
    "div",
    "distribution",
    el(
      "div",
      "line",
      el("span", "eyebrow", ctx.field),
      el("span", "amount", "Median " + number(median)),
    ),
    hist,
    el("div", low === high ? "one" : "line", format(low), low === high ? "" : format(high)),
    detail,
  )
}

export function scales(ctx) {
  const time = ["timeline", "rhythm"].includes(ctx.view)
  const rows = [],
    missing = []
  for (const row of ctx.items) {
    const valid =
      Number.isFinite(row.value) && (!time || Number.isFinite(new Date(row.value).getTime()))
    if (valid) rows.push(row)
    else missing.push(row)
  }
  const out = el("div", "view")
  if (rows.length) out.append({ timeline, rhythm, ranking, distribution }[ctx.view](ctx, rows))
  else
    out.append(
      el("p", "empty", "No " + (time ? "dates" : "numbers") + " to show for " + ctx.field + "."),
    )
  if (missing.length) {
    const label = time ? "No usable date" : "No usable number"
    out.append(
      bucket(
        ctx,
        "missing",
        label,
        missing,
        label,
        el("span", "amount", count(missing.length) + " →"),
      ),
    )
  }
  return out
}
