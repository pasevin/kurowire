// A tinted note and a tinted group as one goes away from them: gentle where words stand on them, strong where one sees no more than
// their surface, and without a jump on the way. Runs with the browser tests: PI_ROAM_BROWSER_TESTS=1 CHROMIUM_BIN=<chromium> npm test.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { setTimeout as nap } from "node:timers/promises";
import { BROWSER_SKIP } from "@earendil-works/pi-roam/v1/testing";
import { KEPT } from "../site/studio/inpage.ts";
import { sure } from "../sure.ts";
import { apart, type Light } from "./colours.ts";
import { type Desk, desk } from "./desk.ts";
import { STAGE } from "./elements.ts";
import { type Hands, noErrors } from "./hands.ts";

const NEARER = 1.05;
const [FURTHEST, NEAREST] = [0.07, 1.4];
const ZOOMS = Array.from(
	{ length: Math.ceil(Math.log(NEAREST / FURTHEST) / Math.log(NEARER)) },
	(_, n) => FURTHEST * NEARER ** n,
);
interface Seen {
	readonly zoom: number;
	readonly step: "near" | "glance" | "name" | "mark";
	readonly wide: number;
	readonly high: number;
	/** Its paper, and the edge of the upper sheet of a group, as the screen shows them. */
	readonly paper: Light;
}
/** `lookAt(name, zooms)`: what card `name` is like in each of `zooms`, one after the other. */
const LOOK = `(() => {
	${KEPT}
	const canvas = new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true });
	const shown = (colour) => { canvas.clearRect(0, 0, 1, 1); canvas.fillStyle = colour; canvas.fillRect(0, 0, 1, 1); return [...canvas.getImageData(0, 0, 1, 1).data].slice(0, 3); };
	const cards = () => [...document.querySelectorAll("${STAGE} :is([data-kurowire-card], [data-kurowire-group])")];
	window.lookAt = async (name, zooms) => {
		const camera = studioKept((one) => typeof one.zoomBy === "function");
		const boxes = studioKept((one) => typeof one.sizeOf === "function");
		const card = cards().find((each) => [each.dataset.kurowireName, each.dataset.kurowireGroupName].includes(name));
		const box = boxes.of(card.dataset.kurowireCard ?? card.dataset.kurowireGroup);
		const seen = [];
		for (const zoom of zooms) {
			camera.jump({ x: box.x + box.w / 2 - camera.size.width / 2 / zoom, y: box.y + box.h / 2 - camera.size.height / 2 / zoom, zoom });
			for (let n = 0; n < 4; n++) await new Promise((done) => requestAnimationFrame(done));
			const { width, height } = card.getBoundingClientRect();
			seen.push({ zoom, step: card.dataset.far ?? "near", wide: width, high: height, paper: shown(getComputedStyle(card).backgroundColor) });
		}
		return seen;
	};
})()`;
/** `glideFar(name)`: what each tinted card but `name` is like in each picture as the view goes off from that, until it rests. */
const GLIDE = `(() => {
	${KEPT}
	const canvas = new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true });
	const shown = (colour) => { canvas.clearRect(0, 0, 1, 1); canvas.fillStyle = colour; canvas.fillRect(0, 0, 1, 1); return [...canvas.getImageData(0, 0, 1, 1).data].slice(0, 3); };
	window.glideFar = async (name) => {
		const camera = studioKept((one) => typeof one.zoomBy === "function");
		const boxes = studioKept((one) => typeof one.sizeOf === "function");
		const all = [...document.querySelectorAll("${STAGE} [data-kurowire-card][data-tint]")];
		const at = (zoom) => {
			const box = boxes.of(all.find((each) => each.dataset.kurowireName === name).dataset.kurowireCard);
			return { x: box.x + box.w / 2 - camera.size.width / 2 / zoom, y: box.y + box.h / 2 - camera.size.height / 2 / zoom, zoom };
		};
		camera.jump(at(1.2));
		await new Promise((done) => setTimeout(done, 700));
		const bare = all.filter((each) => each.matches("[data-bare]"));
		const seen = bare.map(() => []);
		let isOn = true;
		const look = () => { bare.forEach((each, n) => seen[n].push(shown(getComputedStyle(each).backgroundColor))); if (isOn) requestAnimationFrame(look); };
		requestAnimationFrame(look);
		camera.glide(at(0.09), 1700);
		await new Promise((done) => setTimeout(done, 2900));
		isOn = false;
		return seen;
	};
})()`;
const where = ({ wide, high, step, zoom }: Seen) =>
	`${Math.round(wide)} × ${Math.round(high)} (${step}, zoom ${zoom.toFixed(2)})`;

