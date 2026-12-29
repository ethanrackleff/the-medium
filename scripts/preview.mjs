import { build } from "esbuild"
import { mkdir, writeFile } from "node:fs/promises"
const { outputFiles } = await build({
  entryPoints: ["scripts/demo.js"],
  bundle: true,
  format: "iife",
  target: "es2022",
  outfile: "dist/demo.js",
  write: false,
})
const part = (ext) => outputFiles.find((o) => o.path.endsWith(ext)).text
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer">
<title>The Medium</title><style>${part(".css")}</style></head>
<body class="demo"><main>
<header class="line pageHead">
<div class="inline identity">
<svg aria-hidden="true" width="37" height="38" viewBox="0 0 42 42" fill="var(--bg)" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round">
<path d="M4 7L22 3L29 32L11 36Z" fill="var(--ink)"/>
<path d="M10 5L30 6L29 36L9 35Z"/>
<path d="M19 6L39 12L31 40L11 34Z"/>
<path d="M21 12L34 16M20 16L33 20M19 20L28 23M18 24L24 26"/>
<circle cx="16" cy="31" r="1.1" fill="currentColor"/></svg>
<h1>The Medium</h1></div>
<div id="controls" class="inline controls"></div></header>
<section id="editor" hidden></section>
<div id="reader"></div>
<footer class="line"><span>After Richard Saul Wurman’s five ways of organizing information in <em>Information Anxiety</em>.</span><span id="provenance"></span></footer>
</main><script>${part(".js").replaceAll("</script", "<\\/script")}</script></body></html>`
await mkdir("dist", { recursive: true })
await writeFile("dist/The-Medium.html", html)
console.log("Open dist/The-Medium.html to explore a local table.")
