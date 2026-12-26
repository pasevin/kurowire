// The short films beside the words of the page: what each part of the grid is (`is-…`), and four ideas (`idea-…`). Each
// takes a few seconds and ends on the picture that stands there while it doesn't play.
//
//   STUDIO_SCALE=2, so that what is small on the page is sharp.
import { BACKGROUND_CONTEXT as context, until, withTicks } from "@earendil-works/pi-roam/v1";
import { DocumentKind } from "@earendil-works/pi-roam/v1/markdown-documents";
import { callAnswer } from "@earendil-works/pi-roam/v1/testing";
import { script } from "../../test/kit.ts";
import { type Frame, later } from "./film.ts";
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
	type Stage,
	says,
	see,
	sh,
	spawns,
	uplink,
	working,
} from "./kit.ts";

/** Out of the middle of the page, where nothing of Pi's or the grid's own stands over the cards. */
const SMALL: Frame = { width: 384, height: 240, left: 480, top: 200, wide: 768 };
const LARGE: Frame = { width: 800, height: 500, left: 300, top: 120, wide: 1280 };
/** With the list of sectors at its left. */
const LISTED: Frame = { width: 800, height: 500, left: 64, top: 40, wide: 1280 };
/** Where the grid begins on the page: beside the folded list of sectors. */
const FOLDED = 120;

/** Shows the grid with its point `x`, `y` in the corner of the picture. */
const frames = (stage: Stage, { left, top }: Frame, x: number, y: number, zoom: number, shown?: string) =>
	look(stage, x - (left - FOLDED) / zoom, y - (top - 40) / zoom, zoom, "core", shown);

/** An agent writes in a document, as it does it by itself: in Pi's code mode. */
const writes = (document: string, ...edits: readonly (readonly [old: string, words: string])[]) =>
	script(
		`await tools.pi__markdown_documents__document__edit(${JSON.stringify({
			document,
			edits: edits.map(([old, words]) => ({ old, new: words })),
		})});`,
	);
/** Puts a note on the grid; its card's id and its document's. */
async function note(
	stage: Stage,
	name: string,
	text: string,
	box: { readonly x: number; readonly y: number; readonly w: number; readonly h: number },
) {
	const { id, thing } = await edits(stage, (edit, ctx) => edit.addNote({ name, text }, ctx));
	await edits(stage, (edit, ctx) => edit.place({ boxes: [{ id, ...box }] }, ctx));
	return { id, document: thing as string };
}
/** Has every message say it is `time`: a night passes in a second here. */
const clockSays = ({ page }: Stage, time: string) =>
	page.browser.evaluate(`(() => {
		const { get } = Object.getOwnPropertyDescriptor(Intl.DateTimeFormat.prototype, "format");
		Object.defineProperty(Intl.DateTimeFormat.prototype, "format", {
			get() {
				const { hour, year } = this.resolvedOptions();
				return hour !== undefined && year === undefined ? () => "${time}" : get.call(this);
			},
		});
		Date.prototype.toLocaleTimeString = () => "${time}";
	})()`);

/** Once document `id` says `words`. */
const written = ({ w }: Stage, id: string, words: RegExp) =>
	w.link.root(async (ctx) => {
		const document = await ctx.get(DocumentKind.contract, { workspace: w.home, thing: id as never });
		while (!words.test((await withTicks(document, "read")!.readText({}, ctx)).markdown)) {
			await later(50);
		}
	}, context);

interface Short {
	readonly frame: Frame;
	readonly act: (stage: Stage) => Promise<void>;
}

