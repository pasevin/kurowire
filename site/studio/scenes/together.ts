// Many at one thing: four cells of six, one cell that shares a task out, and three lines of evidence for one question.
import { script } from "../../../test/kit.ts";
import { later } from "../film.ts";
import {
	type Act,
	assign,
	awake,
	CARD,
	card,
	composer,
	edits,
	idOf,
	look,
	many,
	prompt,
	put,
	running,
	says,
	see,
	sh,
	uplink,
	working,
} from "../kit.ts";

export const TOGETHER: Readonly<Record<string, Act>> = {
	/** Twenty-five agents: one who leads, four cells of six, from one card to all of them and back into one cell. */
	async scale(stage) {
		const { film, w } = stage;
		const operator = await put(stage, "Nova", ["Four cells are on it. I'll bring you one result."], {
			role: "Operator",
			operator: true,
			x: 620,
			y: 230,
			w: 440,
			h: 420,
		});
		const cells = [
			{ name: "Checkout", hue: "green", x: 0, y: -40, goal: "Nobody waits, nobody gives up at the till." },
			{ name: "Search", hue: "violet", x: 1340, y: -40, goal: "Find it, however badly you spell it." },
			{ name: "Payments", hue: "amber", x: 0, y: 460, goal: "Every payment goes through exactly once." },
			{ name: "Support", hue: "teal", x: 1340, y: 460, goal: "An answer before anybody gets angry." },
		] as const;
		const crew = [
			["Kaito", "Builder", "Cart totals"],
			["Rook", "Builder", "Empty cart"],
			["Iris", "Reviewer", "Read the diff"],
			["Vex", "Tester", "Break the totals"],
			["Mika", "Designer", "Error states"],
			["Quill", "Writer", "Release notes"],
			["Juno", "Builder", "Typo search"],
			["Orin", "Builder", "Ranking"],
			["Sable", "Reviewer", "Read the diff"],
			["Dex", "Tester", "Slow networks"],
			["Lyra", "Designer", "Result cards"],
			["Haru", "Writer", "Search tips"],
			["Onyx", "Builder", "Refunds"],
			["Koda", "Builder", "Card vault"],
			["Vera", "Reviewer", "Audit the vault"],
			["Jax", "Tester", "Double charges"],
			["Suki", "Designer", "Receipt"],
			["Wren", "Writer", "Refund policy"],
			["Milo", "Builder", "Help widget"],
			["Ren", "Builder", "Canned replies"],
			["Noor", "Reviewer", "Read the diff"],
			["Ash", "Tester", "Angry customers"],
			["Cleo", "Designer", "Chat bubble"],
			["Echo", "Writer", "Help articles"],
		] as const;
		for (const [at, { goal, ...cell }] of cells.entries()) {
			const { id } = await edits(stage, (edit, ctx) =>
				edit.makeCell({ ...cell, goal, members: [], spawner: operator }, ctx),
			);
			for (const [index, [name, role, title]] of crew.slice(at * 6, at * 6 + 6).entries()) {
				const n = at * 6 + index;
				const seconds = 6 + ((n * 7) % 11) * 1.6;
				await put(
					stage,
					name,
					[
						sh(`npm test -- ${title.toLowerCase().replaceAll(" ", "-")}:${seconds}`),
						`${title}: done. Tests pass, nothing left open.`,
					],
					{ role, cell: id },
				);
			}
		}
		await w.scripted(operator, [
			assign(
				crew.map(([to, , title]) => ({ to, title, details: `${title}. Answer when the tests pass.` })),
				true,
			),
			"Twenty-four tasks are out, six to a cell. I'll bring you one result.",
			"All 24 are back. The release is ready to merge.",
		]);
		await awake(stage);
		// The operator in the middle of the view: the grid zooms out around it.
		await look(stage, 200, 60, 1);
		film.at = { x: 704, y: 400 };
		await prompt(w, operator, "Get the winter release ready.");
		await see(
			stage,
			`document.querySelector(${JSON.stringify(`${card("Nova")} header`)}).textContent.includes("Waiting on")`,
		);
		await film.record("scale", async () => {
			await later(1000);
			await film.zoom(0.66, 2600);
			await film.hideCursor();
			await later(4200);
			await film.still("still-scale");
			await film.move({ x: 1130, y: 250 }, 700);
			await film.hideCursor();
			await film.zoom(1.5, 2000);
			await later(3200);
		});
	},

	/** A cell: given one task, its agents share it out among themselves, and one of them answers for all. */
	async cell(stage) {
		const { film, w } = stage;
		const nova = await put(stage, "Nova", ["Ready when you are."], {
			role: "Operator",
			operator: true,
			x: 0,
			y: 0,
			...CARD,
		});
		const note = await edits(stage, (edit, ctx) =>
			edit.addNote(
				{
					name: "What we know",
					scope: "linked",
					x: 940,
					y: 0,
					text: "# What we know\n\n- Checkout takes 4 seconds since Monday\n- Only with more than 20 items\n- The database is fine\n",
				},
				ctx,
			),
		);
		const { id: cell } = await edits(stage, (edit, ctx) =>
			edit.makeCell(
				{
					name: "Checkout",
					hue: "violet",
					members: [],
					x: 490,
					y: 0,
					goal: "Find out why checkout is slow, and fix it.",
					spawner: nova,
					notes: [note.id],
				},
				ctx,
			),
		);
		await put(
			stage,
			"Dex",
			[
				assign(
					[
						{ to: "Kaito", title: "Total the cart once", details: "It is worked out again for each item." },
						{ to: "Iris", title: "Check the totals agree", details: "Old and new, on 500 real carts." },
					],
					true,
				),
				"Found it: the cart is totalled again for every item in it. Kaito is on the fix, Iris checks the sums.",
				"Checkout is fast again: 4 seconds down to 0.3. The cart was totalled once for every item in it. The new totals match the old ones on 500 real carts.",
			],
			{ role: "Debugger", cell },
		);
		await put(stage, "Kaito", [sh("npm test -- totals:2.6"), "Totalled once now. 0.3 seconds."], {
			role: "Builder",
			cell,
		});
		await put(stage, "Iris", [sh("npm test -- carts:4"), "All 500 agree."], { role: "Reviewer", cell });
		await put(stage, "Quill", ["Ready."], { role: "Writer", cell });
		await look(stage, -90, -170, 0.86);
		await awake(stage);
		await film.record("cell", async () => {
			await later(500);
			await film.move(await film.middle("[data-kurowire-cell-head]"), 700);
			await later(250);
			await film.click("[data-kurowire-cell-write]", 500);
			await see(stage, `${many('[data-kurowire-dialog="write"]')} === 1`);
			await later(300);
			await film.type("Checkout is slow since Monday. Find out why and fix it.", 20);
			await later(300);
			await film.click('[data-kurowire-dialog="write"] [data-kurowire-submit]', 600);
			await film.move({ x: 620, y: 690 }, 800);
			await film.hideCursor();
			await film.skipping(() => see(stage, `${many('[data-kurowire-member][data-tone="working"]')} >= 1`));
			await see(stage, `${many('[data-kurowire-member][data-tone="working"]')} >= 2`);
			await later(1300);
			await film.still("still-cell");
			await says(await idOf(w, "Dex"), "fast again", w);
			await later(500);
			await film.click('[data-kurowire-member="Dex"] button', 800);
			await film.move({ x: 1010, y: 690 }, 900);
			await film.hideCursor();
			await later(2600);
		});
	},

	/** Research: one question, three lines of evidence, one finding in a note. */
	async research(stage) {
		const { film, w, page } = stage;
		const nova = await put(
			stage,
			"Nova",
			[
				assign(
					[
						{
							to: "Haru",
							title: "Find where it starts",
							details: "By day, platform and step. Name the first bad day.",
						},
						{ to: "Suki", title: "Read the tickets", details: "Everything from March that mentions checkout." },
						{ to: "Wren", title: "Match the releases", details: "What shipped in the two days before the drop." },
					],
					true,
				),
				"Haru has the numbers, Suki the tickets, Wren the release history. I'll write up what they agree on.",
				script(
					`await tools.pasevin__kurowire__grid__add_note({ name: "Why conversion fell", text: ${JSON.stringify("# Why conversion fell\n\n- Starts 4 March, on mobile only\n- New address form shipped the day before\n- 38 of 52 tickets name the postcode field\n\nNext: bring the old form back for half of mobile and compare for a week.\n")} });`,
				),
				"It's the new address form: the drop starts the day after it shipped, on mobile only. Evidence and next step are in the note.",
			],
			{ role: "Operator", operator: true, x: 0, y: -170, ...CARD },
		);
		const helpers = [
			[
				"Haru",
				"Analyst",
				0,
				'bash query "conversion by day and platform" 3',
				"Mobile falls from 3.1 to 2.2 percent on 4 March. Desktop does not move.",
			],
			[
				"Suki",
				"Researcher",
				1,
				'bash query "tickets: checkout, March" 4.4',
				"38 of 52 tickets say the same: the postcode field rejects a valid code.",
			],
			[
				"Wren",
				"Engineer",
				2,
				'bash query "releases, 1 to 5 March" 5.6',
				"One release fits: the new address form, on 3 March. Nothing else touched checkout.",
			],
		] as const;
		for (const [name, role, at, command, words] of helpers) {
			const id = await put(stage, name, [sh(command), words], { role, x: 560, y: at * 290 - 170, w: 370, h: 250 });
			await uplink(stage, [nova, id]);
		}
		await look(stage, -120, -205, 0.82);
		await awake(stage);
		await film.record("research", async () => {
			await later(300);
			await film.click(composer("Nova"), 700);
			await film.type("Conversion dropped in March. Find out why.", 20);
			await later(250);
			await page.browser.enter();
			await film.move({ x: 420, y: 700 }, 900);
			await film.hideCursor();
			await film.skipping(() => working(stage));
			await see(stage, `${many("[data-kurowire-flow]")} === 3`);
			await later(900);
			await film.skipping(() => running(stage, "Haru", "Suki", "Wren"));
			// The finding stands where one sees it, under who wrote it.
			const plan = async () => {
				for (let tries = 0; tries < 600; tries++) {
					const [note] = await w.as(async ({ read }) => read.pins.value);
					if (note !== undefined) {
						await edits(stage, (edit, ctx) =>
							edit.place({ boxes: [{ id: note.id, x: 0, y: 215, w: 420, h: 330 }] }, ctx),
						);
						break;
					}
					await later(40);
				}
			};
			void plan();
			await says(nova, "are in the note", w);
			await later(900);
			await film.still("still-research");
			await later(3000);
		});
	},
};
