// A person's hands on the page: the mouse and the keys as the browser gets them, never an element's own `click()`. What
// is pressed must be on top where it is pressed, so a control under something else fails its test.
import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import { BACKGROUND_CONTEXT as context, until, Workspace, withTicks } from "@earendil-works/pi-roam/v1";
import {
	type OpenedPage,
	openPage,
	owner,
	person,
	SHOTS,
	TEST_MODEL_PROVIDER,
	targetPath,
	within,
} from "@earendil-works/pi-roam/v1/testing";
import { closePage, type GridRef, modelsNamed, pluginCopy, type World, world } from "./kit.ts";
import { proven } from "./proof.ts";

export interface Point {
	readonly x: number;
	readonly y: number;
}
interface Keys {
	readonly shift?: boolean;
	readonly meta?: boolean;
	readonly alt?: boolean;
}
/** An element: a selector, or an expression that answers it when it starts with "js:". */
export type What = string;

const expressionOf = (what: What) =>
	what.startsWith("js:") ? what.slice(3) : `document.querySelector(${JSON.stringify(what)})`;
const held = (keys: Keys) => Object.entries(keys).flatMap(([key, on]) => (on === true ? [key] : []));
const bits = ({ shift, meta, alt }: Keys) =>
	(alt === true ? 1 : 0) + (meta === true ? 4 : 0) + (shift === true ? 8 : 0);
const CODES: Record<string, readonly [string, number]> = {
	Escape: ["Escape", 27],
	Enter: ["Enter", 13],
	Backspace: ["Backspace", 8],
	Tab: ["Tab", 9],
	ArrowDown: ["ArrowDown", 40],
	ArrowUp: ["ArrowUp", 38],
	ArrowLeft: ["ArrowLeft", 37],
	ArrowRight: ["ArrowRight", 39],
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

export const card = (name: string) => `[data-kurowire-name="${name}"]`;
export const text = (tag: string, words: string) =>
	`js:[...document.querySelectorAll(${JSON.stringify(tag)})].findLast((each) => each.checkVisibility() && each.textContent.trim().startsWith(${JSON.stringify(words)}))`;
export const item = (words: string) => text('[role="menuitem"]', words);
export const dialog = (name: string) => `[data-kurowire-dialog="${name}"]`;

export class Hands {
	readonly page: OpenedPage;
	/** What was done and seen, step by step: a proof is that and the picture after it. */
	readonly trace: string[] = [];
	constructor(page: OpenedPage) {
		this.page = page;
		proven(page.browser, this.trace);
	}
	js = <T>(expression: string) => this.page.browser.evaluate<T>(expression);
	see = (expression: string) => this.page.browser.wait(expression);
	there = async (what: What) => {
		await this.see(`Boolean(${expressionOf(what)})`);
		this.trace.push(`  there: ${what}`);
	};
	gone = async (what: What) => {
		await this.see(`!${expressionOf(what)}`);
		this.trace.push(`  gone: ${what}`);
	};
	nap = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
	shot = (name: string) => this.page.browser.screenshot(join(SHOTS, `hands-${name}.png`));
	words = (what: What) => this.js<string>(`${expressionOf(what)}?.textContent ?? ""`);
	count = (selector: string) => this.js<number>(`document.querySelectorAll(${JSON.stringify(selector)}).length`);

	/** The middle of `what`, once it stands still and is on top there. */
	async at(what: What): Promise<Point> {
		await this.there(what);
		this.trace.push(`goes to ${what}`);
		const find = `(() => {
			const element = ${expressionOf(what)};
			if (!element) return null;
			const box = element.getBoundingClientRect();
			const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
			const top = document.elementFromPoint(at.x, at.y);
			const over = top !== null && (element.contains(top) || top.contains(element)) ? "" : (top?.outerHTML.slice(0, 160) ?? "nothing: it is off the page");
			return { ...at, over };
		})()`;
		let before: (Point & { over: string }) | null = null;
		for (let tries = 0; tries < 60; tries++) {
			const now = await this.js<(Point & { over: string }) | null>(find);
			if (
				now !== null &&
				now.over === "" &&
				before !== null &&
				Math.hypot(now.x - before.x, now.y - before.y) < 0.6
			) {
				return { x: now.x, y: now.y };
			}
			before = now;
			await this.nap(40);
		}
		throw new Error(`${what} can't be pressed: ${before === null ? "it isn't there" : `under ${before.over}`}`);
	}

	#mouse(type: string, at: Point, more: object = {}) {
		return this.page.browser.call("Input.dispatchMouseEvent", { type, x: at.x, y: at.y, ...more });
	}
	async point(at: Point, times = 1, keys: Keys = {}, button: "left" | "right" = "left"): Promise<void> {
		const how = [
			times === 0 ? "points" : times === 2 ? "double clicks" : button === "right" ? "right clicks" : "clicks",
		];
		this.trace.push(`${[...held(keys), ...how].join("+")} at ${Math.round(at.x)},${Math.round(at.y)}`);
		const modifiers = bits(keys);
		await this.#mouse("mouseMoved", at, { modifiers });
		for (let clickCount = 1; clickCount <= times; clickCount++) {
			await this.#mouse("mousePressed", at, { button, buttons: button === "left" ? 1 : 2, clickCount, modifiers });
			await this.#mouse("mouseReleased", at, { button, buttons: 0, clickCount, modifiers });
			await this.nap(50);
		}
	}
	click = async (what: What, keys: Keys = {}) => this.point(await this.at(what), 1, keys);
	twice = async (what: What) => this.point(await this.at(what), 2);
	/** Brings `what` into view, as one scrolls to it. */
	reach = (what: What) => this.js(`${expressionOf(what)}.scrollIntoView({ block: "center" })`);
	/** Picks `value` in a native select or date field: its own popup is the system's, which no browser here draws. */
	pick = (what: What, value: string) => {
		this.trace.push(`picks ${value} in ${what}`);
		return this.js(`(() => {
			const field = ${expressionOf(what)};
			const of = field instanceof HTMLSelectElement ? HTMLSelectElement : HTMLInputElement;
			Object.getOwnPropertyDescriptor(of.prototype, "value").set.call(field, ${JSON.stringify(value)});
			field.dispatchEvent(new Event(field instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
		})()`);
	};
	menuOn = async (what: What) => this.point(await this.at(what), 1, {}, "right");
	/** Chooses `words` in the open menu. */
	choose = async (words: string) => {
		await this.click(item(words));
		await this.gone(item(words));
	};

	/** Drags from `from` through `through`; `hold`: how long it stays at each. */
	async drag(
		from: Point,
		through: readonly Point[],
		{ hold = 30, ...keys }: Keys & { hold?: number } = {},
	): Promise<void> {
		const modifiers = bits(keys);
		this.trace.push(
			`drags ${[from, ...through].map(({ x, y }) => `${Math.round(x)},${Math.round(y)}`).join(" to ")}`,
		);
		await this.#mouse("mouseMoved", from, { modifiers });
		await this.#mouse("mousePressed", from, { button: "left", buttons: 1, clickCount: 1, modifiers });
		let at = from;
		for (const to of through) {
			for (let step = 1; step <= 10; step++) {
				await this.#mouse(
					"mouseMoved",
					{ x: at.x + ((to.x - at.x) * step) / 10, y: at.y + ((to.y - at.y) * step) / 10 },
					{ button: "left", buttons: 1, modifiers },
				);
			}
			at = to;
			await this.nap(hold);
		}
		await this.#mouse("mouseReleased", at, { button: "left", buttons: 0, clickCount: 1, modifiers });
		await this.nap(60);
	}

	/** Presses a key where the focus is. */
	async key(name: string, keys: Keys = {}): Promise<void> {
		this.trace.push(`presses ${[...held(keys), name].join("+")}`);
		const letter = name.length === 1;
		const [code, windowsVirtualKeyCode] = CODES[name] ?? [
			`Key${name.toUpperCase()}`,
			name.toUpperCase().charCodeAt(0),
		];
		const press = {
			key: keys.shift === true && letter ? name.toUpperCase() : name,
			code,
			windowsVirtualKeyCode,
			modifiers: bits(keys),
		};
		const typed = name === "Enter" ? "\r" : letter && keys.meta !== true ? press.key : undefined;
		await this.page.browser.call("Input.dispatchKeyEvent", {
			type: typed === undefined ? "rawKeyDown" : "keyDown",
			...press,
			...(typed === undefined ? {} : { text: typed }),
		});
		await this.page.browser.call("Input.dispatchKeyEvent", { type: "keyUp", ...press });
		await this.nap(40);
	}
	/** Presses a key with the grid focused, by a press on its empty part. */
	async gridKey(name: string, keys: Keys = {}): Promise<void> {
		await this.js(`document.querySelector("[data-kurowire-stage]").focus()`);
		// The keys are the grid's once the page has drawn that the field one wrote in was left.
		await this.nap(80);
		await this.key(name, keys);
	}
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
}

