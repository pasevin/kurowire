// Takes the film's pictures (film.ts) and puts them together with its sound (score.py).
//
//   CHROMIUM_APP=<a whole Chromium> node site/promo/render.mjs [from] [to] [--fps 60] [--scale 2] [--draft]
//     [--still 3,12.5] [--out <folder>] [--workers 10]
//
// `--scale 2` makes a master 3840 wide, and from that one 1920 wide. Each picture is several moments of half its time,
// as a shutter sees them: more of them, the faster the picture moves. `--draft`: one moment each. Needs ffmpeg. Several
// browsers draw at once. The sound first: `python site/promo/score.py`.
import { execFileSync, spawn } from "node:child_process";
import {
	createReadStream,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	statSync,
	writeFileSync,
} from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = fileURLToPath(new URL(".", import.meta.url));
const SITE = join(HERE, "..");
const args = process.argv.slice(2);
const option = (name, otherwise) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : otherwise);
const sheet = JSON.parse(readFileSync(join(HERE, "beats.json"), "utf8"));
const LENGTH = sheet.length;
const numbers = args
	.filter((each, n) => /^[\d.]+$/.test(each) && (!args[n - 1]?.startsWith("--") || args[n - 1] === "--draft"))
	.map(Number);
const [from = 0, to = LENGTH] = numbers;
const fps = Number(option("fps", 60));
const draft = args.includes("--draft");
const scale = Number(option("scale", 1));
const stills = option("still", undefined)?.split(",").map(Number);
const out = option("out", join(HERE, "out"));
const workers = Number(option("workers", 10));

