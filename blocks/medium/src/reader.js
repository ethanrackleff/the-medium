import { el, button, picker, count, glyph } from "./dom.js"
import { lenses, fields, same, convert, text, neighbors } from "./organize.js"
import { arrange } from "./arrangements.js"
import { scales } from "./scales.js"

function press(b, on) {
  b.setAttribute("aria-pressed", String(on))
  return b
}
function chooseField(label, options, current, fn) {
  return picker(
    label,
    options.map((f) => f.label),
    options.findIndex((f) => same(f, current)),
    (i) => fn(options[i]),
  )
}
const clipped = (v) => (v.length > 88 ? v.slice(0, 87) + "…" : v)

export function mount(root, { table, open }) {
  let lens = table.columns.length === 1 ? "letter" : "group",
    focus = null,
    panel = null,
    term = null,
    query = "",
    titleKey,
    find = false
  const choices = new Map(),
    modes = new Map()
  if (table.columns.length < 2) modes.set("group", "stacks")
  let active = true
  const frame = el("div", "medium")
  root.replaceChildren(frame)
  function selected(key, opts) {
    return opts.find((f) => same(f, choices.get(key))) || opts[0]
  }
  function change(fn) {
    panel = null
    term = null
    fn()
    render()
  }
  const jump = (id) =>
    change(() => {
      lens = id
    })
  function select(row) {
    focus = row.id
    panel = { type: "trace" }
    render()
    frame.querySelector(".drawer")?.scrollIntoView?.({ block: "nearest" })
  }
  function group(label, rows) {
    if (rows.length === 1) return select(rows[0])
    panel = { type: "list", label, rows }
    render()
    frame.querySelector(".drawer")?.scrollIntoView?.({ block: "nearest" })
  }
  function item(row, detail) {
    const b = button(
      "record" + (focus === row.id ? " focused" : ""),
      el("span", "entry", clipped(row.title)),
      () => select(row),
    )
    b.title = row.title
    if (detail != null && String(detail)) b.append(el("small", "", clipped(String(detail))))
    return b
  }
  function drawer(rows, map, by) {
    const box = el("section", "drawer")
    const close = button("subtle close", "×", () => change(() => {}), "Close details")
    const head = el("div", "line drawerHead")
    box.append(head)
    if (panel.type === "list") {
      head.append(el("strong", "", panel.label + " · " + count(panel.rows.length)), close)
      const list = el("div", "picks")
      for (const r of panel.rows) list.append(item(r))
      box.append(list)
      return box
    }
    const row = rows.find((r) => r.id === focus)
    if (!row) return null
    head.append(el("span", "inline", glyph("trace"), el("b", "", row.title)), close)
    const actions = el("div", "inline")
    for (const [key, label] of [
      ["trace", "Neighbors"],
      ["data", "Properties"],
    ]) {
      const b = press(
        button("subtle", label, () => {
          panel = { type: key }
          render()
        }),
        panel.type === key,
      )
      actions.append(b)
    }
    if (open)
      actions.append(
        button("subtle original", "Open in Notion ↗", async () => {
          try {
            await open(row.id)
          } catch (err) {
            if (active && box.isConnected)
              box.append(el("p", "warn", err.message || "This page could not be opened."))
          }
        }),
      )
    box.append(actions)
    if (panel.type === "data") {
      const dl = el("dl", "details")
      for (const c of table.columns)
        dl.append(el("dt", "", c.label), el("dd", "", text(row.values[c.key]) || "—"))
      box.append(dl)
    } else {
      box.append(
        el(
          "p",
          "note",
          "Who shares a place, initial or category? Which records are closest in time or value?",
        ),
      )
      const trail = el("div", "trail")
      for (const l of lenses) {
        const field = by[l.id]
        const n = neighbors(rows, map.title, l.id, field, focus)
        if (!n) continue
        const b = button(
          "neighbor",
          el("span", "basis", glyph(l.id), l.title),
          () => jump(l.id),
          "Switch to " + l.title + " by " + field.label,
        )
        b.append(el("small", "", field.label + " · " + clipped(n.label)))
        const first = n.rows[0]
        const others = el("div", "others")
        if (first) {
          others.append(
            button("hop", clipped(first.title), () => select(first), "Follow " + first.title),
          )
          if (n.rows.length > 1)
            others.append(
              button(
                "subtle",
                "+" + (n.rows.length - 1),
                () => group(l.title, n.rows),
                "See all " + count(n.rows.length),
              ),
            )
        } else others.append(el("small", "", "No match"))
        trail.append(el("div", "neighborLine", b, others))
      }
      box.append(trail)
    }
    return box
  }
  function render() {
    if (!active) return
    if (!table.columns.length) {
      frame.replaceChildren(
        el("div", "empty", "No readable columns are available. Check the database permissions."),
      )
      return
    }
    const map = fields(table, titleKey)
    const by = Object.fromEntries(lenses.map((l) => [l.id, selected(l.id, map[l.id])]))
    if (!map.hasPlace && !choices.has("place")) by.place = undefined
    const meta = lenses.find((l) => l.id === lens)
    const field = by[lens]
    const view = modes.get(lens) || meta.modes[0][0]
    const filtered = table.rows.filter(
      (row) =>
        !query ||
        table.columns.some((c) =>
          text(row.values[c.key]).toLocaleLowerCase().includes(query.toLocaleLowerCase().trim()),
        ),
    )
    const items = convert(filtered, map.title, lens, field)
    const focusRow = items.find((row) => row.id === focus)
    const head = el(
      "div",
      "line heading",
      el(
        "span",
        "inline source",
        glyph("db"),
        el("b", "", table.name),
        el("small", "", count(items.length)),
      ),
    )
    const tools = el("div", "inline")
    const browse = button("subtle", "Browse", () => {
      panel = { type: "list", label: table.name, rows: items }
      render()
    })
    browse.disabled = !items.length
    tools.append(
      browse,
      press(
        button(
          "subtle",
          glyph("find"),
          () => {
            find = !find
            if (!find) query = ""
            panel = null
            render()
            frame.querySelector("input")?.focus()
          },
          "Search records",
        ),
        find,
      ),
    )
    if (table.columns.length > 1)
      tools.append(
        el(
          "label",
          "inline caption",
          "Title",
          chooseField("Record title", table.columns, map.title, (c) =>
            change(() => {
              titleKey = c.key
            }),
          ),
        ),
      )
    head.append(tools)
    const body = [head]
    if (find) {
      const input = el("input", "search")
      input.type = "search"
      input.value = query
      input.placeholder = "Search all columns"
      input.setAttribute("aria-label", input.placeholder)
      input.addEventListener("input", () => {
        query = input.value
        const pos = input.selectionStart
        panel = null
        render()
        const next = frame.querySelector(".search")
        next.focus()
        next.setSelectionRange(pos, pos)
      })
      input.addEventListener("keydown", (e) => {
        if (e.key === "Escape")
          change(() => {
            query = ""
            find = false
          })
      })
      body.push(input)
    }
    const tabs = el("div", "tabs")
    for (const l of lenses) {
      const tab = press(
        button("tab", el("span", "inline", glyph(l.id), l.title), () => jump(l.id)),
        lens === l.id,
      )
      tabs.append(tab)
    }
    body.push(tabs)
    const mode = el("div", "segments")
    for (const [v, label] of meta.modes)
      mode.append(
        press(
          button("segment", label, () => change(() => modes.set(lens, v))),
          view === v,
        ),
      )
    const props = el("div", "inline props")
    if (map[lens].length) {
      const options = map[lens]
      const selectField = chooseField(meta.title + " field", options, field, (c) =>
        change(() => choices.set(lens, c)),
      )
      if (!field) {
        const o = el("option", "", "Select a place")
        o.disabled = true
        selectField.append(o)
        o.selected = true
      }
      props.append("By", selectField)
    }
    const other = map.across.filter((c) => !same(c, field))
    const across = selected("across", other)
    if (view === "matrix" && across)
      props.append(
        "×",
        chooseField("Second field", other, across, (c) => change(() => choices.set("across", c))),
      )
    const sequence = by.time
    if (view === "route" && sequence)
      props.append(
        "in",
        chooseField("Order by", map.time, sequence, (c) => change(() => choices.set("time", c))),
      )
    body.push(el("div", "line toolbar", mode, props))
    if (focusRow) {
      const trace = button(
        "following",
        el("span", "inline", glyph("trace"), "Following", el("b", "", clipped(focusRow.title))),
        () => select(focusRow),
      )
      const n = neighbors(filtered, map.title, lens, field, focus)
      const note = n
        ? n.rows.length
          ? clipped(n.rows[0].title) +
            (n.rows.length > 1 ? " +" + (n.rows.length - 1) : "") +
            " · " +
            n.label
          : "No match"
        : ""
      body.push(
        el(
          "div",
          "inline pin",
          trace,
          el("small", "", clipped(note)),
          button(
            "subtle close",
            "×",
            () =>
              change(() => {
                focus = null
              }),
            "Stop following",
          ),
        ),
      )
    }
    if (panel && (panel.type === "list" || focusRow)) body.push(drawer(items, map, by))
    if (!items.length)
      body.push(
        el(
          "div",
          "empty",
          query
            ? "No records match your search."
            : "There are no visible records in this database.",
        ),
      )
    else if (!field)
      body.push(
        el(
          "div",
          "empty",
          lens === "time"
            ? "No date column found. Use a date like 2026-06-18 or a Year column."
            : "Which field tells you where something belongs? Choose a place, folder or shelf above.",
        ),
      )
    else {
      const ctx = {
        items,
        field: field.label,
        focus,
        view,
        across,
        sequence,
        item,
        group,
        select,
        term,
        chooseWord: (w) => {
          const scroll = frame.querySelector(".terms")?.scrollTop
          term = w
          panel = null
          render()
          const terms = frame.querySelector(".terms")
          if (terms) terms.scrollTop = scroll || 0
        },
      }
      const result = lens === "measure" || lens === "time" ? scales(ctx) : arrange(ctx)
      body.push(el("div", "canvas", result))
      if (!focusRow)
        body.push(
          el("div", "hint", glyph("trace"), "Select a record to follow it across all five views."),
        )
    }
    frame.replaceChildren(...body.filter(Boolean))
  }
  render()
  return {
    update(next) {
      table = next
      panel = null
      if (!table.rows.some((r) => r.id === focus)) focus = null
      render()
    },
    destroy() {
      active = false
      frame.remove()
    },
  }
}
