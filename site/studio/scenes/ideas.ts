// Four ideas of what to do with it, in a few seconds each.

import { until } from "@earendil-works/pi-roam/v1";
import { callAnswer } from "@earendil-works/pi-roam/v1/testing";
import { sure } from "../../../sure.ts";
import { script } from "../../../test/kit.ts";
import { later } from "../film.ts";
import {
	assign,
	awake,
	composer,
	edits,
	look,
	many,
	prompt,
	put,
	rail,
	report,
	says,
	see,
	sh,
	uplink,
	working,
} from "../kit.ts";
import { clockSays, frames, LARGE, LISTED, note, type Short, writes, written } from "./short.ts";

export const IDEAS: Readonly<Record<string, Short>> = {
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
							{ role: "Builder", sector: sure(sectors.find((each) => each.name === name)).id, x: 0, y: 0 },
						);
						await uplink(stage, [rook, id]);
					}
					await see(stage, `${many("[data-kurowire-progress]")} >= 2`);
				}, 0.6);
				await says(rook, "do you keep", w);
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
					role: "Adviser",
					x: n * 510,
					y: 600,
					w: 420,
					h: 340,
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
				await film.skipping(() => says(echo, "one file", w), 2.6);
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
					await film.skipping(() => written(stage, log.document, day), 0.5);
					await says(sable, words.slice(0, 20), w);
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
						name: "Writers",
						hue: "amber",
						members: [],
						x: 10,
						y: 60,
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
				await film.skipping(() => written(stage, draft.document, "unforgettable"), 0.5);
				await says(quill, "It is done", w);
				await later(2300);
			});
		},
	},
};
