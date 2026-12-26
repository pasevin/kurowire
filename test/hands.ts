// A person's hands on the page: the mouse and the keys as the browser gets them, never an element's own `click()`. What
// is pressed must be on top where it is pressed, so a control under something else fails its test.
import assert from "node:assert/strict";
import { join } from "node:path";
import { setTimeout as nap } from "node:timers/promises";
import { type OpenedPage, SHOTS } from "@earendil-works/pi-roam/v1/testing";
import { countOf, EDITOR, found, head, item, NOTE, SELECTED, STAGE, text, type What } from "./elements.ts";
import { proven } from "./proof.ts";

export interface Point {
	readonly x: number;
	readonly y: number;
}
interface Box {
	readonly left: number;
	readonly top: number;
	readonly right: number;
	readonly bottom: number;
	readonly width: number;
	readonly height: number;
}
/** Where an element's middle is, and what lies over it there; "": nothing. */
interface Seen extends Point {
	readonly over: string;
}
/** What is held down meanwhile. */
interface Keys {
	readonly shift?: boolean;
	readonly meta?: boolean;
	readonly ctrl?: boolean;
	readonly alt?: boolean;
}
const heldOf = (keys: Keys) => Object.entries(keys).flatMap(([key, on]) => (on === true ? [key] : []));
/** The same as the browser takes it. */
const bitsOf = ({ shift = false, meta = false, ctrl = false, alt = false }: Keys) =>
	Number(alt) + 2 * Number(ctrl) + 4 * Number(meta) + 8 * Number(shift);

const CODES: Record<string, readonly [string, number]> = {
	Escape: ["Escape", 27],
	Enter: ["Enter", 13],
	Backspace: ["Backspace", 8],
	Tab: ["Tab", 9],
	ArrowDown: ["ArrowDown", 40],
	ArrowUp: ["ArrowUp", 38],
	ArrowLeft: ["ArrowLeft", 37],
	ArrowRight: ["ArrowRight", 39],
	" ": ["Space", 32],
	"/": ["Slash", 191],
	".": ["Period", 190],
	"[": ["BracketLeft", 219],
	"]": ["BracketRight", 221],
	"!": ["Digit1", 49],
	"0": ["Digit0", 48],
	"@": ["Digit2", 50],
	"-": ["Minus", 189],
	"=": ["Equal", 187],
};
/** What key `name` is with Shift held, or without. */
const shifted = (name: string, { shift }: Keys) => (shift === true && name.length === 1 ? name.toUpperCase() : name);
/** Key `name` as the browser gets it. */
function pressOf(name: string, keys: Keys = {}) {
	const [code, windowsVirtualKeyCode] = CODES[name] ?? [`Key${name.toUpperCase()}`, name.toUpperCase().charCodeAt(0)];
	return { key: shifted(name, keys), code, windowsVirtualKeyCode, modifiers: bitsOf(keys) };
}
/** What key `name` writes; `undefined`: nothing, it does something. */
function writtenBy(name: string, keys: Keys): string | undefined {
	if (name === "Enter") {
		return "\r";
	}
	return name.length === 1 && keys.meta !== true ? shifted(name, keys) : undefined;
}

const spot = ({ x, y }: Point) => `${Math.round(x)},${Math.round(y)}`;
const HELD = { button: "left", buttons: 1 } as const;

export class Hands {
	readonly page: OpenedPage;
	/** What was done and seen, step by step: a proof is that and the picture after it. */
	readonly trace: string[] = [];
	constructor(page: OpenedPage) {
		this.page = page;
		proven(page.browser, this.trace);
	}

	// What there is to see.

	js = <T>(expression: string) => this.page.browser.evaluate<T>(expression);
	/** Waits until `expression` holds on the page. */
	see = (expression: string) => this.page.browser.wait(expression);
	there = async (what: What) => {
		await this.see(`Boolean(${found(what)})`);
		this.trace.push(`  there: ${what}`);
	};
	gone = async (what: What) => {
		await this.see(`!${found(what)}`);
		this.trace.push(`  gone: ${what}`);
	};
	/** Waits until there are `count` of what `selector` matches. */
	thereAre = (count: number, selector: string) => this.see(`${countOf(selector)} === ${count}`);
	/** Waits until `what` says `words`, among other things. */
	says = (what: What, words: string) => this.see(`${found(what)}.textContent.includes(${JSON.stringify(words)})`);
	/** Whether `what` is there just now. */
	has = (what: What) => this.js<boolean>(`Boolean(${found(what)})`);
	words = (what: What) => this.js<string>(`${found(what)}?.textContent ?? ""`);
	count = (selector: string) => this.js<number>(countOf(selector));
	/** Where `what` is on the page. */
	box = (what: What) =>
		this.js<Box>(
			`(({ left, top, right, bottom, width, height }) => ({ left, top, right, bottom, width, height }))(${found(what)}.getBoundingClientRect())`,
		);
	shot = (name: string) => this.page.browser.screenshot(join(SHOTS, `hands-${name}.png`));

