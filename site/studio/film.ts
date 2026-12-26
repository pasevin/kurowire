// The studio's camera: the page recorded as it paints (DevTools' screencast), a cursor people can follow, and clips
// made with ffmpeg. Frames keep the time they were painted at, so a clip runs as fast as the app did.
import { mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { OpenedPage } from "@earendil-works/pi-roam/v1/testing";
import { sure } from "../../sure.ts";
import { clip, RATE, reel, WIDE } from "./ffmpeg.ts";
import { CURSOR, clockFrom, KEPT, zoom } from "./inpage.ts";

interface Session {
	call: (method: string, params: object) => Promise<unknown>;
	onEvent: (listener: (message: { readonly method?: string; readonly params?: unknown }) => void) => void;
	close: () => void;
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
/** A picture the page painted, and when, in seconds. */
interface Shot {
	readonly file: string;
	readonly at: number;
}

export const later = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** A folder for a film's pictures. Never in the repository: a running Pi reads the plugin's folder again at every change. */
async function emptyFolder(name: string): Promise<string> {
	const folder = join(tmpdir(), `kurowire-frames-${name}`);
	await rm(folder, { recursive: true, force: true });
	await mkdir(folder, { recursive: true });
	return folder;
}
const numbered = (n: number) => String(n).padStart(5, "0");

/** A JPEG's width, from its frame header. */
function widthOf(jpeg: Buffer): number {
	for (let at = 2; at < jpeg.length; at += 2 + jpeg.readUInt16BE(at + 2)) {
		const marker = sure(jpeg[at + 1]);
		if (marker >= 0xc0 && marker <= 0xc2) {
			return jpeg.readUInt16BE(at + 7);
		}
	}
	return 0;
}

export class Film {
	at: Point = { x: 900, y: 640 };
	readonly #page: OpenedPage;
	readonly #session: Session;
	readonly #out: string;
	readonly #frame: Frame;
	readonly #scale: number;
	/** How wide the whole page is. */
	readonly #pageWide: number;
	/** What is left out of the film, in seconds. */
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

	#mouse(type: string, at: Point, more: object = {}): Promise<unknown> {
		this.at = at;
		return this.#page.browser.call("Input.dispatchMouseEvent", { type, ...at, ...more });
	}

	/** Moves the cursor to `to` as a hand does: quick in the middle, slow at both ends. */
	async move(to: Point, ms = 650, more: object = {}): Promise<void> {
		const from = this.at;
		const began = performance.now();
		while (true) {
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
	 * Zooms at the cursor, `by` in all (above 1: closer). The page does it by its own camera: turns of a wheel sent from
	 * here came late and in heaps, and the zoom stuttered.
	 */
	async zoom(by: number, ms = 1400): Promise<void> {
		await this.#page.browser.evaluate(zoom(this.at, by, ms));
	}

	/** Records while `act` runs, as `<name>.mp4`. */
	async record(name: string, act: () => Promise<void>): Promise<void> {
		const folder = await emptyFolder(name);
		const { shots, writes } = this.#shoot(folder);
		this.#skipped = [];
		await this.#session.call("Page.startScreencast", {
			format: "jpeg",
			quality: 94,
			everyNthFrame: RATE > 30 ? 1 : 2,
		});
		const began = Date.now() / 1000;
		await act();
		const ended = Date.now() / 1000;
		await lastOf(shots, ended);
		await this.#session.call("Page.stopScreencast", {});
		await Promise.all(writes);
		const shown = shots.filter(({ at }) => at >= began - 0.05 && at <= ended);
		const list = join(folder, "list.txt");
		await writeFile(list, this.#listed(shown, ended));
		const { width, height, top, left, wide = WIDE } = this.#frame;
		const s = this.#scale;
		const crop = `crop=${width * s}:${height * s}:${left * s}:${top * s}`;
		await clip(list, crop, wide, join(this.#out, `${name}.mp4`));
		await rm(folder, { recursive: true, force: true });
		console.log(`${name}: ${shown.length} frames in ${(ended - began).toFixed(1)} s`);
	}

	/** Puts every picture the page sends into `folder`. Both lists get longer with each. */
	#shoot(folder: string): { readonly shots: readonly Shot[]; readonly writes: readonly Promise<void>[] } {
		const shots: Shot[] = [];
		const writes: Promise<void>[] = [];
		this.#session.onEvent(({ method, params }) => {
			if (method !== "Page.screencastFrame") {
				return;
			}
			const { data, metadata, sessionId } = params as {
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
			const file = join(folder, `${numbered(shots.length)}.jpg`);
			shots.push({ file, at: metadata.timestamp });
			writes.push(writeFile(file, bytes));
		});
		return { shots, writes };
	}

	/**
	 * What ffmpeg is told of the pictures, and how long each is seen: until the next one, as the page paints only what
	 * changes, less what is left out.
	 */
	#listed(shown: readonly Shot[], ended: number): string {
		const lasts = (from: number, to: number) =>
			this.#skipped.reduce(
				(rest, skip) => rest - Math.max(0, Math.min(to, skip.to) - Math.max(from, skip.from)),
				to - from,
			);
		// Without that ffmpeg takes each for a 25th of a second at least, and what moves stutters.
		const fine = "option framerate 1000";
		const lines = shown.flatMap(({ file, at }, n) => [
			`file '${file}'`,
			fine,
			`duration ${Math.max(0.0001, lasts(at, shown[n + 1]?.at ?? ended)).toFixed(4)}`,
		]);
		// The last one again: how long it lasts is only heeded where another follows.
		return [...lines, `file '${sure(shown.at(-1)).file}'`, fine].join("\n");
	}

	/**
	 * Takes a picture for each of `shots` (seconds), however long that takes, as `<name>.mkv`: one after the other, in the
	 * page's own colours. `place` puts the page as it is at the `n`th of them. What moves by itself on it, and its clock,
	 * are where they would be then. So nothing is missing in it and nothing late, as it is when a page is filmed at work.
	 */
	async exactly(name: string, shots: readonly number[], place: (n: number) => string): Promise<void> {
		const folder = await emptyFolder(name);
		const began = Date.now();
		const passed = () => ((Date.now() - began) / 1000).toFixed(0);
		this.#noon ??= began;
		await this.#page.browser.evaluate(clockFrom(this.#noon));
		// What it says about time is written once a second.
		await this.#page.browser.evaluate(`studioAt(${shots[0]})`);
		await later(2200);
		const writes: Promise<void>[] = [];
		for (const [n, at] of shots.entries()) {
			await this.#page.browser.evaluate(`${place(n)}; studioAt(${at})`);
			writes.push(writeFile(join(folder, `${numbered(n)}.png`), await this.#picture(1, { optimizeForSpeed: true })));
			if (n % 100 === 99) {
				console.log(`${name}: ${n + 1} of ${shots.length}, ${passed()} s`);
			}
		}
		await Promise.all(writes);
		await reel(join(folder, "%05d.png"), join(this.#out, `${name}.mkv`));
		await rm(folder, { recursive: true, force: true });
		console.log(`${name}: ${shots.length} frames in ${passed()} s`);
	}

	/** A still of what the camera sees, as `<name>.png`. */
	async still(name: string): Promise<void> {
		const cursor = (display: string) =>
			this.#page.browser.evaluate(
				`void (document.getElementById("studio-cursor") ?? document.createElement("i")).style.setProperty("display", "${display}")`,
			);
		await cursor("none");
		const picture = await this.#picture(2 / this.#scale);
		await cursor("block");
		await writeFile(join(this.#out, `${name}.png`), picture);
	}

	async #picture(scale: number, more: object = {}): Promise<Buffer> {
		const { width, height, top, left } = this.#frame;
		const { data } = (await this.#page.browser.call("Page.captureScreenshot", {
			format: "png",
			...more,
			clip: { x: left, y: top, width, height, scale },
		})) as { data: string };
		return Buffer.from(data, "base64");
	}
}

/** Until the last pictures are here, too: they come later than they were painted, and a page that rests sends none. */
async function lastOf(shots: readonly Shot[], ended: number): Promise<void> {
	let had = -1;
	for (let tries = 0; tries < 60; tries++) {
		const last = shots.at(-1)?.at ?? 0;
		if (last >= ended || (shots.length === had && tries > 6)) {
			return;
		}
		had = shots.length;
		await later(250);
	}
}
