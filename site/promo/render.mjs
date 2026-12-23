// Takes the film's pictures (film.ts) and puts them together with its music (score.py).
//
//   CHROMIUM_APP=<a whole Chromium> node site/promo/render.mjs [from] [to] [--fps 60] [--scale 1] [--still 3,12.5]
//
// First the music: `python3 site/promo/score.py site/promo/out/score.wav`. Needs ffmpeg. Several browsers draw at once, each a stretch of the film.
import { execFileSync, spawn } from "node:child_process";
import { createReadStream, existsSync, mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = fileURLToPath(new URL(".", import.meta.url));
const SITE = join(HERE, "..");
const args = process.argv.slice(2);
const option = (name, otherwise) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : otherwise);
const numbers = args.filter((each, n) => /^[\d.]+$/.test(each) && !args[n - 1]?.startsWith("--")).map(Number);
const [from = 0, to = 68] = numbers;
const fps = Number(option("fps", 60));
const scale = Number(option("scale", 1));
const stills = option("still", undefined)?.split(",").map(Number);
const out = option("out", join(HERE, "out"));
const workers = Number(option("workers", 5));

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
// The app's own films (studio/), as pictures the page can show at any moment.
for (const film of ["build", "guardrails", "sectors", "scale"]) {
	const pictures = join(HERE, "out/reel", film);
	const source = join(SITE, "footage", `${film}.mp4`);
	if (existsSync(pictures) && statSync(pictures).mtimeMs > statSync(source).mtimeMs) continue;
	rmSync(pictures, { recursive: true, force: true });
	mkdirSync(pictures, { recursive: true });
	execFileSync("ffmpeg", ["-v", "error", "-i", source, "-vf", "fps=30", "-q:v", "2", join(pictures, "%04d.jpg")]);
}
const server = createServer((request, response) => {
	const path = normalize(join(SITE, new URL(request.url, "http://x").pathname));
	if (!path.startsWith(normalize(SITE)) || !existsSync(path)) return response.writeHead(404).end();
	response.writeHead(200, { "content-type": TYPES[extname(path)] ?? "application/octet-stream" });
	createReadStream(path).pipe(response);
}).listen(0);
const port = await new Promise((done) => server.on("listening", () => done(server.address().port)));

async function open() {
	const profile = mkdtempSync(join(tmpdir(), "promo-"));
	const chrome = spawn(process.env.CHROMIUM_APP, [
		"--headless=new",
		"--use-angle=metal",
		"--enable-gpu-rasterization",
		"--ignore-gpu-blocklist",
		// Seen from afar the film has more layers than Chromium's budget holds: it drops them without a word.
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
			console.error(message.params.exceptionDetails.exception?.description);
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
	const js = async (expression) =>
		(await call("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result?.value;
	for (let tries = 0; tries < 200 && (await js("window.ready === true")) !== true; tries++)
		await new Promise((done) => setTimeout(done, 50));
	return {
		async shoot(t, file) {
			await js(
				`seek(${t}).then(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))`,
			);
			const { data } = await call("Page.captureScreenshot", { format: "jpeg", quality: 97, optimizeForSpeed: true });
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
if (stills !== undefined) {
	const page = await open();
	for (const t of stills) await page.shoot(t, join(out, `still-${String(t).padStart(5, "0")}.jpg`));
	page.close();
} else {
	// Never in the repository: a running Pi reads the plugin's folder again at every change in it.
	const frames = option("frames", mkdtempSync(join(tmpdir(), "promo-frames-")));
	rmSync(frames, { recursive: true, force: true });
	mkdirSync(frames, { recursive: true });
	const first = Math.round(from * fps);
	const count = Math.round(to * fps) - first;
	let next = 0;
	await Promise.all(
		Array.from({ length: workers }, async () => {
			const page = await open();
			for (let n = next++; n < count; n = next++) {
				await page.shoot((first + n) / fps, join(frames, `${String(n).padStart(5, "0")}.jpg`));
				if (n % 300 === 0) console.log(`${n} of ${count}, ${((Date.now() - began) / 1_000).toFixed(0)} s`);
			}
			page.close();
		}),
	);
	console.log(`${count} pictures in ${((Date.now() - began) / 1_000).toFixed(0)} s`);
	const music = join(out, "score.wav");
	const whole = from === 0 && existsSync(music);
	const sound = whole
		? // A ceiling on the true peaks, and Apple's own encoder: ffmpeg's overshoots them.
			["-i", music, "-af", "aresample=192000,alimiter=limit=0.84:level=false:attack=2:release=60,aresample=48000"]
		: [];
	const film = join(out, whole ? "promo.mp4" : "part.mp4");
	execFileSync("ffmpeg", [
		...["-v", "error", "-y", "-framerate", String(fps), "-i", join(frames, "%05d.jpg"), ...sound],
		...["-c:v", "libx264", "-preset", "slow", "-crf", "17", "-pix_fmt", "yuv420p", "-movflags", "+faststart"],
		...(whole ? ["-c:a", process.platform === "darwin" ? "aac_at" : "aac", "-b:a", "256k", "-shortest"] : []),
		film,
	]);
	if (!args.includes("--frames")) rmSync(frames, { recursive: true, force: true });
	console.log(film);
}
server.close();
setTimeout(() => process.exit(0), 900);
