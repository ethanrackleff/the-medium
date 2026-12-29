import { Worker } from "@notionhq/workers"

const worker = new Worker()
export default worker

worker.customBlock("medium", {
  path: "./blocks/medium",
  command: "npx vite build --base ./",
  output: "dist",
  name: "The Medium",
  slashCommand: "medium",
  description: "Explore a database by location, alphabet, time, category or hierarchy.",
  dataSources: {
    records: { name: "Records", description: "Choose the database you want to explore." },
  },
  grants: [{ action: "page.read", resource: "data_source:records" }],
})