export const SHORT: Readonly<Record<string, Short>> = {
	/** A card is a conversation: one writes, it works, it answers. Its role is in one's own words. */
	"is-agent": {
		frame: SMALL,
		async act(stage) {
			const { film, w, page } = stage;
			const kaito = await put(
				stage,
				"Kaito",
				[sh("npm test -- all:1.1"), "From 41 seconds to 9. Nothing left out."],
				{
					...{ role: "Test doctor", x: 0, y: 0, w: 400, h: 244 },
				},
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
				await says(kaito, /Nothing left out/, w);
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
				...{ role: "Reviewer", x: 540, y: 250, ...size },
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
				await says(kaito, /Reviewed/, w);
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
				await says(dex, /Fast again/, w);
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
				await says(nova, /ready to merge/, w);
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
				...{ x: 0, y: 0, w: 368, h: 224 },
			});
			const kaito = await put(
				stage,
				"Kaito",
				[writes(tasks.document, ["- [ ] Refunds", "- [x] Refunds"]), "Done."],
				{
					...{ role: "Builder", x: 1000, y: 0 },
				},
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
				await film.skipping(() => says(kaito, /Done/, w));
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
				...{ role: "Watch", x: 0, y: 0, w: 424, h: 262 },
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
					await edits(stage, (edit, ctx) => edit.runDaemon({ id: daemon!.id }, ctx));
					await see(stage, `/Look at the shop/.test(document.querySelector('${card("Wren")}').textContent)`);
				}, 0.1);
				await says(wren, /none stuck/, w);
				await later(1700);
			});
		},
	},

	/** The same task done twice, in two worktrees, and what each came to side by side. */
	"idea-attempts": {
		frame: LISTED,
		async act(stage) {
			const { film, w, page } = stage;
			const tries = [
				{ name: "Attempt 1", agent: "Kaito", file: "index", seconds: 1.1, done: "12 lines, 40 ms" },
				{ name: "Attempt 2", agent: "Mika", file: "cache", seconds: 2, done: "160 lines, 4 ms" },
			];
			const rook = await put(
				stage,
				"Rook",
				[
					// One after the other: they stand in the list as they were opened.
					...tries.map(({ name }) => callAnswer("open_sector", { name })),
					sh("sleep 3"),
					assign(
						tries.map(({ agent }) => ({ to: agent, title: "Make search faster", details: "However you like." })),
						true,
					),
					"Kaito and Mika have the same task. Neither knows of the other.",
					"Both pass all 24 tests.\n\n- Attempt 1 adds an index: 12 lines, 40 ms.\n- Attempt 2 adds a cache: 160 lines, 4 ms, and it can go stale.\n\nWhich one do you keep?",
				],
				{ role: "Judge", operator: true, x: 0, y: 0, w: 500, h: 452 },
			);
			await rail(stage, false);
			await look(stage, -26, -24, 1);
			await awake(stage);
			await film.record("idea-attempts", async () => {
				await later(300);
				await film.click(composer("Rook"), 500);
				await film.type("Make search faster. Try it twice.", 20);
				await later(150);
				await page.browser.enter();
				await film.move({ x: 1100, y: 660 }, 600);
				await film.hideCursor();
				await film.skipping(() => see(stage, `${many("[data-kurowire-show-sector]")} === 3`));
				await film.skipping(async () => {
					const sectors = await w.as(async ({ read }, ctx) =>
						until(read.sectors, (all) => all.length === 3 && all.every((each) => each.state === "ready"), ctx),
					);
					for (const { name, agent, file, seconds, done } of tries) {
						const id = await w.add(
							agent,
							[
								report("Making search faster", "working", 0.3),
								sh(`npm test -- ${file}:${seconds}`),
								report("Tests pass, committing", "working", 0.85),
								sh(
									`echo "export {};" > src/${file}.js && git add -A && git commit -qm "${name}" && npm test -- all:0.6`,
								),
								report(done, "review", 1),
								`${done}.`,
							],
							{ role: "Builder", sector: sectors.find((each) => each.name === name)!.id, x: 0, y: 0 },
						);
						await uplink(stage, [rook, id]);
					}
					await see(stage, `${many("[data-kurowire-progress]")} >= 2`);
				}, 0.6);
				await says(rook, /do you keep/, w);
				await later(2900);
			});
		},
	},

	/** One question to three agents who don't hear each other, and a fourth who shows where they differ. */
	"idea-opinions": {
		frame: LARGE,
		async act(stage) {
			const { film, w, page } = stage;
			const echo = await put(
				stage,
				"Echo",
				[
					assign(
						["Haru", "Zuri", "Onyx"].map((to) => ({
							to,
							title: "Postgres or SQLite?",
							details: "For one server, 200 orders a day.",
						})),
						true,
					),
					"All three have the question, in the same words.",
					"Two say SQLite, one says Postgres.\n\n- They agree that 200 orders a day is little for either.\n- They differ on whether there will be a second server.\n\nIf you plan one, take Postgres. If not, SQLite is one file.",
				],
				{ role: "Moderator", x: 480, y: 0, w: 480, h: 440 },
			);
			const answers = [
				["Haru", "SQLite. One file, no server to look after.", 1.4],
				["Zuri", "Postgres. A second server will come.", 2.6],
				["Onyx", "SQLite. 200 orders a day is nothing.", 2],
			] as const;
			for (const [n, [name, words, seconds]] of answers.entries()) {
				const id = await put(stage, name, [sh(`npm test -- ${name.toLowerCase()}:${seconds}`), words], {
					...{ role: "Adviser", x: n * 510, y: 600, w: 420, h: 340 },
				});
				await uplink(stage, [echo, id]);
			}
			await frames(stage, LARGE, 300, -34, 0.94);
			await awake(stage);
			await film.record("idea-opinions", async () => {
				await later(300);
				await film.click(composer("Echo"), 500);
				await film.type("Postgres or SQLite?", 28);
				await later(150);
				await page.browser.enter();
				await film.hideCursor();
				await film.skipping(() => see(stage, `${many("svg g[data-flowing]")} === 3`));
				// Out to all four, around the middle of the picture's upper edge.
				film.at = { x: 300 + 400, y: 120 + 20 };
				await film.zoom(0.5, 1100);
				await film.skipping(() => says(echo, /one file/, w), 2.6);
				await later(700);
				await film.zoom(2, 1000);
				await later(2700);
			});
		},
	},

	/** Woken by a daemon each night, an agent looks after the shop and writes down what changed. */
	"idea-watch": {
		frame: LARGE,
		async act(stage) {
			const { film, w } = stage;
			const log = await note(stage, "Log", "# Log\n\n", { x: 400, y: 0, w: 390, h: 472 });
			const nights = [
				{ day: "Monday", line: "3 orders were stuck. Freed them.", says: "Three orders were stuck. They are out." },
				{
					day: "Tuesday",
					line: "disk at 91%. Deleted old logs.",
					says: "The disk was filling up. It is at 60% now.",
				},
				{
					day: "Wednesday",
					line: "a card was charged twice. Refunded.",
					says: "One card was charged twice. I sent it back.",
				},
			];
			const sable = await put(
				stage,
				"Sable",
				nights.flatMap(({ day, line, says: words }) => [
					sh("npm test -- shop:0.3"),
					script(
						`const document = ${JSON.stringify(log.document)}; const { markdown } = await tools.pi__markdown_documents__document__read({ document }); await tools.pi__markdown_documents__document__write({ document, markdown: markdown.trimEnd() + ${JSON.stringify(`\n\n${day}: ${line}\n`)} });`,
					),
					words,
				]),
				{ role: "Watch", x: 0, y: 0, w: 380, h: 472 },
			);
			await uplink(stage, [sable, log.id]);
			const { id } = await edits(stage, (edit, ctx) =>
				edit.putDaemon(
					{
						name: "Every night",
						prompt: "Look at the shop.",
						to: sable,
						rule: { kind: "weekly", days: [0, 1, 2, 3, 4, 5, 6], at: "02:00" },
					},
					ctx,
				),
			);
			await frames(stage, LARGE, -5, -14, 1);
			await clockSays(stage, "02:00");
			await awake(stage);
			await film.record("idea-watch", async () => {
				await later(500);
				for (const { day, says: words } of nights) {
					await edits(stage, (edit, ctx) => edit.runDaemon({ id }, ctx));
					await film.skipping(() => working(stage), 0.1);
					await film.skipping(() => written(stage, log.document, new RegExp(day)), 0.5);
					await says(sable, new RegExp(words.slice(0, 20)), w);
					await later(850);
				}
				await later(1600);
			});
		},
	},

	/** A draft that a writer, an editor and a fact checker work on: what one of them finds is changed in it. */
	"idea-room": {
		frame: LARGE,
		async act(stage) {
			const { film, w } = stage;
			const draft = await note(stage, "Draft", "# Opening night\n", { x: 390, y: 0, w: 400, h: 472 });
			const { id: room } = await edits(stage, (edit, ctx) =>
				edit.makeCell(
					{
						...{ name: "Writers", hue: "amber", members: [], x: 10, y: 60 },
						goal: "One text: written, checked and cut.",
						notes: [draft.id],
					},
					ctx,
				),
			);
			const [open, end] = ["It was a truly unforgettable evening. ", " The map filled up like a starry sky."];
			const text = `${open}All 2,304 seats were gone in nine minutes, and nobody got one twice. The first ticket went to a woman in Tallinn, who had waited since six in the morning.${end}`;
			const jobs = [
				{ to: "Wren", title: "Check the numbers", details: "Every one of them." },
				{ to: "Lyra", title: "Make it shorter", details: "Cut what says nothing." },
			];
			const quill = await put(
				stage,
				"Quill",
				[
					writes(draft.document, ["# Opening night\n", `# Opening night\n\n${text}\n`]),
					sh("sleep 0.8"),
					assign(jobs, true),
					"Wren checks it, Lyra cuts it.",
					"It is done.",
				],
				{ role: "Writer", cell: room },
			);
			await put(
				stage,
				"Lyra",
				[
					sh("npm test -- cut:2.6"),
					writes(draft.document, [open, ""]),
					sh("sleep 0.7"),
					writes(draft.document, [end, ""]),
					"Two sentences shorter.",
				],
				{ role: "Editor", cell: room },
			);
			await put(
				stage,
				"Wren",
				[sh("npm test -- facts:1.1"), writes(draft.document, ["nine minutes", "eleven minutes"]), "It was eleven."],
				{ role: "Fact checker", cell: room },
			);
			await frames(stage, LARGE, -5, -14, 1, "[data-kurowire-cell]");
			await awake(stage);
			// Open to write in, one sees who writes what.
			await film.click(`[data-kurowire-card="${draft.id}"] [data-markdown-documents-edit]`, 200);
			await film.move({ x: 700, y: 700 }, 100);
			await film.hideCursor();
			await later(700);
			await film.record("idea-room", async () => {
				await later(400);
				await prompt(w, quill, "A few lines on opening night.");
				await film.skipping(() => written(stage, draft.document, /unforgettable/), 0.5);
				await says(quill, /It is done/, w);
				await later(2300);
			});
		},
	},
};
