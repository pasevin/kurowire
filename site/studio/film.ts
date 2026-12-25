// The studio's camera: the page recorded as it paints (DevTools' screencast), a cursor people can follow, and clips
// made with ffmpeg. Frames keep the time they were painted at, so a clip runs as fast as the app did.
import { execFile } from "node:child_process";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { OpenedPage } from "@earendil-works/pi-roam/v1/testing";

type Session = {
	call(method: string, params: object): Promise<unknown>;
	onEvent(listener: (message: { readonly method?: string; readonly params?: unknown }) => void): void;
	close(): void;
};
type Point = { readonly x: number; readonly y: number };

/** What is seen of the page: Pi's own bar above and its list beside are left out. */
export type Frame = { readonly width: number; readonly height: number; readonly top: number; readonly left: number };

/** How wide a film is, and how many pictures a second it has. */
const WIDE = Number(process.env.STUDIO_WIDTH ?? 1920);
const RATE = Number(process.env.STUDIO_FPS ?? 30);

export const later = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

const run = (...argv: string[]) =>
	new Promise<void>((done, failed) =>
		execFile(argv[0]!, argv.slice(1), { maxBuffer: 1 << 26 }, (error, _out, err) =>
			error === null ? done() : failed(new Error(`${argv[0]}: ${err.slice(-1_500)}`)),
		),
	);

/** A JPEG's width, from its frame header. */
function widthOf(jpeg: Buffer): number {
	for (let at = 2; at < jpeg.length; at += 2 + jpeg.readUInt16BE(at + 2)) {
		const marker = jpeg[at + 1]!;
		if (marker >= 0xc0 && marker <= 0xc2) return jpeg.readUInt16BE(at + 7);
	}
	return 0;
}

const CURSOR = `(() => {
	if (document.getElementById("studio-cursor") !== null) return;
	const cursor = document.createElement("div");
	cursor.id = "studio-cursor";
	cursor.innerHTML = '<svg width="26" height="30" viewBox="0 0 26 30"><path d="M3 2l17 15.5-8 .7 4.6 8.9-3.7 1.9-4.5-9L3 25z" fill="#fff" stroke="#05070b" stroke-width="1.6" stroke-linejoin="round"/></svg>';
	cursor.style.cssText = "position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;will-change:transform;opacity:0;transition:opacity 200ms;filter:drop-shadow(0 2px 5px rgb(0 0 0 / 50%))";
	document.body.append(cursor);
	addEventListener("pointermove", (event) => {
		cursor.style.opacity = "1";
		cursor.style.transform = "translate(" + (event.clientX - 3) + "px," + (event.clientY - 2) + "px)";
	}, true);
	addEventListener("pointerdown", () => { cursor.firstChild.style.scale = "0.84"; cursor.firstChild.style.transition = "scale 90ms"; }, true);
	addEventListener("pointerup", () => { cursor.firstChild.style.scale = "1"; }, true);
})()`;

export class Film {
	at: Point = { x: 900, y: 640 };
	readonly #page: OpenedPage;
	readonly #session: Session;
	readonly #out: string;
	readonly #frame: Frame;
	readonly #scale: number;
	#skipped: { readonly from: number; readonly to: number }[] = [];

	constructor(page: OpenedPage, session: Session, out: string, frame: Frame, scale: number) {
		this.#page = page;
		this.#session = session;
		this.#out = out;
		this.#frame = frame;
		this.#scale = scale;
	}

	cursor = () => this.#page.browser.evaluate(CURSOR);
	hideCursor = () =>
		this.#page.browser.evaluate(`void (document.getElementById("studio-cursor").style.opacity = "0")`);

	/** Whatever moves by itself on the page moves at `rate` of its pace. */
	async slowly(rate: number): Promise<void> {
		await this.#page.browser.call("Animation.enable", {});
		await this.#page.browser.call("Animation.setPlaybackRate", { playbackRate: rate });
	}

