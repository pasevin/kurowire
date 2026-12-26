// The studio's camera: the page recorded as it paints (DevTools' screencast), a cursor people can follow, and clips
// made with ffmpeg. Frames keep the time they were painted at, so a clip runs as fast as the app did.
import { execFile } from "node:child_process";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { OpenedPage } from "@earendil-works/pi-roam/v1/testing";

interface Session {
	call(method: string, params: object): Promise<unknown>;
	onEvent(listener: (message: { readonly method?: string; readonly params?: unknown }) => void): void;
	close(): void;
}
interface Point {
	readonly x: number;
	readonly y: number;
}

/** What is seen of the page, and how wide its film is where that isn't as wide as all: Pi's own bar and list are left out. */
export interface Frame {
	readonly width: number;
	readonly height: number;
	readonly top: number;
	readonly left: number;
	readonly wide?: number;
}

/** How wide a film is, and how many pictures a second it has. */
const WIDE = Number(process.env.STUDIO_WIDTH ?? 1920);
const RATE = Number(process.env.STUDIO_FPS ?? 30);

export const later = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

const run = (...argv: string[]) =>
	new Promise<void>((done, failed) =>
		execFile(argv[0]!, argv.slice(1), { maxBuffer: 1 << 26 }, (error, _out, err) =>
			error === null ? done() : failed(new Error(`${argv[0]}: ${err.slice(-1500)}`)),
		),
	);

/** A JPEG's width, from its frame header. */
function widthOf(jpeg: Buffer): number {
	for (let at = 2; at < jpeg.length; at += 2 + jpeg.readUInt16BE(at + 2)) {
		const marker = jpeg[at + 1]!;
		if (marker >= 0xc0 && marker <= 0xc2) {
			return jpeg.readUInt16BE(at + 7);
		}
	}
	return 0;
}

