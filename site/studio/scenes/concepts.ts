// What each part of the grid is, in a few seconds each.

import { until } from "@earendil-works/pi-roam/v1";
import { sure } from "../../../sure.ts";
import { later } from "../film.ts";
import {
	assign,
	awake,
	card,
	composer,
	edits,
	holdsView,
	item,
	key,
	learns,
	look,
	many,
	prompt,
	put,
	rail,
	report,
	says,
	see,
	sh,
	spawns,
	uplink,
	working,
} from "../kit.ts";
import { clockSays, FOLDED, frames, note, type Short, SMALL, writes } from "./short.ts";

export const CONCEPTS: Readonly<Record<string, Short>> = {
	/** A card is a conversation: one writes, it works, it answers. Its role is in one's own words. */
	"is-agent": {
		frame: SMALL,
		async act(stage) {
			const { film, w, page } = stage;
			const kaito = await put(
				stage,
				"Kaito",
				[sh("npm test -- all:1.1"), "From 41 seconds to 9. Nothing left out."],
				{ role: "Test doctor", x: 0, y: 0, w: 400, h: 244 },
			);
			await frames(stage, SMALL, -8, -8, 0.92);
			await awake(stage);
			await film.record("is-agent", async () => {
				await later(250);
				await film.click(composer("Kaito"), 450);
				await film.type("Make the tests faster.", 24);
				await later(150);
				await page.browser.enter();
				await film.move({ x: 900, y: 420 }, 500);
				await film.hideCursor();
				await film.skipping(() => working(stage));
				await says(kaito, "Nothing left out", w);
				await later(1500);
			});
		},
	},

	/** One agent, and six more around it that it spawned. */
	"is-operator": {
		frame: SMALL,
		async act(stage) {
			const { film, w } = stage;
			const crew = [
				{ name: "Kaito", role: "Builder", title: "The ledger" },
				{ name: "Iris", role: "Reviewer", title: "Every diff" },
				{ name: "Mika", role: "Designer", title: "The invoice" },
				{ name: "Juno", role: "Builder", title: "Refunds" },
				{ name: "Vera", role: "Security", title: "Card data" },
				{ name: "Dex", role: "Tester", title: "Paid twice" },
			];
			const spawned = (from: number) =>
				spawns(...crew.slice(from, from + 2).map(({ name, role }) => ({ name, role })));
			const jobs = crew.map(({ name, title }) => ({ to: name, title, details: "Your part of it." }));
			const nova = await put(
				stage,
				"Nova",
				[
					spawned(0),
					spawned(2),
					spawned(4),
					// Until each of them has its words.
					sh("sleep 2"),
					assign(jobs),
					"Six are on it.",
				],
				{ role: "Operator", operator: true, x: 0, y: 0, w: 440, h: 400 },
			);
			await frames(stage, SMALL, -677, -360, 0.214);
			await awake(stage);
			await film.record("is-operator", async () => {
				await later(500);
				await prompt(w, nova, "Put a crew together for the billing rewrite.");
				const taught = learns(
					stage,
					Object.fromEntries(crew.map(({ name }) => [name, [sh(`npm test -- ${name.toLowerCase()}:9`), "Done."]])),
				);
				await film.skipping(() => see(stage, `${many("[data-kurowire-card]")} >= 2`));
				await see(stage, `${many("[data-kurowire-card]")} === 7`);
				await taught;
				await later(500);
				await film.skipping(() => see(stage, `${many("svg g[data-flowing]")} >= 6`));
				await later(1900);
			});
		},
	},

	/** A line drawn by hand; a task goes out on it, and the answer comes back. */
	"is-uplink": {
		frame: SMALL,
		async act(stage) {
			const { film, w } = stage;
			const size = { w: 350, h: 260 };
			const kaito = await put(
				stage,
				"Kaito",
				[assign([{ to: "Iris", title: "Review it", details: "Read src/seats." }]), "Iris is on it.", "Reviewed."],
				{ role: "Builder", x: 0, y: 0, ...size },
			);
			await put(stage, "Iris", [sh("npm test -- review:1.5"), "No findings."], {
				role: "Reviewer",
				x: 540,
				y: 250,
				...size,
			});
			await frames(stage, SMALL, -12, -30, 0.42);
			await awake(stage);
			await film.record("is-uplink", async () => {
				await later(250);
				const [from, to] = [await film.middle(card("Kaito")), await film.middle(card("Iris"))];
				await film.move({ x: from.x + 30, y: from.y }, 350);
				await later(120);
				await film.drag(
					await film.middle(`${card("Kaito")} [data-kurowire-port="right"]`),
					[{ x: to.x - 30, y: to.y }],
					700,
					120,
				);
				await see(stage, `${many("[data-kurowire-link]")} === 1`);
				await film.hideCursor();
				await prompt(w, kaito, "Have it reviewed.");
				await film.skipping(() => see(stage, `${many("svg g[data-flowing]")} >= 1`));
				await says(kaito, "Reviewed", w);
				await later(1300);
			});
		},
	},

	/** Agents who share a task out among themselves: a light runs along the line between them. */
	"is-cell": {
		frame: SMALL,
		async act(stage) {
			const { film, w } = stage;
			const { id: cell } = await edits(stage, (edit, ctx) =>
				edit.makeCell({ name: "Checkout", hue: "violet", members: [], x: 0, y: 0 }, ctx),
			);
			const dex = await put(
				stage,
				"Dex",
				[
					assign(
						[
							{ to: "Kaito", title: "Total the cart once", details: "x" },
							{ to: "Iris", title: "Compare 500 carts", details: "x" },
						],
						true,
					),
					"Both are on it.",
					"Fast again.",
				],
				{ role: "Debugger", cell },
			);
			await put(stage, "Kaito", [sh("npm test -- totals:1.5"), "Done."], { role: "Builder", cell });
			await put(stage, "Iris", [sh("npm test -- carts:2.3"), "They agree."], { role: "Reviewer", cell });
			await frames(stage, SMALL, -58, -15, 0.84, "[data-kurowire-cell]");
			await awake(stage);
			await film.record("is-cell", async () => {
				await later(400);
				await prompt(w, dex, "Find out why checkout is slow");
				await film.skipping(() => see(stage, `${many('[data-kurowire-member][data-tone="working"]')} >= 2`));
				await says(dex, "Fast again", w);
				await later(1300);
			});
		},
	},

	/** Two features at a time, each on a branch of its own, and how far each is. */
	"is-sector": {
		frame: { width: 432, height: 270, left: 64, top: 82, wide: 768 },
		async act(stage) {
			const { film, w } = stage;
			const features = [
				{ name: "Refunds", agent: "Juno", seconds: 0.9, done: "One press, whole order" },
				{ name: "Gift cards", agent: "Orin", seconds: 1.7, done: "Work at checkout" },
			];
			const nova = await put(
				stage,
				"Nova",
				[
					assign(
						features.map(({ name, agent }) => ({
							to: agent,
							title: name,
							details: "Commit when the tests pass.",
						})),
						true,
					),
					"Two are on it, each on a branch of its own.",
					"Both are ready to merge.",
				],
				{ role: "Operator", operator: true, x: 0, y: 0, w: 370, h: 470 },
			);
			for (const { name, agent, seconds, done } of features) {
				const sector = await edits(stage, (edit, ctx) => edit.openSector({ name }, ctx));
				const file = name.toLowerCase().replace(" ", "-");
				const id = await w.add(
					agent,
					[
						report(`Building ${name.toLowerCase()}`, "working", 0.3),
						sh(`npm test -- ${file}:${seconds}`),
						report("Tests pass, committing", "working", 0.8),
						sh(
							`echo "export {};" > src/${file}.js && git add -A && git commit -qm "${name}" && npm test -- all:0.7`,
						),
						report(done, "review", 1),
						`${done}.`,
					],
					{ role: "Builder", sector: sector.id, x: 0, y: 0 },
				);
				await uplink(stage, [nova, id]);
			}
			await rail(stage, false);
			await look(stage, -36, -112, 0.42);
			await awake(stage);
			await film.record("is-sector", async () => {
				await later(300);
				await prompt(w, nova, "Refunds and gift cards, please.");
				await film.skipping(() => see(stage, `${many("[data-kurowire-progress]")} >= 1`));
				await says(nova, "ready to merge", w);
				await later(1500);
			});
		},
	},

	/** An agent and a person write in one note, each with a caret of their own. */
	"is-note": {
		frame: SMALL,
		async act(stage) {
			const { film, w, page } = stage;
			const tasks = await note(stage, "Tasks", "- [x] Seat map\n- [ ] Refunds\n- [ ] Seven languages\n", {
				x: 0,
				y: 0,
				w: 368,
				h: 224,
			});
			const kaito = await put(
				stage,
				"Kaito",
				[writes(tasks.document, ["- [ ] Refunds", "- [x] Refunds"]), "Done."],
				{ role: "Builder", x: 1000, y: 0 },
			);
			await frames(stage, SMALL, -8, -8, 1);
			await awake(stage);
			const mine = `[data-kurowire-card="${tasks.id}"]`;
			await film.click(`${mine} [data-markdown-documents-edit]`, 200);
			await see(stage, `document.querySelector('${mine} [data-text-editor]') !== null`);
			await later(600);
			await film.record("is-note", async () => {
				await later(300);
				// Into its last line: the text reaches further down than the card does.
				const { x, y } = await film.middle(`${mine} header`);
				await film.click({ x: x + 40, y: y + 124 }, 350);
				const down = { key: "ArrowDown", code: "ArrowDown", modifiers: 4, windowsVirtualKeyCode: 40 };
				await page.browser.call("Input.dispatchKeyEvent", { type: "keyDown", ...down });
				await page.browser.call("Input.dispatchKeyEvent", { type: "keyUp", ...down });
				await film.move({ x: x + 60, y: y + 190 }, 300);
				await film.hideCursor();
				await film.type("- [ ] Tickets as", 42);
				await prompt(w, kaito, "Refunds are in.");
				await film.type(" a present", 90);
				await film.skipping(() => says(kaito, "Done", w));
				await later(1700);
			});
		},
	},

	/** Its picture pressed, and the crew is there. */
	"is-protocol": {
		frame: { ...SMALL, left: 756, top: 312 },
		async act(stage) {
			const { film, page } = stage;
			await see(stage, `${many("[data-kurowire-start]")} === 4`);
			await holdsView(stage);
			await key(stage, "b", "KeyB", 0, 66);
			await see(stage, `${many("[data-kurowire-protocol]")} === 8`);
			await later(700);
			await film.record("is-protocol", async () => {
				await later(500);
				await film.click('[data-kurowire-protocol="Second opinions"]', 600);
				await film.skipping(async () => {
					await see(stage, `${many("[data-kurowire-card]")} === 4`);
					// The grid goes to what is new by itself, first.
					await later(1100);
					const zoom = 0.195;
					const { x, y } = await stage.w.agent("Echo");
					const at = { x: x + 210 - (756 + 192 - FOLDED) / zoom, y: y + 570 - (312 + 120 - 40) / zoom, zoom };
					await page.browser.evaluate(`studioView.at(${JSON.stringify(at)}, "far")`);
					await film.hideCursor();
					await later(1500);
				}, 0.05);
				await later(1900);
			});
		},
	},

	/** A prompt with a clock: written once, and at two in the morning it is there by itself. */
	"is-daemon": {
		frame: { width: 432, height: 270, left: 408, top: 272, wide: 768 },
		async act(stage) {
			const { film, page, w } = stage;
			const frame = { ...SMALL, left: 408, top: 272 };
			const wren = await put(stage, "Wren", [sh("npm test -- shop:0.9"), "All is well. 212 orders, none stuck."], {
				role: "Watch",
				x: 0,
				y: 0,
				w: 424,
				h: 262,
			});
			await frames(stage, frame, -8, -8, 0.98);
			await awake(stage);
			await film.click("[data-kurowire-more]", 200);
			await page.browser.evaluate(`${item("Daemons")}.click()`);
			await see(stage, `${many('[data-kurowire-dialog="daemons"]')} === 1`);
			const dialog = '[data-kurowire-dialog="daemons"]';
			for (const each of ["Sat", "Sun"]) {
				await page.browser.evaluate(
					`[...document.querySelectorAll('${dialog} button')].find((one) => one.textContent === "${each}").dataset.film = "${each}"`,
				);
			}
			await clockSays(stage, "02:00");
			await later(500);
			await film.record("is-daemon", async () => {
				await later(200);
				await film.click(`${dialog} textarea`, 350);
				await film.type("Look at the shop.", 28);
				await film.click('[data-film="Sat"]', 400);
				await film.click('[data-film="Sun"]', 220);
				await film.click(`${dialog} input[type="time"]`, 350);
				await page.browser.evaluate(`(() => {
					const field = document.querySelector('${dialog} input[type="time"]');
					Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(field, "02:00");
					field.dispatchEvent(new Event("input", { bubbles: true }));
				})()`);
				await later(350);
				await film.click(`${dialog} [data-kurowire-submit]`, 450);
				await film.skipping(async () => {
					const [daemon] = await w.as(async ({ read }, ctx) =>
						until(read.daemons, (all) => all.length === 1, ctx),
					);
					await page.browser.escape();
					await see(stage, `${many(dialog)} === 0`);
					await film.hideCursor();
					await later(900);
					await edits(stage, (edit, ctx) => edit.runDaemon({ id: sure(daemon).id }, ctx));
					await see(stage, `/Look at the shop/.test(document.querySelector('${card("Wren")}').textContent)`);
				}, 0.1);
				await says(wren, "none stuck", w);
				await later(1700);
			});
		},
	},
};
