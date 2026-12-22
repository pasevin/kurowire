// The whole page in one file, to send or open anywhere: pictures, films, letters and script inside it.
import { readFileSync, writeFileSync } from "node:fs";

const TYPES = { webp: "image/webp", mp4: "video/mp4", woff2: "font/woff2", svg: "image/svg+xml" };
const data = (path) => `data:${TYPES[path.split(".").at(-1)]};base64,${readFileSync(path).toString("base64")}`;
const css = readFileSync("style.css", "utf8").replace(/url\("([^"]+)"\)/g, (_all, path) => `url("${data(path)}")`);
const page = readFileSync("index.html", "utf8")
	.replace(/<link rel="preload"[^>]*>\n/, "")
	.replace(/<meta property="og:image"[^>]*>\n/, "")
	.replace('<link rel="stylesheet" href="style.css">', () => `<style>${css}</style>`)
	.replace(
		'<script type="module" src="app.js"></script>',
		() => `<script type="module">${readFileSync("app.js", "utf8").replaceAll("</script", "<\\/script")}</script>`,
	)
	.replace(/(src|poster|href)="((?:assets|press)\/[^"]+)"/g, (_all, name, path) => `${name}="${data(path)}"`);
writeFileSync("kurowire.html", page);
console.log(`kurowire.html: ${(page.length / 1e6).toFixed(1)} MB`);
