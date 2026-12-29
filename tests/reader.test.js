import test from "node:test"
import assert from "node:assert/strict"
import { JSDOM } from "jsdom"
import { parseTable } from "../blocks/medium/src/import.js"
import { mount } from "../blocks/medium/src/reader.js"
import {
  convert,
  fields,
  neighbors,
  lenses,
  tiles,
  grouped,
  wordIndex,
  dateNumber,
} from "../blocks/medium/src/organize.js"
import { samples } from "../scripts/samples.js"
const example = parseTable(samples["Field notes"], "Field notes")
const archive = parseTable(samples["Print archive"], "Print archive")
function show(table, open) {
  const dom = new JSDOM("<main></main>")
  const errors = []
  dom.window.addEventListener("error", (e) => errors.push(e.error))
  globalThis.document = dom.window.document
  const root = document.querySelector("main")
  const view = mount(root, { table, open })
  return {
    view,
    root,
    get: (s) => root.querySelector(s),
    all: (s) => Array.from(root.querySelectorAll(s)),
    check() {
      assert.deepEqual(errors, [])
      assert.doesNotMatch(root.textContent, /undefined|NaN|\[object Object\]/)
    },
    close() {
      view.destroy()
      dom.window.close()
      delete globalThis.document
    },
  }
}
test("All ten formats react to different schemas and selections", () => {
  for (const data of [example, archive]) {
    const h = show(data)
    h.get(".cell").click()
    h.get(".drawer .record")?.click()
    assert.ok(h.get(".following"))
    const label = h.get(".following b").textContent
    for (const [i, l] of lenses.entries()) {
      h.all(".tab")[i].click()
      for (const [j, [, name]] of l.modes.entries()) {
        h.all(".segment")[j].click()
        assert.equal(h.get('.segment[aria-pressed="true"]').textContent, name)
        assert.equal(h.get(".following b").textContent, label)
        assert.ok(h.get(".canvas button"), name)
        h.check()
      }
    }
    h.get(".following").click()
    assert.equal(h.all(".neighborLine").length, 5)
    h.get(".hop").click()
    assert.notEqual(h.get(".following b").textContent, label)
    h.check()
    h.close()
  }
})
test("Rows in two categories can be found through both without duplicate membership", () => {
  const data = parseTable("Item,Tags,City\nA,x|y|y,Rome\nB,x,Paris\nC,y,Rome\nD,,")
  const map = fields(data)
  const items = convert(data.rows, map.title, "group", map.group[0])
  assert.deepEqual(
    grouped(items).map(([k, v]) => [k, v.length]),
    [
      ["x", 2],
      ["y", 2],
      ["—", 1],
    ],
  )
  assert.deepEqual(
    neighbors(data.rows, map.title, "group", map.group[0], "row-1").rows.map((r) => r.title),
    ["B", "C"],
  )
  const area = tiles(grouped(items))
  assert.equal(
    area.reduce((n, t) => n + t.w * t.h, 0),
    10000,
  )
  for (const tile of area) assert.ok(Math.abs(tile.w * tile.h - tile.group[1].length * 2000) < 1e-5)
})
test("Search, column changes, focus and live refresh never leak old results", () => {
  const h = show(example)
  h.get(".cell").click()
  h.get('button[aria-label="Search records"]').click()
  const field = h.get(".search")
  field.value = "newsletter"
  field.dispatchEvent(new document.defaultView.Event("input"))
  assert.equal(h.get(".source small").textContent, "1 record")
  h.get(".cell").click()
  assert.equal(h.get(".following b").textContent, "The slow newsletter")
  const p = h.get('[aria-label="Category field"]')
  p.selectedIndex = 1
  p.dispatchEvent(new document.defaultView.Event("change"))
  assert.equal(h.get(".axis").textContent, "Tool")
  h.view.update(archive)
  assert.ok(!h.get(".following"))
  assert.ok(!h.get(".drawer"))
  assert.ok(!h.root.textContent.includes("newsletter"))
  h.check()
  h.close()
})
test("A text list offers measured lengths, initials and words, leaving unknown dates or places empty", () => {
  const data = parseTable(samples.Questions)
  const h = show(data)
  assert.ok(h.get(".index"))
  h.all(".tab")[3].click()
  assert.ok(h.get(".stack"))
  h.all(".tab")[2].click()
  assert.match(h.get(".empty").textContent, /date/)
  h.all(".tab")[0].click()
  assert.match(h.get(".empty").textContent, /shelf/)
  const sel = h.get('[aria-label="Location field"]')
  sel.selectedIndex = 0
  sel.dispatchEvent(new document.defaultView.Event("change"))
  assert.ok(h.get(".tile"))
  h.all(".tab")[4].click()
  assert.equal(h.all(".record").length, data.rows.length)
  h.all(".tab")[1].click()
  h.all(".segment")[1].click()
  assert.ok(h.get(".match"))
  h.check()
  h.close()
})
test("Concordance retains matching words and punctuation without injecting HTML", () => {
  const data = parseTable("Café + café!\n<img src=x onerror=alert(1)>\nCafé")
  const c = fields(data).title,
    terms = wordIndex(convert(data.rows, c, "letter", c))
  assert.equal(terms[0][0], "café")
  assert.equal(terms[0][1].length, 3)
  const h = show(data)
  h.all(".tab")[1].click()
  assert.equal(h.get("img"), null)
  assert.match(h.root.textContent, /<img/)
  h.check()
  h.close()
})
test("Zero, negatives, ties and blanks are counted separately", () => {
  const data = parseTable("Item,Rate\nA,-1\nB,0\nC,1\nD,")
  const map = fields(data)
  const next = neighbors(data.rows, map.title, "measure", map.measure[0], "row-2")
  assert.deepEqual(
    next.rows.map((r) => r.title),
    ["A", "C"],
  )
  const h = show(data)
  h.all(".tab")[4].click()
  assert.equal(h.all(".record").length, 3)
  assert.ok(h.get(".s-missing"))
  h.all(".segment")[1].click()
  h.get(".s-bin:not(:disabled)").click()
  assert.ok(h.get(".drawer"))
  h.check()
  h.close()
})
test("Dates never borrow a missing value, malformed days are excluded", () => {
  assert.equal(dateNumber("2026-02-30"), null)
  assert.equal(dateNumber(null), null)
  assert.equal(dateNumber(2007), Date.UTC(2007, 0, 1))
  assert.equal(dateNumber("2026-01-15"), Date.UTC(2026, 0, 15))
})
test("The reader has no dependency on an external page handler", async () => {
  let id
  const h = show(archive, async (page) => {
    id = page
    throw new Error("Page unavailable")
  })
  h.get(".cell").click()
  h.get(".drawer .record")?.click()
  h.get(".original").click()
  await new Promise((resolve) => setTimeout(resolve, 0))
  assert.ok(archive.rows.some((r) => r.id === id))
  assert.equal(h.get(".warn").textContent, "Page unavailable")
  h.view.update({ ...archive, rows: [] })
  assert.ok(h.get(".empty"))
  h.check()
  h.close()
})
