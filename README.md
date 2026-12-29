# The Medium

Which records belong next to each other? Pick one and change the organizing principle. A note that sits next to another because both were written on a train might have more in common with a library visit when you look at how long each activity took.

The Medium is one read-only Notion custom block with ten views. The five organizing principles come from Richard Saul Wurman’s *Information Anxiety*. This project uses **continuum**, the original term for a measurable range. Later accounts use **hierarchy** in the acronym LATCH.

## Try it

In the fictional Field notes example, choose **Browse** and pick **A chapter before the train**. Open **Neighbors**. By location the note belongs with other moments at the station. By activity it belongs with reading elsewhere. By duration the closest entry is **The next connection**, a 13-minute wait. Click a neighbor to follow that record, or choose a different organizing principle to keep the original record highlighted.

| Organize by | First view | Second view |
| --- | --- | --- |
| Location | **Mosaic** sizes places by record count. | **Route** groups consecutive stops in time or source order. |
| Alphabet | **Index** jumps to an initial. | **Concordance** finds a word in its original context. |
| Time | **Timeline** puts events in order and marks longer gaps. | **Rhythm** shows when records cluster on a calendar. |
| Category | **Cross table** compares two columns, one dot per membership. | **Stacks** collects entries under each shared value. |
| Continuum | **Ranking** compares magnitudes on a common scale. | **Distribution** lets you open a range and inspect its records. |

Search narrows the records behind every view. **Title** sets the display column. **By** changes the field for the current principle. Select a cell or a group to inspect the underlying records. Neighbors match a shared place, initial or category, or the smallest absolute time or numeric difference. Ties stay available. These are explicit relationships between the data you supplied.

## Run the offline demo

Use Node.js 22.23.4 or later and npm 10.9.9 or later.

```sh
npm install
npm run preview
```

Open `dist/The-Medium.html` in a browser. All the code and fictional samples are inside the file. **Paste data** accepts a spreadsheet selection with headers, CSV, a JSON array of records or a plain list. **Open file** reads the same formats from disk. Imported data stays in memory in the current tab. Reload to clear it.

## Use in Notion

The workspace needs custom blocks and Workers enabled, permission to create a Worker and edit a page, and access to the chosen database. Check [Notion's requirements](https://www.notion.com/help/custom-blocks) and the [developer quickstart](https://developers.notion.com/custom-blocks/quickstart).

```sh
npm install
npm run check
npx --no-install ntn login
npm run dev
```

Use the dev shell to check the block. Stop the server, then publish the Worker to the intended workspace.

```sh
npx --no-install ntn workers deploy --name the-medium
```

Insert `/medium` on an editable page. In **Data access**, connect **Records** to a database. A second instance can use a different database without editing or redeploying the code. For later updates, keep the generated `workers.json` locally and use `npx --no-install ntn workers deploy`. Deployment alone does not insert blocks into existing pages.

## Scope and behavior

- The Worker requests only `page.read` for the bound source. It has no fixed property names, site-specific filters, database IDs, external services or write actions. It reads visible row properties, including drafts when the viewer can read them. **Open in Notion** opens the original page.
- The block displays up to 999 active records and warns when the SDK reports a partial result. Empty values stay visible. Hidden properties are skipped. Several values in one field can put a row in several groups. Large cross tables collect additional columns into an Other group.
- You can assign a location manually, such as a shelf or a folder. Mosaic does not infer geographic coordinates. If dates are missing, Time explains what it needs. In a text-only list, Continuum can measure title length. ISO dates and year fields work best. Time uses UTC and the start of each range.
- Unnamed people or related pages get temporary labels within the binding. File values use names. Unsupported complex property values appear blank. Selections reset when the block is reloaded.
- `npm test` uses Node's test runner and a simulated DOM. The Notion adapter tests use synthetic SDK responses. The offline demo does not require Notion credentials.

## Further reading

Richard Saul Wurman, *Information Anxiety* (1989). See also [Web Style Guide on organizing information](https://www.webstyleguide.com/wsg3/3-information-architecture/2-organizing-information.html) and [Notion's data source schemas](https://developers.notion.com/workers/reference/sdk#data-source-schemas).
