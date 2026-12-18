import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { CITY_CLUSTER_TOPICS } from "../src/lib/seo/cityClusters.js";
import { TOPIC_HUBS } from "../src/lib/seo/topicHubs.js";

const root = new URL("../", import.meta.url);
const { rows } = JSON.parse(readFileSync(new URL("docs/seo-search-intent-map.json", root), "utf8"));
const ids = new Set();
function hasRoute(owner) {
  let directories = [fileURLToPath(new URL("src/app", root))];
  for (const segment of owner.split("/").filter(Boolean)) {
    directories = directories.flatMap((directory) => {
      const exact = join(directory, segment);
      const dynamic = readdirSync(directory, { withFileTypes: true })
        .filter((entry) => entry.isDirectory() && /^\[[^.[\]]+\]$/.test(entry.name))
        .map((entry) => join(directory, entry.name));
      return existsSync(exact) ? [exact, ...dynamic] : dynamic;
    });
  }
  return directories.some((directory) => ["page.js", "page.tsx", "page.ts"].some((file) => existsSync(join(directory, file))));
}
for (const row of rows) {
  assert.ok(row.id && !ids.has(row.id), "Unique intent IDs required");
  ids.add(row.id);
  assert.ok(row.primaryQuery && row.visitorTask && row.queryVariants.length);
  assert.ok(row.owner || row.status === "lucka", "Active search needs must name an owner");
  if (row.owner) assert.ok(hasRoute(row.owner), `Missing route template: ${row.owner}`);
  if (row.owner.startsWith("/topics/")) assert.ok(TOPIC_HUBS[row.owner.split("/").at(-1)]);
}
const mappedCategories = rows.filter((row) => row.owner.includes("/discover/")).map((row) => row.owner.split("/").at(-1));
assert.deepEqual([...mappedCategories].sort(), Object.keys(CITY_CLUSTER_TOPICS).sort());
const columns = ["id", "owner", "primaryQuery", "queryVariants", "visitorTask", "status", "priority", "note"];
const quote = (value) => `"${String(Array.isArray(value) ? value.join(" | ") : value ?? "").replaceAll('"', '""')}"`;
writeFileSync(new URL("docs/seo-search-intent-map.csv", root), `\uFEFF${columns.map(quote).join(",")}\r\n${rows.map((row) => columns.map((key) => quote(row[key])).join(",")).join("\r\n")}\r\n`);
console.log(`Validated ${rows.length} intent clusters, ${mappedCategories.length} city categories and ${rows.filter((row) => row.status === "lucka").length} documented gaps. CSV exported.`);
