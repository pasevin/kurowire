// Writes what the site serves from src/: index.html, the same page as Markdown (index.md), its style, llms.txt, 404.html,
// robots.txt and sitemap.xml. The product's name and address stand in brand.json alone, its version in the plugin's
// package.json, and what the film is called and how long it takes in film.json.
//
//   cd site && node build.ts
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { sure } from "../sure.ts";
import { type Brand, type Film, factsOf } from "./build/facts.ts";
import { markdown } from "./build/markdown.ts";
import { character } from "./src/character.ts";

const read = (path: string) => readFileSync(path, "utf8");
const brand: Brand = JSON.parse(read("brand.json"));
const { version }: { readonly version: string } = JSON.parse(read("../package.json"));
const reel: { readonly title: string; readonly words: string; readonly note?: string; readonly seconds: number } =
	JSON.parse(read("film.json"));
const [minutes, seconds] = [Math.floor(reel.seconds / 60), reel.seconds % 60];
const today = new Date().toISOString().slice(0, 10);

/** What stands in the templates as {{name}}, {{url}} and so on. */
const WORDS: Readonly<Record<string, string>> = {
	...brand,
	version,
	film: reel.words,
	note: reel.note ? `${reel.note} ` : "",
	seconds: String(reel.seconds),
	length: `${minutes}:${String(seconds).padStart(2, "0")}`,
	kuro: character(),
	thinks: character("kuro neon").replace("data-kuro", 'data-kuro="thinks"'),
};
/** `template` with its words in it, `more` of them for this one. What is none of them stays as it is. */
function filled(template: string, more: Readonly<Record<string, string>> = {}): string {
	const words = { ...WORDS, ...more };
	return template.replaceAll(/\{\{(?<word>\w+)\}\}/gu, (all, word: string) => words[word] ?? all);
}

const page = filled(read("src/page.tmpl"));
const film: Film = {
	name: reel.title,
	description: reel.words,
	thumbnailUrl: `${brand.url}assets/promo.webp`,
	contentUrl: `${brand.url}assets/promo.mp4`,
	uploadDate: `${today}T00:00:00Z`,
	duration: `PT${minutes}M${seconds}S`,
};
const facts = JSON.stringify(factsOf(page, brand, version, film)).replaceAll("<", "\\u003c");

// Browsers keep films and pictures for a day: each has its content in its address, so a new one is never the old one.
const stamp = (path: string) => createHash("sha256").update(readFileSync(path)).digest("hex").slice(0, 10);
writeFileSync(
	"index.html",
	filled(page, { data: facts }).replaceAll(
		/(?<!https?:\/\/[\w.-]+\/)\b(?<path>(?:assets|press)\/[\w./-]+\.\w+)"/gu,
		(_all, path: string) => `${path}?v=${stamp(path)}"`,
	),
);

/** The parts of its style. Of two rules that count the same the later one holds, so their order matters. */
const STYLE = [
	"page",
	"film",
	"cinema",
	"wire",
	"kuro",
	"hero",
	"sections",
	"why",
	"turns",
	"questions",
	"start",
	"lost",
	"still",
];
writeFileSync("style.css", STYLE.map((part) => read(`src/style/${part}.css`)).join("\n"));

const body = sure(/<body>(?<body>[\s\S]*)<\/body>/u.exec(page)?.groups?.body)
	.replace(/<a class="skip"[\s\S]*?<\/a>/u, "")
	.replace(/<p class="tag">[\s\S]*?<\/p>/u, "");
const plain = markdown(body, brand.url)
	// The full list is read as a list here, a level below its question.
	.replace(/(?<=### The full feature list)[\s\S]*?(?=\n## )/u, (list) => list.replaceAll("\n### ", "\n#### "));
writeFileSync(
	"index.md",
	`> ${brand.name}, a plugin for Pi Roam. This is ${brand.url} as Markdown. For facts and install commands, see ${brand.url}llms.txt.\n\n${plain}\n`,
);
writeFileSync("llms.txt", filled(read("src/llms.txt")));
writeFileSync(
	"404.html",
	filled(read("src/404.tmpl"), { kuro: character().replace("data-kuro", 'data-mood="awake"') }),
);
writeFileSync(
	"robots.txt",
	`# For AI agents: ${brand.url}llms.txt\nUser-agent: *\nAllow: /\n\nSitemap: ${brand.url}sitemap.xml\n`,
);
writeFileSync(
	"sitemap.xml",
	`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">
	<url>
		<loc>${brand.url}</loc>
		<lastmod>${today}</lastmod>
		<video:video>
			<video:thumbnail_loc>${film.thumbnailUrl}</video:thumbnail_loc>
			<video:title>${film.name}</video:title>
			<video:description>${film.description}</video:description>
			<video:content_loc>${film.contentUrl}</video:content_loc>
			<video:duration>${reel.seconds}</video:duration>
			<video:publication_date>${today}</video:publication_date>
		</video:video>
	</url>
</urlset>
`,
);
console.log(`index.html, index.md, style.css, llms.txt, 404.html, robots.txt, sitemap.xml: ${brand.name} ${version}`);
