// Writes index.html from src/page.tmpl: the product's name and address stand in brand.json alone.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const brand = JSON.parse(readFileSync("brand.json", "utf8"));
// Browsers keep films and pictures for a day: each has its content in its address, so a new one is never the old one.
const stamp = (path) => createHash("sha256").update(readFileSync(path)).digest("hex").slice(0, 10);
writeFileSync(
	"index.html",
	readFileSync("src/page.tmpl", "utf8")
		.replace(/\{\{(\w+)\}\}/g, (_all, key) => brand[key] ?? _all)
		.replace(/\b((?:assets|press)\/[\w./-]+\.\w+)"/g, (_all, path) => `${path}?v=${stamp(path)}"`),
);
console.log(`index.html: ${brand.name}`);
