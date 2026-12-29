import { mount } from "../blocks/medium/src/reader.js"
import { parseTable } from "../blocks/medium/src/import.js"
import { el, button, picker, glyph } from "../blocks/medium/src/dom.js"
import { samples } from "./samples.js"
import "../blocks/medium/src/style.css"
import "./demo.css"
const root = document.getElementById("reader"),
  controls = document.getElementById("controls"),
  editor = document.getElementById("editor")
const file = el("input")
file.type = "file"
file.accept = ".csv,.tsv,.json,.txt"
file.hidden = true
let reader, source
const names = Object.keys(samples)
const sourcePick = picker("Example database", names, 0, (i) => use(samples[names[i]], names[i], i))
const upload = button(
  "subtle",
  glyph("upload"),
  () => file.click(),
  "Open a local CSV, TSV, JSON or text file",
)
upload.append("Open file")
const paste = button("subtle", "Paste data", () => showEditor())
controls.append(sourcePick, upload, paste, file)
function use(input, name, i = -1) {
  const table = parseTable(input, name)
  reader?.destroy()
  reader = mount(root, { table })
  source = i
  editor.hidden = true
  editor.replaceChildren()
  if (sourcePick.options.length > names.length) sourcePick.remove(names.length)
  if (i === -1) {
    const o = el("option", "", name)
    o.disabled = true
    sourcePick.append(o)
  }
  sourcePick.selectedIndex = i === -1 ? names.length : i
  document.querySelector("#provenance").textContent = i === -1 ? "Local data" : "Fictional example"
}
function showEditor(initialError) {
  const box = el("textarea")
  box.rows = 6
  box.setAttribute("aria-label", "Paste your data")
  box.placeholder = "Name,Area,Date,Amount\nOne,East,2026-05-19,15\nTwo,West,2026-05-22,30"
  const msg = el("div", "warn", initialError)
  msg.setAttribute("role", "alert")
  const cancel = button("subtle", "Cancel", () => {
    editor.hidden = true
    editor.replaceChildren()
    paste.focus()
  })
  const load = button("subtle primary", "Explore", () => {
    try {
      use(box.value, "Pasted data")
    } catch (error) {
      msg.textContent = error.message
    }
  })
  editor.replaceChildren(
    el("b", "", "Paste your data"),
    el(
      "p",
      "",
      "Copy a table with column headings, a JSON array or one item per line. Your data stays in this tab.",
    ),
    box,
    msg,
    el("div", "inline", load, cancel),
  )
  editor.hidden = false
  box.focus()
  box.addEventListener("keydown", (e) => {
    if (e.key === "Escape") cancel.click()
  })
}
file.addEventListener("change", async () => {
  const f = file.files?.[0]
  if (!f) return
  try {
    use(await f.text(), f.name)
  } catch (e) {
    showEditor(e.message)
  } finally {
    file.value = ""
  }
})
use(samples[names[0]], names[0], 0)
