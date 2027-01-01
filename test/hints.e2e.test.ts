// What a phone shows the first time: what the fingers can do. Runs with the browser tests:
// PI_ROAM_BROWSER_TESTS=1 CHROMIUM_BIN=<chromium> npm test
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { setTimeout as nap } from "node:timers/promises";
import { SIGN_IN_STORAGE, until } from "@earendil-works/pi-roam/v1";
import { MyPreferences } from "@earendil-works/pi-roam/v1/preferences";
import { BROWSER_SKIP, within } from "@earendil-works/pi-roam/v1/testing";
import { SeenHints } from "../phone/seen-hints.ts";
import { type Desk, desk } from "./desk.ts";
import { type Hands, noErrors } from "./hands.ts";

const onMap = (name: string) => `[data-kurowire-stage] [data-kurowire-name="${name}"]`;
const HINT = "[data-kurowire-hint]";
const NAME = '[data-kurowire-bar] [data-place="0"] strong';
/** Longer than it takes until a hint comes where nobody touches anything. */
const LATE = 4000;

describe("the hints of a phone", { skip: BROWSER_SKIP }, () => {
	let d: Desk;
	let h: Hands;
	/** Whether finger `n` of light is down, the first or the second. */
	const isDown = (n: number) => `Number(document.querySelectorAll('${HINT} i')[${n}]?.style.opacity) > 0.9`;
	/** Until Pi keeps `hints` for who looks, in this order. */
	const kept = (...hints: string[]) =>
		d.w.as(async (_grid, ctx) => {
			const { current } = await ctx.get(MyPreferences, { key: SeenHints.name });
			await until(current, ({ value }) => JSON.stringify(value) === JSON.stringify(hints), within("the hints", ctx));
		});
	/**
	 * As a phone's browser does with a page that stands in another one, once it is quit: nothing is left but who one is, and what
	 * `verify coverage` counts there.
	 */
	const forgets = async () => {
		const stays = JSON.stringify([SIGN_IN_STORAGE, "kurowire-ran"]);
		await h.js(
			`for (const key of Object.keys(localStorage)) if (!${stays}.includes(key)) localStorage.removeItem(key)`,
		);
		await h.page.browser.reload();
	};

	before(async () => {
		d = await desk({ phone: true, hints: true });
		({ h } = d);
		await d.w.add("Ann", ["Here."], { x: 0, y: 0 });
		await d.w.add("Bob", ["Here."], { x: 520, y: 0 });
		await h.there(onMap("Bob"));
	});
	after(() => d?.close());

	it("shows one finger for a swipe, though the two of the hint before were broken off, and none of it again", async () => {
		await h.there('[data-kurowire-hint="move"]');
		await h.see(isDown(1));
		await h.tap(await h.at(onMap("Ann")));
		await h.says(NAME, "Ann");
		await h.there('[data-kurowire-hint="swipe"]');
		await h.says(HINT, "Swipe: Bob is next");
		await h.see(isDown(0));
		assert.equal(await h.js(isDown(1)), false, "the second finger");
		await h.shot("phone-hint-swipe");
		await h.swipe({ x: 320, y: 500 }, { x: -260 }, 10, true);
		await h.says(NAME, "Bob");
		await h.gone(HINT);
		await h.swipe({ x: 60, y: 500 }, { x: 260 }, 10, true);
		await h.says(NAME, "Ann");
		await nap(LATE);
		assert.equal(await h.has(HINT), false, "one who swiped is told again");
		await noErrors(h);
	});
	it("shows none a second time once the browser has forgotten all, also not one that a touch broke off", async () => {
		await kept("move", "swipe");
		await forgets();
		await h.says(NAME, "Ann");
		await nap(LATE);
		assert.equal(await h.has(HINT), false, "the swipe is shown again");
		// The one that hasn't come yet still does: on the map it would be the first one again, had that been forgotten.
		await h.tap(await h.at("[data-kurowire-back]"));
		await h.there('[data-kurowire-hint="hold"]');
		// Under the two cards, where nothing is.
		await h.tap({ x: 195, y: 640 });
		await h.gone(HINT);
		assert.equal(await h.has("[data-kurowire-back]"), false, "the touch opened a card");
		await kept("move", "swipe", "hold");
		await forgets();
		await h.there(onMap("Ann"));
		await nap(LATE);
		assert.equal(await h.has(HINT), false, "one on the map is shown again");
		await noErrors(h);
	});
});