	/** The middle of `what`, once it stands still and is on top there. */
	async at(what: What): Promise<Point> {
		await this.there(what);
		this.trace.push(`goes to ${what}`);
		const find = `(() => {
			const element = ${found(what)};
			if (!element) return null;
			const box = element.getBoundingClientRect();
			const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
			const top = document.elementFromPoint(at.x, at.y);
			const over = top !== null && (element.contains(top) || top.contains(element)) ? "" : (top?.outerHTML.slice(0, 160) ?? "nothing: it is off the page");
			return { ...at, over };
		})()`;
		let before: Seen | null = null;
		for (let tries = 0; tries < 60; tries++) {
			const now = await this.js<Seen | null>(find);
			if (
				now !== null &&
				now.over === "" &&
				before !== null &&
				Math.hypot(now.x - before.x, now.y - before.y) < 0.6
			) {
				return { x: now.x, y: now.y };
			}
			before = now;
			await nap(40);
		}
		throw new Error(`${what} can't be pressed: ${before === null ? "it isn't there" : `under ${before.over}`}`);
	}

	/** A point of the grid with nothing on it, right under the cards. */
	async bare(): Promise<Point> {
		const point = await this.js<Point | null>(`(() => {
			const stage = document.querySelector("[data-kurowire-stage]");
			const box = stage.getBoundingClientRect();
			for (let y = box.bottom - 130; y > box.top + 90; y -= 30) for (let x = box.left + 40; x < box.right - 260; x += 40)
				if (document.elementFromPoint(x, y) === stage && document.elementFromPoint(x + 25, y + 20) === stage) return { x, y };
			return null;
		})()`);
		assert.ok(point, "no bare spot");
		return point;
	}
	/** The middle of the first uplink's line. */
	onUplink = () =>
		this.js<Point>(`(() => {
			const line = document.querySelector("[data-kurowire-link]");
			const middle = line.getPointAtLength(line.getTotalLength() / 2);
			const { a, d, e, f } = line.getScreenCTM();
			return { x: middle.x * a + e, y: middle.y * d + f };
		})()`);
	/** How the grid is moved and zoomed just now. */
	view = () => this.js<string>(`document.querySelector("[data-kurowire-stage] > div").style.transform`);

	// The mouse.