execFileSync(
	join(SITE, "../node_modules/.bin/esbuild"),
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
const TYPES = {
	".html": "text/html",
	".js": "text/javascript",
	".css": "text/css",
	".json": "application/json",
	".svg": "image/svg+xml",
	".woff2": "font/woff2",
	".jpg": "image/jpeg",
};
/** The app's own film (studio/), as pictures the page can show at any moment. */
const REEL = join(tmpdir(), "kurowire-reel");
{
	const source = join(SITE, "footage/launch-zoom.mp4");
	if (!existsSync(REEL) || statSync(REEL).mtimeMs < statSync(source).mtimeMs) {
		rmSync(REEL, { recursive: true, force: true });
		mkdirSync(REEL, { recursive: true });
		execFileSync("ffmpeg", ["-v", "error", "-i", source, "-vf", "fps=60", "-q:v", "2", join(REEL, "%04d.jpg")]);
	}
}
/** The app's fonts come with Pi: the film's cards wear them, nothing here hands them on. */
const FONTS = join(SITE, "../node_modules/@earendil-works/elanor-fonts/files");
const server = createServer((request, response) => {
	const { pathname } = new URL(request.url, "http://x");
	const [root, path] = pathname.startsWith("/pi-fonts/")
		? [FONTS, pathname.slice(10)]
		: pathname.startsWith("/reel/")
			? [REEL, pathname.slice(6)]
			: [SITE, pathname];
	const file = normalize(join(root, path));
	if (!file.startsWith(normalize(root)) || !existsSync(file)) return response.writeHead(404).end();
	response.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
	createReadStream(file).pipe(response);
}).listen(0);
const port = await new Promise((done) => server.on("listening", () => done(server.address().port)));

async function open() {
	const profile = mkdtempSync(join(tmpdir(), "promo-"));
	const chrome = spawn(process.env.CHROMIUM_APP, [
		"--headless=new",
		"--use-angle=metal",
		"--enable-gpu-rasterization",
		"--ignore-gpu-blocklist",
		// From afar the film has more layers than Chromium's budget holds: it drops them without a word.
		"--force-gpu-mem-available-mb=8192",
		"--hide-scrollbars",
		"--no-first-run",
		"--use-mock-keychain",
		`--user-data-dir=${profile}`,
		"--remote-debugging-port=0",
		"about:blank",
	]);
	const address = await new Promise((done, failed) => {
		let said = "";
		chrome.stderr.on("data", (data) => {
			said += data;
			const found = /ws:\/\/\S+/.exec(said);
			if (found) done(found[0]);
		});
		setTimeout(() => failed(new Error("no Chromium")), 20_000).unref();
	});
	const { host } = new URL(address);
	const page = (await (await fetch(`http://${host}/json`)).json()).find((each) => each.type === "page");
	const socket = new WebSocket(page.webSocketDebuggerUrl);
	await new Promise((done) => socket.addEventListener("open", done));
	let n = 0;
	const waiting = new Map();
	socket.addEventListener("message", ({ data }) => {
		const message = JSON.parse(data);
		if (message.method === "Runtime.exceptionThrown")
			console.error(message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text);
		waiting.get(message.id)?.(message.result ?? message.error);
		waiting.delete(message.id);
	});
	const call = (method, params = {}) =>
		new Promise((done) => {
			waiting.set(++n, done);
			socket.send(JSON.stringify({ id: n, method, params }));
		});
	await call("Runtime.enable");
	await call("Emulation.setDeviceMetricsOverride", {
		width: 1920,
		height: 1080,
		deviceScaleFactor: scale,
		mobile: false,
	});
	await call("Page.navigate", { url: `http://127.0.0.1:${port}/promo/film.html?still` });
	const js = async (expression) => {
		const answer = await call("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
		if (answer.exceptionDetails) console.error(answer.exceptionDetails.exception?.description);
		return answer.result?.value;
	};
	for (let tries = 0; tries < 200 && (await js("window.ready === true")) !== true; tries++)
		await new Promise((done) => setTimeout(done, 50));
	return {
		js,
		async shoot(t, file) {
			await js(
				`seek(${t}).then(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))`,
			);
			const { data } = await call("Page.captureScreenshot", { format: "jpeg", quality: 96, optimizeForSpeed: true });
			writeFileSync(file, Buffer.from(data, "base64"));
		},
		close() {
			chrome.kill();
			setTimeout(() => rmSync(profile, { recursive: true, force: true }), 500);
		},
	};
}

mkdirSync(out, { recursive: true });
const began = Date.now();
const since = () => `${((Date.now() - began) / 1_000).toFixed(0)} s`;
const ffmpeg = (...argv) => execFileSync("ffmpeg", ["-v", "error", "-y", ...argv], { stdio: "inherit" });
if (stills !== undefined) {
	const page = await open();
	for (const t of stills) await page.shoot(t, join(out, `still-${t.toFixed(2).padStart(5, "0")}.jpg`));
	page.close();
} else {
	// Never in the repository: a running Pi reads the plugin's folder again at every change in it.
	const work = mkdtempSync(join(tmpdir(), "promo-frames-"));
	const pages = await Promise.all(Array.from({ length: workers }, () => open()));
	const [first, last] = [Math.round(from * fps), Math.round(to * fps)];
	/** A picture is open for half its time; no two moments of it are more than three pixels apart. */
	const momentsOf = (pace) => (draft ? 1 : ([4, 8, 16, 24].find((n) => (pace * 0.5) / fps / n <= 3) ?? 32));
	const paces = await pages[0].js(`Array.from({ length: ${last - first} }, (_, n) => pace((${first} + n) / ${fps}))`);
	/** Pictures in a row with as many moments each. */
	const runs_ = [];
	for (const [n, pace] of paces.entries()) {
		const moments = momentsOf(pace);
		const run = runs_.at(-1);
		// A run is no longer than four seconds: its moments are gone from the disk before the next one's are made.
		if (run?.moments === moments && run.count < 4 * fps) run.count++;
		else runs_.push({ from: first + n, count: 1, moments });
	}
	const all = runs_.reduce((sum, { count, moments }) => sum + count * moments, 0);
	console.log(`${last - first} pictures of ${all} moments in ${runs_.length} runs`);
	let done = 0;
	const parts = [];
	for (const [part, { from: start, count, moments }] of runs_.entries()) {
		const folder = join(work, `${part}`);
		mkdirSync(folder);
		let next = 0;
		await Promise.all(
			pages.map(async (page) => {
				for (let n = next++; n < count * moments; n = next++) {
					const t = (start + Math.floor(n / moments) + ((n % moments) / moments) * 0.5) / fps;
					await page.shoot(t, join(folder, `${String(n).padStart(6, "0")}.jpg`));
				}
			}),
		);
		done += count * moments;
		// Its moments become one, in ten bits: what is dark stays smooth.
		const film = join(work, `${String(part).padStart(4, "0")}.mkv`);
		ffmpeg(
			...["-framerate", String(fps * moments), "-i", join(folder, "%06d.jpg"), "-vf"],
			`format=gbrp10le${moments > 1 ? `,tmix=frames=${moments}:weights='${Array(moments).fill(1).join(" ")}',select='eq(mod(n+1\\,${moments})\\,0)'` : ""},setpts=N/${fps}/TB`,
			// Without a loss: x264 breaks the edges of large letters in this format.
			...["-r", String(fps), "-c:v", "ffv1", "-level", "3", "-slices", "24", "-threads", "16", film],
		);
		parts.push(`file '${film}'`);
		rmSync(folder, { recursive: true, force: true });
		if (part % 10 === 0 || part === runs_.length - 1) console.log(`${done} of ${all}, ${since()}`);
	}
	for (const page of pages) page.close();
	writeFileSync(join(work, "list.txt"), parts.join("\n"));
	const music = join(out, "opening-day.wav");
	const whole = from === 0 && to === LENGTH && existsSync(music);
	const name = whole ? "opening-day" : "part";
	// On the chats' paper no light spreads: their words would drown in it.
	const dark = `not(between(t,${(sheet.chat - from).toFixed(3)},${(sheet.snap - from + 0.12).toFixed(3)}))`;
	// The page's pictures are full range; a film says which colours it means, or each player guesses.
	const film =
		"scale=out_range=tv:out_color_matrix=bt709,format=yuv420p,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709";
	// Light that spreads as in a lens, and a grain that keeps dark areas from banding.
	const look = [
		"[0:v]format=gbrp10le,split=3[a][b][c]",
		`[b]colorlevels=rimin=0.34:gimin=0.34:bimin=0.34,scale=iw/2:-1,gblur=sigma=${4.5 * scale},scale=iw*2:-1[near]`,
		`[c]colorlevels=rimin=0.42:gimin=0.42:bimin=0.42,scale=iw/4:-1,gblur=sigma=${13 * scale},scale=iw*4:-1[far]`,
		`[a][near]blend=all_mode=screen:all_opacity=0.34:enable='${dark}'[d]`,
		`[d][far]blend=all_mode=screen:all_opacity=0.3:enable='${dark}',split[large][small]`,
		`[large]noise=alls=5:allf=t,${film}[full]`,
		`[small]scale=1920:-1:flags=lanczos,noise=alls=3:allf=t,${film}[hd]`,
	];
	const picture = ["-c:v", "libx264", "-preset", "slow", "-aq-mode", "3", "-movflags", "+faststart"];
	const colour = ["-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709"];
	const sound = whole ? ["-c:a", process.platform === "darwin" ? "aac_at" : "aac", "-b:a", "320k", "-shortest"] : [];
	const large = join(out, `${name}${scale > 1 ? "-4k" : "-as-drawn"}.mp4`);
	const hd = join(out, `${name}.mp4`);
	ffmpeg(
		...["-f", "concat", "-safe", "0", "-i", join(work, "list.txt"), ...(whole ? ["-i", music] : [])],
		...["-filter_complex", look.join(";")],
		...["-map", "[full]", ...(whole ? ["-map", "1:a"] : []), ...picture, "-crf", "19", ...colour, ...sound, large],
		...["-map", "[hd]", ...(whole ? ["-map", "1:a"] : []), ...picture, "-crf", "15", ...colour, ...sound, hd],
	);
	if (args.includes("--keep")) console.log(work);
	else rmSync(work, { recursive: true, force: true });
	console.log(`${hd} and ${large}, ${since()}`);
}
server.close();
setTimeout(() => process.exit(0), 900);
