// Pictures of a phone's grid in each look: from the map into cards and their sheets. It is called as `themes.ts` is.

import { setTimeout as nap } from "node:timers/promises";
import { MyPreferences } from "@earendil-works/pi-roam/v1/preferences";
import { SeenHints } from "../../../../phone/seen-hints.ts";
import { addressOf, desk } from "../../../../test/desk.ts";
import { text, type What } from "../../../../test/elements.ts";
import { asked } from "./asked.ts";
import { Camera } from "./contact.ts";
import { harbour } from "./harbour.ts";
import { type State, walk } from "./walk.ts";

const [proof = ".", ...ids] = process.argv.slice(2);

/** What Pi has inside Radius's page on a phone, as it is opened most, and what a keyboard leaves of it. */
const [WIDE, HIGH, OVER_KEYS] = [440, 735, 420];
const HERE = "[data-kurowire-page]:not([inert])";
const sheet = (name: string) => `[data-kurowire-sheet][data-kurowire-dialog="${name}"]`;
const onMap = (name: string) => `[data-kurowire-stage] [data-kurowire-name="${name}"]`;
/** So long a sheet or a card takes to stand, and a finger to have held one. */
const [STANDS, HELD] = [900, 560];

const { h, w, close } = await desk({ phone: true });
const size = (height: number) => h.page.browser.size({ width: WIDE, height, phone: true });
await size(HIGH);
await harbour(w);
await h.there(`${onMap("Rafa")}[data-tone="failed"]`);
await h.there(`${onMap("Lune")}[data-tone="needs"]`);
await h.js(`for (const key of Object.keys(localStorage)) if (key.includes(".camera.")) localStorage.removeItem(key)`);
await h.page.browser.reload();
await h.there(onMap("Rafa"));

const camera = new Camera(h, proof);
const tap = async (what: What) => h.tap(await h.at(what));
const button = (within: string, words: string) => text(`${within} button`, words);
const back = async () => {
	await h.js("history.back()");
	await nap(STANDS);
};
const more = async () => {
	await tap('[aria-label="Everything else"]');
	await h.there(sheet("more"));
	await nap(STANDS);
};
/** Into a card, by the list of who is here: it is there wherever the map is. */
const enters = async (name: string) => {
	await nap(STANDS);
	await tap("[data-kurowire-sector-name]");
	await tap('[data-kurowire-where="here"]');
	const its = button(sheet("where"), name);
	await h.reach(its);
	await tap(its);
	await h.there(HERE);
	await nap(2 * STANDS);
};
const middle = async (name: string) => {
	const { left, top, width, height } = await h.box(onMap(name));
	return { x: left + width / 2, y: top + height / 2 };
};
/** Holds a card, and has it in the hand over another. */
const lifts = async (name: string, over: string) => {
	const [from, to] = [await middle(name), await middle(over)];
	await h.fingers("touchStart", from);
	await nap(HELD);
	for (let step = 1; step <= 8; step++) {
		await h.fingers("touchMove", {
			x: from.x + ((to.x - from.x) * step) / 8,
			y: from.y + ((to.y - from.y) * step) / 8,
		});
	}
	await nap(STANDS);
};
/** Moves two fingers apart from `from` pixels to `to`. */
const pinches = async (from: number, to: number) => {
	const at = (apart: number) =>
		[
			{ x: WIDE / 2 - apart / 2, y: HIGH / 2 },
			{ x: WIDE / 2 + apart / 2, y: HIGH / 2 },
		] as const;
	await h.fingers("touchStart", ...at(from));
	await h.spread(at(from), at(to));
	await h.fingers("touchEnd");
	await nap(STANDS);
};
/** Taps twice below a card, where nothing is: it is as wide as the screen then. */
const nears = async (name: string) => {
	const { left, bottom, width } = await h.box(onMap(name));
	const below = { x: left + width / 2, y: bottom + 12 };
	await h.tap(below);
	await nap(120);
	await h.tap(below);
	await nap(STANDS);
};
const all = async () => {
	await more();
	await tap("[data-kurowire-fit]");
	await nap(STANDS);
};

