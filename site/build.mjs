// Writes index.html from src/page.tmpl: the product's name and address stand in brand.json alone.
import { readFileSync, writeFileSync } from "node:fs";

const brand = JSON.parse(readFileSync("brand.json", "utf8"));
writeFileSync(
	"index.html",
	readFileSync("src/page.tmpl", "utf8").replace(/\{\{(\w+)\}\}/g, (_all, key) => brand[key] ?? _all),
);
console.log(`index.html: ${brand.name}`);