export interface Desk {
	readonly h: Hands;
	readonly w: World;
	readonly close: () => Promise<void>;
}

/** A page on a grid of its own. */
export async function desk({
	looksOnly = false,
	phone = false,
	models,
}: {
	looksOnly?: boolean;
	phone?: boolean;
	/** More models than the scripted one, by id and name. */
	models?: Readonly<Record<string, string>>;
} = {}): Promise<Desk> {
	const plugin = await pluginCopy();
	const provider = models === undefined ? undefined : await modelsNamed(models);
	const page = await openPage(
		{
			...(provider === undefined
				? { plugins: [plugin, TEST_MODEL_PROVIDER] }
				: { plugins: [plugin], shipped: [provider] }),
			as: looksOnly ? (server, ctx) => person(server, { name: "Mo" }, ctx) : owner,
			viewport: phone ? { width: 390, height: 844, phone } : { width: 1680, height: 980, phone },
			idleMs: 60_000,
		},
		context,
	);
	const w = await world(page.server);
	if (looksOnly) {
		await w.link.root(async (ctx) => {
			const share = withTicks(await ctx.get(Workspace, { workspace: w.home }), "share")!;
			await share.setRole({ party: { kind: "person", person: page.as.person }, role: "viewer" }, ctx);
		}, context);
	}
	const h = new Hands(page);
	await page.open(targetPath([w.pi, w.home], { kind: "thing", workspace: w.home, thing: w.grid }));
	await h.there("[data-kurowire-stage]");
	return {
		h,
		w,
		close: async () => {
			await closePage(page);
			await w.close();
			await rm(plugin, { recursive: true, force: true });
			if (provider !== undefined) {
				await rm(provider, { recursive: true, force: true });
			}
		},
	};
}

/** Waits until `pick` of the grid is `done`. */
export const settled = <K extends "agents" | "sectors" | "cells" | "links" | "pins" | "daemons" | "settings" | "tasks">(
	w: World,
	pick: K,
	done: (value: GridRef["read"][K]["value"]) => boolean,
) =>
	w.as(async ({ read }, ctx) => {
		await until(read[pick] as never, done as never, within(`the ${pick}`, ctx));
		return read[pick].value as GridRef["read"][K]["value"];
	});

export const noErrors = (h: Hands) => assert.deepEqual(h.page.browser.errors, []);
