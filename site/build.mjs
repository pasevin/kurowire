// Writes what the site serves from src/: index.html, the same page as Markdown (index.md), llms.txt, 404.html, robots.txt
// and sitemap.xml. The product's name and address stand in brand.json alone, its version in the plugin's package.json, and what
// the film is called and how long it takes in film.json.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { character } from "./src/character.ts";

const read = (path) => readFileSync(path, "utf8");
const brand = JSON.parse(read("brand.json"));
const { version } = JSON.parse(read("../package.json"));
const reel = JSON.parse(read("film.json"));
const [minutes, seconds] = [Math.floor(reel.seconds / 60), reel.seconds % 60];
const today = new Date().toISOString().slice(0, 10);
const named = (text, more = {}) =>
	text.replace(
		/\{\{(\w+)\}\}/g,
		(all, key) =>
			({
				...brand,
				version,
				film: reel.words,
				note: reel.note ? `${reel.note} ` : "",
				seconds: reel.seconds,
				length: `${minutes}:${String(seconds).padStart(2, "0")}`,
				kuro: character(),
				thinks: character("kuro neon").replace("data-kuro", 'data-kuro="thinks"'),
				...more,
			})[key] ?? all,
	);
const page = named(read("src/page.tmpl"));

const text = (html) =>
	html
		.replace(/<wbr>/g, "")
		.replace(/<[^>]+>/g, "")
		.replace(/\s+/g, " ")
		.trim();
const about = /<meta name="description" content="([^"]+)"/.exec(page)[1];
const film = {
	"@type": "VideoObject",
	name: reel.title,
	description: reel.words,
	thumbnailUrl: `${brand.url}assets/promo.webp`,
	contentUrl: `${brand.url}assets/promo.mp4`,
	uploadDate: `${today}T00:00:00Z`,
	duration: `PT${minutes}M${seconds}S`,
};
const author = { "@type": "Person", name: "Aleksandr Pasevin", url: "https://github.com/pasevin" };
const source = "https://github.com/pasevin/kurowire";
/** What the page is about, for those who read pages by the million. */
const data = {
	"@context": "https://schema.org",
	"@graph": [
		{ "@type": "WebSite", name: brand.name, url: brand.url, inLanguage: "en" },
		{
			"@type": "SoftwareApplication",
			name: brand.name,
			description: about,
			url: brand.url,
			image: `${brand.url}press/social-card.png`,
			applicationCategory: "DeveloperApplication",
			operatingSystem: "macOS, Linux",
			softwareVersion: version,
			softwareRequirements: "Pi Roam 1.10 or newer",
			installUrl: `${brand.url}#start`,
			license: "https://opensource.org/license/mit",
			isAccessibleForFree: true,
			offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
			author,
			sameAs: [source],
		},
		{
			"@type": "SoftwareSourceCode",
			name: brand.name,
			codeRepository: source,
			programmingLanguage: "TypeScript",
			license: "https://opensource.org/license/mit",
			author,
		},
		film,
		{
			"@type": "FAQPage",
			mainEntity: [...page.matchAll(/<details><summary>([^<]+)<\/summary><p>(.+?)<\/p><\/details>/g)].map(
				([, question, answer]) => ({
					"@type": "Question",
					name: question,
					acceptedAnswer: { "@type": "Answer", text: text(answer) },
				}),
			),
		},
	],
};

// Browsers keep films and pictures for a day: each has its content in its address, so a new one is never the old one.
const stamp = (path) => createHash("sha256").update(readFileSync(path)).digest("hex").slice(0, 10);
writeFileSync(
	"index.html",
	named(page, { data: JSON.stringify(data).replace(/</g, "\\u003c") }).replace(
		/(?<!\{\{url\}\}|https?:\/\/[\w.-]+\/)\b((?:assets|press)\/[\w./-]+\.\w+)"/g,
		(_all, path) => `${path}?v=${stamp(path)}"`,
	),
);

/** The page's words as Markdown. It knows the few tags the page has. */
const markdown = (html) =>
	html
		.replace(/<(svg|nav|dialog|script|button|video)\b[\s\S]*?<\/\1>/g, "")
		.replace(
			/<img [^>]*alt="([^"]+)"[^>]*loading="lazy" decoding="async">/g,
			(_all, words) => `<p>(Film) ${words}${/[.?!]$/.test(words) ? "" : "."}</p>`,
		)
		.replace(
			/<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g,
			(_all, to, words) => `[${text(words)}](${new URL(to, brand.url)})`,
		)
		.replace(/<wbr>/g, "")
		.replace(/<code>([^<]+)<\/code>/g, "`$1`")
		.replace(/<b>([^<]+)<\/b>/g, "**$1**")
		.replace(/<summary>([^<]+)<\/summary>/g, "\n\n### $1\n\n")
		.replace(
			/<h([1-4])[^>]*>([\s\S]*?)<\/h\1>/g,
			(_all, deep, words) => `\n\n${"#".repeat(Number(deep))} ${text(words)}\n\n`,
		)
		.replace(/<ol>([\s\S]*?)<\/ol>/g, (_all, items) => {
			let n = 0;
			return `\n\n${items.replace(/<li>([\s\S]*?)<\/li>/g, (_li, words) => `${++n}. ${text(words)}\n`)}\n`;
		})
		.replace(/<table>([\s\S]*?)<\/table>/g, (_all, rows) => {
			const lines = [...rows.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map(([, cells]) =>
				[...cells.matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g)].map(([, words]) => text(words)),
			);
			lines.splice(
				1,
				0,
				lines[0].map(() => "---"),
			);
			return `\n\n${lines.map((line) => `| ${line.join(" | ")} |`).join("\n")}\n\n`;
		})
		.replace(/<li>([\s\S]*?)<\/li>/g, (_all, words) => `- ${text(words)}\n`)
		.replace(
			/<div><dt>([^<]+)<\/dt><dd>([\s\S]*?)<\/dd><\/div>/g,
			(_all, term, words) => `- **${term}**: ${text(words)}\n`,
		)
		.replace(/<p[^>]*>([\s\S]*?)<\/p>/g, (_all, words) => `\n\n${text(words)}\n\n`)
		.replace(/<[^>]+>/g, "")
		.replace(/[ \t]+$/gm, "")
		.replace(/\n{3,}/g, "\n\n")
		.trim();
writeFileSync(
	"index.md",
	`> ${brand.name}, a plugin for Pi Roam. This is ${brand.url} as Markdown. For facts and install commands, see ${brand.url}llms.txt.\n\n${markdown(
		/<body>([\s\S]*)<\/body>/
			.exec(page)[1]
			.replace(/<a class="skip"[\s\S]*?<\/a>/, "")
			.replace(/<p class="tag">[\s\S]*?<\/p>/, ""),
	)
		// The full list is read as a list here, a level below its question.
		.replace(
			/(### The full feature list)([\s\S]*?)(?=\n## )/,
			(_all, head, rest) => head + rest.replace(/\n### /g, "\n#### "),
		)}\n`,
);
writeFileSync("llms.txt", named(read("src/llms.txt")));
writeFileSync("404.html", named(read("src/404.tmpl"), { kuro: character().replace("data-kuro", 'data-mood="awake"') }));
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
console.log(`index.html, index.md, llms.txt, robots.txt, sitemap.xml: ${brand.name} ${version}`);
