// Offline migration. Requires separate input/output; never overwrites the live snapshot.
const fs = require("node:fs");
const path = require("node:path");
const { classifyItem } = require("./item-type.cjs");
const [input, output] = process.argv.slice(2);
if (!input || !output || path.resolve(input) === path.resolve(output)) {
  console.error(
    "Usage: node scripts/classify-catalog.cjs input.json separate-output.json",
  );
  process.exit(1);
}
const data = JSON.parse(fs.readFileSync(input, "utf8"));
const counts = {};
for (const p of data.products) {
  p.classification = classifyItem(p.title ?? "");
  const key = p.classification.type ?? "unknown";
  counts[key] = (counts[key] ?? 0) + 1;
}
fs.writeFileSync(output, JSON.stringify(data), { flag: "wx" });
console.log(JSON.stringify({ total: data.products.length, counts }, null, 2));
