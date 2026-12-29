export function el(tag, cls, ...children) {
  const n = document.createElement(tag)
  if (cls) n.className = cls
  for (const c of children) if (c != null && c !== false) n.append(c)
  return n
}
export function button(cls, label, click, hint) {
  const node = el("button", cls, label)
  node.type = "button"
  if (hint) {
    node.title = hint
    node.setAttribute("aria-label", hint)
  }
  node.addEventListener("click", click)
  return node
}
export function picker(label, options, index, onChange) {
  const p = el("select", "pick")
  p.title = label
  p.setAttribute("aria-label", label)
  options.forEach((name, i) => {
    const o = el("option", "", name)
    o.value = String(i)
    p.append(o)
  })
  p.selectedIndex = index
  p.addEventListener("change", () => onChange(p.selectedIndex))
  return p
}
export function glyph(name) {
  const paths = {
    place: "M18 8a8 8 0 1 0-16 0q0 5 8 11 8-6 8-11ZM13 8a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
    letter: "M2 12 6 2l4 10M4 9h4M12 9h6l-6 9h6",
    time: "M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM10 5v5l4 2",
    group: "M2 2h6v6H2zM12 2h6v6h-6zM2 12h6v6H2zM12 12h6v6h-6z",
    measure: "M2 4h16M2 10h11M2 16h6",
    find: "M14 8a6 6 0 1 0-12 0 6 6 0 1 0 12 0ZM13 13l5 5",
    db: "M2 3h16v14H2zM2 8h16M8 8v9M2 12.5h16",
    trace:
      "M13 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0M10 2a8 8 0 1 0 0 16 8 8 0 1 0 0-16M10 0v4M10 16v4M0 10h4M16 10h4",
    upload: "M2 13v4h16v-4M10 13V2M5 7l5-5 5 5",
  }
  const ns = "http://www.w3.org/2000/svg",
    svg = document.createElementNS(ns, "svg"),
    p = document.createElementNS(ns, "path")
  for (const [k, v] of Object.entries({
    viewBox: "-1 -1 22 22",
    height: "17",
    width: "17",
    fill: "none",
    stroke: "currentColor",
    "stroke-width": "1.6",
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    "aria-hidden": "true",
  }))
    svg.setAttribute(k, v)
  p.setAttribute("d", paths[name])
  svg.append(p)
  return svg
}
export const count = (n) => n.toLocaleString() + " record" + (n === 1 ? "" : "s")
export const contains = (rows, id) => rows.some((r) => r.id === id)
export const paint = (node, i) => {
  node.style.setProperty("--tone", "var(--c" + (i % 7) + ")")
  return node
}