/** What the grid's page keeps in React: the first of it for which `is` says so. */
const KEPT = `window.studioKept = (is) => {
	const stage = document.querySelector("[data-kurowire-stage]");
	for (let at = stage[Object.keys(stage).find((key) => key.startsWith("__reactFiber$"))]; at; at = at.return)
		for (let hook = at.memoizedState; hook && typeof hook === "object" && "next" in hook; hook = hook.next)
			if (hook.memoizedState && typeof hook.memoizedState === "object" && is(hook.memoizedState)) return hook.memoizedState;
	throw new Error("studio: not found in the page");
};`;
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
	/** How wide the whole page is. */
	readonly #pageWide: number;
	#skipped: { readonly from: number; readonly to: number }[] = [];
	/** What the page's clock says at second 0 of what is taken exactly: the same each time. */
	#noon: number | undefined;

	constructor(page: OpenedPage, session: Session, out: string, frame: Frame, scale: number, pageWide: number) {
		this.#page = page;
		this.#session = session;
		this.#out = out;
		this.#frame = frame;
		this.#scale = scale;
		this.#pageWide = pageWide;
	}

	cursor = () => this.#page.browser.evaluate(`${KEPT} ${CURSOR}`);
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
			if (part === 1) {
				return;
			}
			await later(8);
		}
	}

	/** Leaves out of the film the time `wait` takes, but for its first `but` seconds: nothing is to be seen in it. */
	async skipping(wait: () => Promise<unknown>, but = 0.35): Promise<void> {
		const from = Date.now() / 1000 + but;
		await wait();
		const to = Date.now() / 1000 - 0.05;
		if (to > from) {
			this.#skipped.push({ from, to });
		}
	}

	async middle(selector: string): Promise<Point> {
		const { x, y, width, height } = await this.#page.browser.box(selector);
		return { x: x + width / 2, y: y + height / 2 };
	}

	/** Clicks what `at` selects in its middle, or a point of the page. */
	async click(at: string | Point, ms = 650): Promise<void> {
		await this.move(typeof at === "string" ? await this.middle(at) : at, ms);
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

	/**
	 * Zooms at the cursor, `by` in all (above 1: closer). The page does it by its own camera, as far with each picture it
	 * paints as it should be by then: turns of a wheel sent from here came late and in heaps, and the zoom stuttered.
	 */
	async zoom(by: number, ms = 1400): Promise<void> {
		await this.#page.browser.evaluate(`(async () => {
			const camera = studioKept((one) => typeof one.zoomBy === "function");
			const view = document.querySelector("[data-kurowire-stage]").getBoundingClientRect();
			const at = { x: ${this.at.x} - view.left, y: ${this.at.y} - view.top };
			const from = { ...camera.value };
			await new Promise((done) => {
				let began;
				const step = (now) => {
					began ??= now;
					const part = Math.min(1, (now - began) / ${ms});
					const eased = part < 0.5 ? 4 * part ** 3 : 1 - (-2 * part + 2) ** 3 / 2;
					camera.value = from;
					camera.zoomBy(Math.exp(${Math.log(by)} * eased), at);
					if (part < 1) requestAnimationFrame(step);
					else done(true);
				};
				requestAnimationFrame(step);
			});
		})()`);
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
			if (message.method !== "Page.screencastFrame") {
				return;
			}
			const { data, metadata, sessionId } = message.params as {
				data: string;
				metadata: { timestamp: number };
				sessionId: number;
			};
			void this.#session.call("Page.screencastFrameAck", { sessionId });
			const bytes = Buffer.from(data, "base64");
			// The first may be of before the page had its size.
			if (widthOf(bytes) !== this.#pageWide * this.#scale) {
				return;
			}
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
		const began = Date.now() / 1000;
		await act();
		const ended = Date.now() / 1000;
		// The pictures come later than they were painted: the film isn't over until its last ones are here.
		for (let tries = 0, had = -1; tries < 60; tries++) {
			const last = frames.at(-1)?.at ?? 0;
			if (last >= ended || (frames.length === had && tries > 6)) {
				break;
			}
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
				`${crop},${pace}fps=${RATE},scale=${this.#frame.wide ?? WIDE}:-2:flags=lanczos:in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p`,
			],
			...["-c:v", "libx264", "-preset", "slow", "-crf", "19", "-aq-mode", "3", "-movflags", "+faststart"],
			...["-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv"],
			join(this.#out, `${name}.mp4`),
		);
		await rm(folder, { recursive: true, force: true });
		console.log(`${name}: ${shown.length} frames in ${(ended - began).toFixed(1)} s`);
	}

	/**
	 * Takes a picture for each of `shots` (seconds), however long that takes, as `<name>.mkv`: one after the other, in the
	 * page's own colours. `place` puts the page as it is at the `n`th of them. What moves by itself on it, and its clock,
	 * are where they would be then. So nothing is missing in it and nothing late, as it is when a page is filmed at work.
	 */
	async exactly(name: string, shots: readonly number[], place: (n: number) => string): Promise<void> {
		const { width, height, top, left } = this.#frame;
		const folder = join(tmpdir(), `kurowire-frames-${name}`);
		await rm(folder, { recursive: true, force: true });
		await mkdir(folder, { recursive: true });
		const began = Date.now();
		this.#noon ??= began;
		await this.#page.browser.evaluate(`(() => {
			window.studioAt = (seconds) => {
				Date.now = () => ${this.#noon} + seconds * 1_000;
				for (const one of document.getAnimations()) {
					if (one.effect?.getComputedTiming().iterations !== Infinity) { one.finish(); continue; }
					if (one.playState !== "paused") one.pause();
					one.currentTime = 6_000 + seconds * 1_000;
				}
				return new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(true))));
			};
		})()`);
		// What it says about time is written once a second.
		await this.#page.browser.evaluate(`studioAt(${shots[0]})`);
		await later(2200);
		const writes: Promise<void>[] = [];
		for (const [n, at] of shots.entries()) {
			await this.#page.browser.evaluate(`${place(n)}; studioAt(${at})`);
			const { data } = (await this.#page.browser.call("Page.captureScreenshot", {
				format: "png",
				optimizeForSpeed: true,
				clip: { x: left, y: top, width, height, scale: 1 },
			})) as { data: string };
			writes.push(writeFile(join(folder, `${String(n).padStart(5, "0")}.png`), Buffer.from(data, "base64")));
			if (n % 100 === 99) {
				console.log(`${name}: ${n + 1} of ${shots.length}, ${((Date.now() - began) / 1000).toFixed(0)} s`);
			}
		}
		await Promise.all(writes);
		await run(
			...["ffmpeg", "-y", "-loglevel", "error", "-framerate", "60", "-i", join(folder, "%05d.png")],
			...["-c:v", "libx264rgb", "-preset", "medium", "-crf", "5", join(this.#out, `${name}.mkv`)],
		);
		await rm(folder, { recursive: true, force: true });
		console.log(`${name}: ${shots.length} frames in ${((Date.now() - began) / 1000).toFixed(0)} s`);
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
