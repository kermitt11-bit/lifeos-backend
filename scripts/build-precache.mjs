// Regenerate public/precache.json — the list of files the service worker
// caches on install so the whole app works offline from the first visit.
// Run after adding/removing files:  node scripts/build-precache.mjs
import { readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(fileURLToPath(new URL(".", import.meta.url)), "..", "public");
const SKIP = new Set(["precache.json", "sw.js"]);
const EXT = /\.(js|css|html|webmanifest|png|svg|json|woff2?)$/;

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const files = walk(root)
  .map((p) => "/" + relative(root, p).split(sep).join("/"))
  .filter((u) => EXT.test(u) && !SKIP.has(u.slice(1)))
  .sort();

writeFileSync(join(root, "precache.json"), JSON.stringify(["/", ...files], null, 0) + "\n");
console.log(`precache.json: ${files.length + 1} entries`);
