// Takes the film's pictures (film.ts) and puts them together with its sound (score.py).
//
//   CHROMIUM_APP=<a whole Chromium> node site/promo/render.mjs [--story opening-day] [from] [to] [--fps 60] [--blur 4]
//     [--scale 1] [--still 3,12.5]
//
// `--blur n`: each picture is n moments of half its time, as a shutter sees them. Needs ffmpeg. Several browsers draw at
// once, each a stretch of the film. The sound first: `python site/promo/score.py --story opening-day`.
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
/** Which film: stories.ts has them. */
const story = option("story", "opening-day");
const sheet = JSON.parse(readFileSync(join(HERE, "beats.json"), "utf8"));
const LENGTH = sheet[story].length ?? sheet.length;
const numbers = args.filter((each, n) => /^[\d.]+$/.test(each) && !args[n - 1]?.startsWith("--")).map(Number);
const [from = 0, to = LENGTH] = numbers;
const fps = Number(option("fps", 60));
const blur = Number(option("blur", 4));
const scale = Number(option("scale", 1));
const stills = option("still", undefined)?.split(",").map(Number);
const out = option("out", join(HERE, "out"));
const workers = Number(option("workers", 6));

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
for (const film of [
	"promo-steer",
	"promo-wire",
	"promo-limits",
	"promo-again",
	"launch-steer",
	"launch-wire",
	"launch-zoom",
	"launch-again",
]) {
	const pictures = join(HERE, "out/reel", film);
	const source = join(SITE, "footage", `${film}.mp4`);
	if (!existsSync(source)) continue;
	if (existsSync(pictures) && statSync(pictures).mtimeMs > statSync(source).mtimeMs) continue;
	rmSync(pictures, { recursive: true, force: true });
	mkdirSync(pictures, { recursive: true });
	execFileSync("ffmpeg", ["-v", "error", "-i", source, "-vf", "fps=60", "-q:v", "2", join(pictures, "%04d.jpg")]);
}
/** The app's fonts come with Pi: the film's cards wear them, nothing here hands them on. */
const FONTS = join(SITE, "../node_modules/@earendil-works/elanor-fonts/files");
const server = createServer((request, response) => {
	const { pathname } = new URL(request.url, "http://x");
	const [root, path] = pathname.startsWith("/pi-fonts/") ? [FONTS, pathname.slice(10)] : [SITE, pathname];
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
	await call("Page.navigate", { url: `http://127.0.0.1:${port}/promo/film.html?still&story=${story}` });
	const js = async (expression) => {
		const answer = await call("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
		if (answer.exceptionDetails) console.error(answer.exceptionDetails.exception?.description);
		return answer.result?.value;
	};
	for (let tries = 0; tries < 200 && (await js("window.ready === true")) !== true; tries++)
		await new Promise((done) => setTimeout(done, 50));
	return {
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
if (stills !== undefined) {
	const page = await open();
	for (const t of stills) await page.shoot(t, join(out, `still-${t.toFixed(2).padStart(5, "0")}.jpg`));
	page.close();
} else {
	// Never in the repository: a running Pi reads the plugin's folder again at every change in it.
	const frames = option("frames", mkdtempSync(join(tmpdir(), "promo-frames-")));
	rmSync(frames, { recursive: true, force: true });
	mkdirSync(frames, { recursive: true });
	const first = Math.round(from * fps);
	const count = (Math.round(to * fps) - first) * blur;
	let next = 0;
	await Promise.all(
		Array.from({ length: workers }, async () => {
			const page = await open();
			for (let n = next++; n < count; n = next++) {
				// Half of each picture's time the shutter is open.
				const t = (first + Math.floor(n / blur) + ((n % blur) / blur) * 0.5) / fps;
				await page.shoot(t, join(frames, `${String(n).padStart(6, "0")}.jpg`));
				if (n % 1_000 === 0) console.log(`${n} of ${count}, ${((Date.now() - began) / 1_000).toFixed(0)} s`);
			}
			page.close();
		}),
	);
	console.log(`${count} pictures in ${((Date.now() - began) / 1_000).toFixed(0)} s`);
	const music = join(out, `${story}.wav`);
	const whole = from === 0 && existsSync(music);
	const sound = whole ? ["-i", music] : [];
	const film = join(out, whole ? `${story}.mp4` : "part.mp4");
	// On the chat's paper no light spreads: its words would drown in it.
	const paper = sheet[story].lead ?? sheet.lead;
	const [on, off] = [paper + sheet.aside.at - from, paper + sheet.aside.at + sheet.aside.snap - from];
	const dark = `not(between(t,${on.toFixed(3)},${(off + 0.12).toFixed(3)}))`;
	// The moments of one picture together, light that spreads as in a lens, and a grain that keeps dark areas from banding.
	const look = [
		blur > 1
			? `tmix=frames=${blur}:weights='${Array(blur).fill(1).join(" ")}',select='eq(mod(n+1\\,${blur})\\,0)',setpts=N/${fps}/TB`
			: "null",
		"format=gbrp,split=3[a][b][c]",
		`[b]colorlevels=rimin=0.34:gimin=0.34:bimin=0.34,gblur=sigma=${9 * scale}[near]`,
		`[c]colorlevels=rimin=0.42:gimin=0.42:bimin=0.42,scale=iw/4:-1,gblur=sigma=${13 * scale},scale=iw*4:-1[far]`,
		`[a][near]blend=all_mode=screen:all_opacity=0.34:enable='${dark}'[d];[d][far]blend=all_mode=screen:all_opacity=0.3:enable='${dark}',noise=alls=3:allf=t,format=yuv420p`,
	];
	execFileSync(
		"ffmpeg",
		[
			...["-v", "error", "-y", "-framerate", String(fps * blur), "-i", join(frames, "%06d.jpg"), ...sound],
			...[
				"-filter_complex",
				`[0:v]${look[0]},${look.slice(1).join(";")}[v]`,
				"-map",
				"[v]",
				...(whole ? ["-map", "1:a"] : []),
			],
			...["-r", String(fps), "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-movflags", "+faststart"],
			...["-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709"],
			...(whole ? ["-c:a", process.platform === "darwin" ? "aac_at" : "aac", "-b:a", "320k", "-shortest"] : []),
			film,
		],
		{ stdio: "inherit" },
	);
	if (!args.includes("--frames")) rmSync(frames, { recursive: true, force: true });
	console.log(film);
}
server.close();
setTimeout(() => process.exit(0), 900);