for (const phone of [false, true]) {
	describe(`the tint of a note as one goes away, ${phone ? "on a phone" : "at a desk"}`, {
		skip: BROWSER_SKIP,
	}, () => {
		let d: Desk;
		let h: Hands;
		before(async () => {
			d = await desk({ phone });
			({ h } = d);
			const note = (name: string, x: number, more: object = {}) =>
				d.w.as(({ edit }, ctx) =>
					edit.addNote({ name, text: `# ${name}\n\nWords.`, x, y: 0, w: 300, h: 300, ...more }, ctx),
				);
			await note("Green", 0, { tint: "green" });
			await note("Plain", 400);
			const [one, two] = [await note("One", 1000), await note("Two", 1400)];
			await d.w.as(async ({ edit }, ctx) => {
				const { id } = await edit.groupNotes({ notes: [one.id, two.id], name: "Work", x: 1000, y: 0 }, ctx);
				await edit.tint({ of: [{ id, tint: "violet" }] }, ctx);
			});
			await h.there(`${STAGE} [data-kurowire-group][data-tint]`);
			await nap(500);
			await h.js(LOOK);
		});
		after(() => d?.close());
		const looks = (name: string, zooms: readonly number[]) =>
			h.js<readonly Seen[]>(`lookAt(${JSON.stringify(name)}, ${JSON.stringify(zooms)})`);

		/** That card `name` is gentle where words stand on it, strong where nothing does, and never jumps, in and out. */
		const changesEvenly = async (name: string) => {
			const all = await looks(name, ZOOMS);
			const [far, near] = [sure(all[0]), sure(all.at(-1))];
			const whole = apart(far.paper, near.paper);
			assert.ok(
				far.step === "mark" && near.step === "near" && whole > 0.08,
				`${where(far)}: ${whole.toFixed(3)} apart`,
			);
			/** Of those in which `is` holds, the ones that are further than `most` from `paper`. */
			const off = (is: (one: Seen) => boolean, paper: Light, most: number) =>
				all.filter((one) => is(one) && apart(one.paper, paper) > most).map(where);
			const hasWords = ({ step }: Seen) => step === "near" || step === "glance";
			assert.deepEqual(off(hasWords, near.paper, 0.03 * whole + 0.004), [], "words stand on a strong one");
			const isBare = ({ step, wide }: Seen) => step === "mark" && wide < 46;
			assert.deepEqual(off(isBare, far.paper, 0.01), [], "it is weaker though nothing is on it");
			const jumps = (looked: readonly Seen[]) =>
				looked
					.slice(1)
					.flatMap((now, n) => (apart(now.paper, sure(looked[n]).paper) < 0.2 * whole ? [] : [where(now)]));
			assert.deepEqual(jumps(all), []);
			// The same on the way out.
			assert.deepEqual(jumps(await looks(name, ZOOMS.toReversed())), []);
		};
		it("is gentle near, strong from afar, and changes evenly in between", () => changesEvenly("Green"));
		it("changes as evenly on a group of them", () => changesEvenly("Work"));
		it("is none for a note without one, from anywhere", async () => {
			const all = await looks("Plain", ZOOMS);
			const near = sure(all.at(-1)).paper;
			assert.deepEqual(all.filter(({ paper }) => apart(paper, near) > 0.004).map(where), []);
		});
		it("wrote no error to the page", () => noErrors(h));
		// A phone lays all of them out anew as the view rests, and nothing on the way.
		if (phone) {
			return;
		}
		it("gets stronger on the way on those that only come into view by that, too", async () => {
			for (let n = 0; n < 24; n++) {
				const [x, y] = [(n % 6) * 360 - 900, 1400 + Math.floor(n / 6) * 360];
				await d.w.as(({ edit }, ctx) =>
					edit.addNote({ name: `Far ${n}`, text: "x", x, y, w: 300, h: 300, tint: "blue" }, ctx),
				);
			}
			await h.there(`${STAGE} [data-kurowire-name="Far 23"]`);
			await h.js(GLIDE);
			const all = await h.js<readonly (readonly Light[])[]>(`glideFar("Green")`);
			assert.ok(all.length >= 20, `${all.length} had nothing on them`);
			const steps = all.map((papers) => {
				const whole = apart(sure(papers[0]), sure(papers.at(-1)));
				assert.ok(whole > 0.08, "one didn't change");
				return Math.max(...papers.slice(1).map((paper, n) => apart(paper, sure(papers[n])))) / whole;
			});
			assert.ok(Math.max(...steps) < 0.75, `one changed by ${Math.max(...steps).toFixed(2)} of it at once`);
			await noErrors(h);
		});
	});
}
