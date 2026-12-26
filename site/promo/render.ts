// Takes the film's pictures (film.ts) and puts them together with its sound (score.py).
//
//   CHROMIUM_APP=<a whole Chromium> node site/promo/render.ts [from] [to] [--fps 60] [--scale 2] [--draft]
//     [--still 3,12.5] [--out <folder>] [--workers 10] [--keep]
//
// `--scale 2` makes a master 3840 wide, and from that one 1920 wide. `--draft`: one moment for each picture, not several.
// `--still`: only pictures, of these seconds. `--keep`: what the film is made of stays on the disk. Needs ffmpeg. Several
// browsers draw at once. The sound first: `python site/promo/score.py`.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { BEATS } from "./beats.ts";
import { cut, develop } from "./render/develop.ts";
import { openPage } from "./render/page.ts";
import { serve, unreel } from "./render/serve.ts";

const HERE = fileURLToPath(new URL(".", import.meta.url));
const { values, positionals } = parseArgs({
	allowPositionals: true,
	options: {
		fps: { type: "string", default: "60" },
		scale: { type: "string", default: "1" },
		draft: { type: "boolean", default: false },
		still: { type: "string" },
		out: { type: "string", default: join(HERE, "out") },
		workers: { type: "string", default: "10" },
		keep: { type: "boolean", default: false },
	},
});
const { draft, keep, still, out } = values;
const [fps, scale, workers] = [Number(values.fps), Number(values.scale), Number(values.workers)];
const [from = 0, to = BEATS.length] = positionals.map(Number);

execFileSync(
	join(HERE, "../../node_modules/.bin/esbuild"),
	[
		join(HERE, "film.ts"),
		"--bundle",
		"--format=esm",
		"--target=es2022",
		`--outfile=${join(HERE, "film.js")}`,
		"--log-level=warning",
	],
	{ stdio: "inherit" },
);
unreel();
mkdirSync(out, { recursive: true });
const { server, address } = await serve();
const open = () => openPage(`${address}/promo/film.html?still`, scale);
if (still === undefined) {
	const began = Date.now();
	const since = () => `${((Date.now() - began) / 1000).toFixed(0)} s`;
	// Never in the repository: a running Pi reads the plugin's folder again at every change in it.
	const work = mkdtempSync(join(tmpdir(), "promo-frames-"));
	const pages = await Promise.all(Array.from({ length: workers }, open));
	const list = await develop(pages, { from, to, fps, draft }, work, since);
	for (const page of pages) {
		page.close();
	}
	const music = join(out, "opening-day.wav");
	const whole = from === 0 && to === BEATS.length && existsSync(music);
	const name = whole ? "opening-day" : "part";
	const [large, hd] = [join(out, `${name}${scale > 1 ? "-4k" : "-as-drawn"}.mp4`), join(out, `${name}.mp4`)];
	cut(list, whole ? music : undefined, large, hd);
	if (keep) {
		console.log(work);
	} else {
		rmSync(work, { recursive: true, force: true });
	}
	console.log(`${hd} and ${large}, ${since()}`);
} else {
	const page = await open();
	for (const t of still.split(",").map(Number)) {
		await page.shoot(t, join(out, `still-${t.toFixed(2).padStart(5, "0")}.jpg`));
	}
	page.close();
}
server.close();
// Their folders take a moment to be cleared away.
setTimeout(() => process.exit(0), 900);