	#mouseEvent(type: string, at: Point, more: object = {}) {
		return this.page.browser.call("Input.dispatchMouseEvent", { type, x: at.x, y: at.y, ...more });
	}
	async #press(at: Point, button: "left" | "right", times: number, keys: Keys): Promise<void> {
		const modifiers = bitsOf(keys);
		await this.#mouseEvent("mouseMoved", at, { modifiers });
		for (let clickCount = 1; clickCount <= times; clickCount++) {
			await this.#mouseEvent("mousePressed", at, {
				button,
				buttons: button === "left" ? 1 : 2,
				clickCount,
				modifiers,
			});
			await this.#mouseEvent("mouseReleased", at, { button, buttons: 0, clickCount, modifiers });
			await nap(50);
		}
	}
	/** Moves the pointer to `at` and presses nothing. */
	async hover(at: Point): Promise<void> {
		this.trace.push(`points at ${spot(at)}`);
		await this.#mouseEvent("mouseMoved", at);
	}
	async point(at: Point, times = 1, keys: Keys = {}): Promise<void> {
		const how = times === 2 ? "double clicks" : "clicks";
		this.trace.push(`${[...heldOf(keys), how].join("+")} at ${spot(at)}`);
		await this.#press(at, "left", times, keys);
	}
	/** Opens the menu there is at a point. */
	async menuAt(at: Point): Promise<void> {
		this.trace.push(`right clicks at ${spot(at)}`);
		await this.#press(at, "right", 1, {});
	}
	click = async (what: What, keys: Keys = {}) => this.point(await this.at(what), 1, keys);
	twice = async (what: What) => this.point(await this.at(what), 2);
	menuOn = async (what: What) => this.menuAt(await this.at(what));
	/** Chooses `words` in the open menu. */
	choose = async (words: string) => {
		await this.click(item(words));
		await this.gone(item(words));
	};
	/** Turns the wheel at `at`, to the right and down. */
	wheel = (at: Point, { right = 0, down = 0 }: { right?: number; down?: number }, keys: Keys = {}) =>
		this.#mouseEvent("mouseWheel", at, { deltaX: right, deltaY: down, modifiers: bitsOf(keys) });

	/** Presses the button at `at` and keeps it down. */
	grab = (at: Point) => this.#mouseEvent("mousePressed", at, { ...HELD, clickCount: 1 });
	/** Moves what is grabbed from `from` to `to`, in `steps`. */
	async carry(from: Point, to: Point, steps = 10): Promise<void> {
		const [dx, dy] = [to.x - from.x, to.y - from.y];
		for (let step = 1; step <= steps; step++) {
			const at = { x: from.x + (dx * step) / steps, y: from.y + (dy * step) / steps };
			await this.#mouseEvent("mouseMoved", at, HELD);
		}
	}
	drop = (at: Point) => this.#mouseEvent("mouseReleased", at, { button: "left", buttons: 0, clickCount: 1 });
	/** Drags from `from` through `through`; `hold`: how long it stays at each. */
	async drag(from: Point, through: readonly Point[], { hold = 30 }: { readonly hold?: number } = {}): Promise<void> {
		this.trace.push(`drags ${[from, ...through].map(spot).join(" to ")}`);
		await this.#mouseEvent("mouseMoved", from);
		await this.grab(from);
		let at = from;
		for (const to of through) {
			await this.carry(at, to);
			at = to;
			await nap(hold);
		}
		await this.drop(at);
		await nap(60);
	}

	/** Brings `what` into view, as one scrolls to it. */
	reach = (what: What) => this.js(`${found(what)}.scrollIntoView({ block: "center" })`);
	/** Picks `value` in a native select or date field: its own popup is the system's, which no browser here draws. */
	async pick(what: What, value: string): Promise<void> {
		this.trace.push(`picks ${value} in ${what}`);
		await this.js(`(() => {
			const field = ${found(what)};
			const of = field instanceof HTMLSelectElement ? HTMLSelectElement : HTMLInputElement;
			Object.getOwnPropertyDescriptor(of.prototype, "value").set.call(field, ${JSON.stringify(value)});
			field.dispatchEvent(new Event(field instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
		})()`);
	}

	// The keys.

	#keyEvent(type: string, press: object) {
		return this.page.browser.call("Input.dispatchKeyEvent", { type, ...press });
	}
	/** Presses a key where the focus is. */
	async key(name: string, keys: Keys = {}): Promise<void> {
		this.trace.push(`presses ${[...heldOf(keys), name].join("+")}`);
		const press = pressOf(name, keys);
		const written = writtenBy(name, keys);
		await (written === undefined
			? this.#keyEvent("rawKeyDown", press)
			: this.#keyEvent("keyDown", { ...press, text: written }));
		await this.#keyEvent("keyUp", press);
		await nap(40);
	}
	/** Presses a key with the focus on the grid. */
	async gridKey(name: string, keys: Keys = {}): Promise<void> {
		await this.focus(STAGE);
		// The keys are the grid's once the page has drawn that the field one wrote in was left.
		await nap(80);
		await this.key(name, keys);
	}
	/** Presses a key and keeps it down, until `letGo`. */
	hold = (name: string) => this.#keyEvent("rawKeyDown", pressOf(name));
	letGo = (name: string) => this.#keyEvent("keyUp", pressOf(name));
	focus = (what: What) => this.js(`${found(what)}.focus()`);
	write = (words: string) => {
		this.trace.push(`types ${JSON.stringify(words)}`);
		return this.page.browser.call("Input.insertText", { text: words });
	};
	/** Types over all the focused field holds. */
	async over(words: string): Promise<void> {
		await this.js("document.activeElement.select()");
		await this.write(words);
	}
	/** Replaces what a field holds. */
	async fill(what: What, words: string): Promise<void> {
		await this.click(what);
		await this.over(words);
	}

	// The grid.

	/** Shows the whole sector, and comes back once the view is there. */
	async fit(): Promise<void> {
		await this.gridKey("!", { shift: true });
		await nap(420);
	}
	/** Lets go of what is open and selected, and shows the whole sector. */
	async calm(): Promise<void> {
		await this.key("Escape");
		await this.gridKey("Escape");
		await this.fit();
	}
	/** Selects the cards of `names`, one after the other. */
	async select(...names: string[]): Promise<void> {
		for (const [index, name] of names.entries()) {
			await this.click(head(name), { shift: index > 0 });
		}
		await this.thereAre(names.length, SELECTED);
	}
	/** Opens the note on the grid to be written in, and puts the caret in its first line. */
	async editNote(): Promise<void> {
		await this.click(text(`${NOTE} button`, "Edit"));
		const words = `${EDITOR}?.querySelector("[contenteditable]")`;
		await this.there(words);
		const { left, top } = await this.box(words);
		await this.point({ x: left + 60, y: top + 12 });
	}
}

export const noErrors = (h: Hands) => assert.deepEqual(h.page.browser.errors, []);