const STATES: readonly State[] = [
	{ name: "map" },
	{ name: "inside", go: () => enters("Pia") },
	{
		name: "write",
		go: async () => {
			await tap(`${HERE} [data-composer-field] [contenteditable]`);
			await size(OVER_KEYS);
			await h.write("Say it in fewer words");
			await nap(STANDS);
		},
		leave: async () => {
			await h.js("document.activeElement.blur()");
			await size(HIGH);
			await nap(STANDS);
			await back();
		},
	},
	{ name: "said", go: () => enters("Mira") },
	{ name: "said-open", go: () => tap(`${HERE} [data-kurowire-line]`), leave: back },
	{ name: "at-work", go: () => enters("Tomas") },
	{ name: "plan", go: () => tap(`${HERE} [data-kurowire-plan="goes"]`), leave: back },
	{ name: "uplinks", go: () => tap("[data-kurowire-about]").then(() => tap(button(sheet("card"), "Uplinks"))) },
	{ name: "menu", go: () => back().then(() => tap("[data-kurowire-about]")), leave: () => back().then(back) },
	{
		name: "question",
		go: async () => {
			await tap("[data-kurowire-next]");
			await nap(2 * STANDS);
			await tap(`${HERE} [data-kurowire-choice="Amber, with the minutes"]`);
		},
		leave: back,
	},
	{ name: "new", go: () => tap('[aria-label="Something new"]').then(() => nap(STANDS)), leave: back },
	{ name: "more", go: more, leave: back, anew: true },
	{
		name: "settings",
		go: () =>
			more()
				.then(() => tap("[data-kurowire-settings]"))
				.then(() => nap(STANDS)),
	},
	{
		name: "look",
		go: () => tap(button(sheet("settings"), "Look")).then(() => nap(STANDS)),
		leave: () => back().then(back),
	},
	{ name: "sectors", go: () => tap("[data-kurowire-sector-name]").then(() => nap(STANDS)) },
	{ name: "here", go: () => tap('[data-kurowire-where="here"]').then(() => nap(STANDS)), leave: back },
	{ name: "note", go: () => enters("Roadmap") },
	{
		name: "note-write",
		go: async () => {
			await tap(`${HERE} [data-markdown-documents-edit]`);
			await size(OVER_KEYS);
			await nap(STANDS);
		},
		leave: async () => {
			await size(HIGH);
			await nap(STANDS);
			await back();
		},
	},
	{ name: "cell", go: () => enters("Night watch"), leave: back },
	{ name: "group", go: () => enters("Research"), leave: back },
	{
		name: "in-hand",
		go: () =>
			enters("The constitution")
				.then(back)
				.then(() => lifts("The constitution", "How to help")),
	},
	{
		name: "message",
		go: () => h.fingers("touchEnd").then(() => nap(STANDS)),
		leave: () => tap(button("[data-kurowire-said]", "Undo")).then(() => nap(STANDS)),
	},
	{
		name: "picking",
		go: async () => {
			await more();
			await tap("[data-kurowire-pick]");
			await nap(STANDS);
			await tap(onMap("How to help"));
			await tap(onMap("The constitution"));
		},
		leave: () => tap('[aria-label="Stop picking"]'),
	},
	{ name: "all", go: all },
	{ name: "far", go: () => pinches(320, 60).then(() => pinches(320, 60)), leave: all },
	{
		name: "near",
		go: () =>
			enters("Pia")
				.then(back)
				.then(() => nears("Pia")),
		leave: all,
	},
	{
		name: "hint",
		anew: true,
		go: async () => {
			// Pi keeps it for the person, and the page a copy, which it tells Pi again for as long as it is there.
			await h.js(`localStorage.removeItem("pasevin.kurowire.hints")`);
			await h.page.browser.call("Page.navigate", { url: "about:blank" });
			await w.as(async (_grid, ctx) =>
				(await ctx.get(MyPreferences, { key: SeenHints.name })).set({ version: SeenHints.version, value: [] }, ctx),
			);
			await h.page.open(addressOf(w));
			await h.there('[data-kurowire-hint="move"]');
		},
		leave: () => h.js(`localStorage.setItem("pasevin.kurowire.hints", '["move","swipe","hold"]')`),
	},
	{
		name: "empty",
		go: async () => {
			await h.page.browser.reload();
			await h.there(onMap("Rafa"));
			await nap(2 * STANDS);
			await tap("[data-kurowire-sector-name]");
			await tap(button(sheet("where"), "Harbour lights"));
			await nap(2 * STANDS);
		},
	},
];

await walk({ what: "phone", states: STATES, looks: asked(ids) }, camera, async () => {
	await h.fingers("touchEnd").catch(() => undefined);
	await size(HIGH);
	await h.page.browser.reload();
	await h.there("[data-kurowire-stage]");
	await nap(2 * STANDS);
	if (await h.has("[data-kurowire-page]")) {
		await back();
	}
});
await camera.sheets("phone", { wide: WIDE, across: 7 });
await close();
process.exit();
