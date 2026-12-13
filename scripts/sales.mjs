// A small fixed teaching sample for offline use. No user input or address strings are saved.
import { readFile, writeFile, rename } from "node:fs/promises";
import { credit, lookup, snapshot } from "../web/sales/model.mjs";
const target = new URL("../web/data/sale-examples.json", import.meta.url);
const examples = [
  ["york", "York", "YO23 1AL"],
  ["cardiff", "Cardiff", "CF10 5NS"],
  ["salford", "Salford", "M50 3TY"],
  ["london", "London", "SE16 7WB"],
  ["bangor", "Bangor", "LL57 2NH"],
  ["manchester", "Manchester", "M1 2BL"],
];
let old;
try {
  old = JSON.parse(await readFile(target));
} catch (e) {
  if (e.code !== "ENOENT") throw e;
}
const places = [];
for (const [key, name, code] of examples) {
  const saved = old?.places.find((p) => p.key === key);
  try {
    const { rows, more } = await lookup(
      { code },
      0,
      AbortSignal.timeout(40000),
    );
    const records = snapshot(rows);
    if (
      more ||
      records.length < 10 ||
      records.length < (saved?.rows.length || 0) * 0.9 ||
      !rows.some((r) => r.address.includes(name.toUpperCase()))
    )
      throw Error("Invalid sample coverage");
    places.push({
      key,
      name,
      code,
      checked: new Date().toISOString().slice(0, 10),
      rows: records,
    });
    console.log(name, records.length, "sales");
  } catch (e) {
    if (!saved) throw e;
    console.warn(
      "::warning::Retained last checked Price Paid example for " + name,
    );
    places.push(saved);
  }
}
const tmp = new URL(target + ".tmp");
await writeFile(tmp, JSON.stringify({ credit, places }) + "\n");
await rename(tmp, target);