	#mouse(type: string, at: Point, more: object = {}): Promise<unknown> {
		this.at = at;
		return this.#page.browser.call("Input.dispatchMouseEvent", { type, ...at, ...more });
	}

	/** Moves the cursor to `to` as a hand does: quick in the middle, slow at both ends. */
	async move(to: Point, ms = 650, more: object = {}): Promise<void> {
		const from = this.at;
		const began = performance.now();
		for (;;) {
			const part = Math.min(1, (performance.now() - began) / ms);
			const eased = part < 0.5 ? 4 * part ** 3 : 1 - (-2 * part + 2) ** 3 / 2;
			await this.#mouse(
				"mouseMoved",
				{ x: from.x + (to.x - from.x) * eased, y: from.y + (to.y - from.y) * eased },
				more,
			);
			if (part === 1) return;
			await later(8);
		}
	}

	/** Leaves out of the film the time `wait` takes, but its first moment: nothing is to be seen in it. */
	async skipping(wait: () => Promise<unknown>): Promise<void> {
		const from = Date.now() / 1_000 + 0.35;
		await wait();
		const to = Date.now() / 1_000 - 0.05;
		if (to > from) this.#skipped.push({ from, to });
	}

	async middle(selector: string): Promise<Point> {
		const { x, y, width, height } = await this.#page.browser.box(selector);
		return { x: x + width / 2, y: y + height / 2 };
	}

	async click(selector: string, ms = 650): Promise<void> {
		await this.move(await this.middle(selector), ms);
		await later(120);
		await this.#mouse("mousePressed", this.at, { button: "left", buttons: 1, clickCount: 1 });
		await later(70);
		await this.#mouse("mouseReleased", this.at, { button: "left", buttons: 0, clickCount: 1 });
	}

	/** Drags from `from` through each of `through`, letting go at the last. */
	async drag(from: Point, through: readonly Point[], ms = 900, held = 250): Promise<void> {
		await this.move(from);
		await later(180);
		await this.#mouse("mousePressed", from, { button: "left", buttons: 1, clickCount: 1 });
		for (const to of through) {
			await this.move(to, ms, { button: "left", buttons: 1 });
			await later(held);
		}
		await this.#mouse("mouseReleased", this.at, { button: "left", buttons: 0, clickCount: 1 });
	}

	/** Types `text` as a person does. */
	async type(text: string, ms = 26): Promise<void> {
		for (const letter of text) {
			await this.#page.browser.call("Input.insertText", { text: letter });
			await later(ms * (0.6 + Math.random() * 0.8));
		}
	}

	/** Zooms by the wheel at the cursor, `by` in all (above 1: closer). */
	async zoom(by: number, ms = 1_400): Promise<void> {
		const began = performance.now();
		let done = 0;
		const whole = -Math.log(by) / 0.01;
		for (;;) {
			const part = Math.min(1, (performance.now() - began) / ms);
			const eased = part < 0.5 ? 2 * part * part : 1 - (-2 * part + 2) ** 2 / 2;
			const step = whole * eased - done;
			done += step;
			await this.#mouse("mouseWheel", this.at, { deltaX: 0, deltaY: step, modifiers: 2 });
			if (part === 1) return;
			await later(12);
		}
	}

	/** Records while `act` runs, as `<name>.mp4` and its poster; `from`: seconds left out at the start. */
	async record(name: string, act: () => Promise<void>, { speed = 1 }: { speed?: number } = {}): Promise<void> {
		const { width, height, top, left } = this.#frame;
		// Never in the repository: a running Pi reads the plugin's folder again at every change in it.
		const folder = join(tmpdir(), `kurowire-frames-${name}`);
		await rm(folder, { recursive: true, force: true });
		await mkdir(folder, { recursive: true });
		const frames: { readonly file: string; readonly at: number }[] = [];
		const writes: Promise<void>[] = [];
		this.#session.onEvent((message) => {
			if (message.method !== "Page.screencastFrame") return;
			const { data, metadata, sessionId } = message.params as {
				data: string;
				metadata: { timestamp: number };
				sessionId: number;
			};
			void this.#session.call("Page.screencastFrameAck", { sessionId });
			const bytes = Buffer.from(data, "base64");
			// The first may be of before the page had its size.
			if (widthOf(bytes) !== (width + left) * this.#scale) return;
			const file = join(folder, `${String(frames.length).padStart(5, "0")}.jpg`);
			frames.push({ file, at: metadata.timestamp });
			writes.push(writeFile(file, bytes));
		});
		this.#skipped = [];
		await this.#session.call("Page.startScreencast", {
			format: "jpeg",
			quality: 94,
			everyNthFrame: RATE > 30 ? 1 : 2,
		});
		const began = Date.now() / 1_000;
		await act();
		const ended = Date.now() / 1_000;
		// The pictures come later than they were painted: the film isn't over until its last ones are here.
		for (let tries = 0, had = -1; tries < 60; tries++) {
			const last = frames.at(-1)?.at ?? 0;
			if (last >= ended || (frames.length === had && tries > 6)) break;
			had = frames.length;
			await later(250);
		}
		await this.#session.call("Page.stopScreencast", {});
		await Promise.all(writes);
		// The page paints only what changes: a frame lasts until the next one.
		const shown = frames.filter((frame) => frame.at >= began - 0.05 && frame.at <= ended);
		/** How much of the time between two moments is in the film. */
		const lasts = (from: number, to: number) =>
			this.#skipped.reduce(
				(left, skip) => left - Math.max(0, Math.min(to, skip.to) - Math.max(from, skip.from)),
				to - from,
			);
		const lines = shown.flatMap((frame, index) => [
			`file '${frame.file}'`,
			// Else ffmpeg takes each for a 25th of a second at least, and what moves stutters.
			"option framerate 1000",
			`duration ${Math.max(0.0001, lasts(frame.at, shown[index + 1]?.at ?? ended)).toFixed(4)}`,
		]);
		lines.push(`file '${shown.at(-1)!.file}'`, "option framerate 1000");
		await writeFile(join(folder, "list.txt"), lines.join("\n"));
		const s = this.#scale;
		const crop = `crop=${width * s}:${height * s}:${left * s}:${top * s}`;
		const pace = speed === 1 ? "" : `setpts=PTS/${speed},`;
		await run(
			...["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", join(folder, "list.txt")],
			// The page's pictures are full range; a film says which colours it means, or each browser guesses.
			...[
				"-vf",
				`${crop},${pace}fps=${RATE},scale=${WIDE}:-2:flags=lanczos:in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p`,
			],
			...["-c:v", "libx264", "-preset", "slow", "-crf", "19", "-aq-mode", "3", "-movflags", "+faststart"],
			...["-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv"],
			join(this.#out, `${name}.mp4`),
		);
		await rm(folder, { recursive: true, force: true });
		console.log(`${name}: ${shown.length} frames in ${(ended - began).toFixed(1)} s`);
	}

	/** A still of what the camera sees, as `<name>.png`. */
	async still(name: string, whole = false): Promise<void> {
		const { width, height, top, left } = this.#frame;
		const cursor = (display: string) =>
			this.#page.browser.evaluate(
				`void (document.getElementById("studio-cursor") ?? document.createElement("i")).style.setProperty("display", "${display}")`,
			);
		await cursor("none");
		const { data } = (await this.#page.browser.call("Page.captureScreenshot", {
			format: "png",
			...(whole ? {} : { clip: { x: left, y: top, width, height, scale: 2 / this.#scale } }),
		})) as { data: string };
		await cursor("block");
		await writeFile(join(this.#out, `${name}.png`), Buffer.from(data, "base64"));
	}
}
