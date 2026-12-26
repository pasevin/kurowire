// What a project remembers: notes that people and agents write in and read.

import { targetPath } from "@earendil-works/pi-roam/v1/testing";
import { sure } from "../../../sure.ts";
import { script, type World, world } from "../../../test/kit.ts";
import { PROJECT } from "../cast.ts";
import { later } from "../film.ts";
import {
	type Act,
	awake,
	composer,
	edits,
	look,
	many,
	prompt,
	put,
	type Stage,
	says,
	see,
	sh,
	uplink,
} from "../kit.ts";

export const NOTES: Readonly<Record<string, Act>> = {
	/** What the project remembers: whoever works on it writes it down, the person does, and somebody new reads it. */
	async memory(stage) {
		const { film, w, page } = stage;
		const note = async (name: string, lines: string, x: number, y: number) => {
			const { id } = await edits(stage, (edit, ctx) => edit.addNote({ name, text: `# ${name}\n\n${lines}\n` }, ctx));
			await edits(stage, (edit, ctx) => edit.place({ boxes: [{ id, x, y, w: 380, h: 300 }] }, ctx));
			// The card is the grid's, the document in it a thing of its own.
			const pin = sure((await w.as(async ({ read }) => read.pins.value)).find((each) => each.id === id));
			return { id, document: pin.thing };
		};
		await note("Roadmap", "1. Seat map\n2. Checkout\n3. Refunds\n4. Opening day", 0, 0);
		const tasks = await note("Tasks", "- [x] Draw six blocks\n- [ ] Hold a seat\n- [ ] Try it on a phone", 410, 0);
		const ideas = await note("Ideas", "- A waitlist for nights that are sold out\n- Choose seats together", 0, 330);
		const context = await note("Context", "- 2,304 seats in six blocks\n- The hall opens in September", 410, 330);
		/** An agent writes in a note, as it does it by itself: in Pi's code mode. */
		const writes = ({ document }: { document: string }, old: string, words: string) =>
			script(
				`await tools.pi__markdown_documents__document__edit({ document: ${JSON.stringify(document)}, edits: [{ old: ${JSON.stringify(old)}, new: ${JSON.stringify(words)} }] });`,
			);
		const kaito = await put(
			stage,
			"Kaito",
			[
				sh("npm test -- hold:4.6"),
				writes(tasks, "- [ ] Hold a seat", "- [x] Hold a seat"),
				writes(
					context,
					"- The hall opens in September",
					"- The hall opens in September\n- A seat is held for ten minutes",
				),
				"A seat is held for ten minutes. It is ticked off, and in the context for everybody else.",
			],
			{ role: "Builder", x: 850, y: 0, w: 380, h: 300 },
		);
		const iris = await put(
			stage,
			"Iris",
			["A seat is held for ten minutes, checkout is next, and we open in September. I'll start with the phone."],
			{ role: "Reviewer", x: 850, y: 330, w: 380, h: 300 },
		);
		await uplink(stage, [kaito, tasks.id], [kaito, context.id], [iris, context.id], [kaito, iris]);
		await look(stage, -52, -92, 0.92);
		await awake(stage);
		await film.record("memory", async () => {
			await later(400);
			await prompt(w, kaito, "Hold a seat while somebody pays.");
			// An idea of the person's own, while the agent works.
			const mine = `[data-kurowire-card="${ideas.id}"]`;
			const box = await film.middle(mine);
			await film.move({ x: box.x + 40, y: box.y + 20 }, 600);
			await film.click(`${mine} [data-markdown-documents-edit]`, 500);
			await see(stage, `document.querySelector('${mine} [data-text-editor]') !== null`);
			await later(500);
			// Into the text, and to its end.
			await film.click(`${mine} [data-text-editor]`, 350);
			const down = { key: "ArrowDown", code: "ArrowDown", modifiers: 4, windowsVirtualKeyCode: 40 };
			await page.browser.call("Input.dispatchKeyEvent", { type: "keyDown", ...down });
			await page.browser.call("Input.dispatchKeyEvent", { type: "keyUp", ...down });
			await film.type("- Tickets as a present", 42);
			await later(450);
			await film.click(`${mine} [data-markdown-documents-done]`, 450);
			await film.move({ x: 620, y: 690 }, 700);
			await film.hideCursor();
			await says(kaito, "everybody else", w);
			await later(700);
			await prompt(w, iris, "You are new here. What should you know?");
			await says(iris, "with the phone", w);
			await later(500);
			await film.still("still-memory");
			await later(2600);
		});
	},

	/** Who sees a note: made global by its tag, it is read by an agent of another project, whom nobody told of it. */
	async notes(stage) {
		const { film, w, page } = stage;
		const add = async (of: World, name: string, lines: string, [x, y]: readonly [number, number], linked = false) => {
			const made = await of.as(({ edit }, ctx) =>
				edit.addNote({ name, text: `# ${name}\n\n${lines}\n`, scope: linked ? "linked" : "grid" }, ctx),
			);
			await of.as(({ edit }, ctx) => edit.place({ boxes: [{ id: made.id, x, y, w: 400, h: 300 }] }, ctx));
			return made;
		};
		const rules = "- Short sentences\n- Say what it does\n- No exclamation marks";
		const style = await add(w, "House style", rules, [0, 0]);
		await add(w, "Roadmap", "1. Seat map\n2. Checkout\n3. Refunds", [440, 0]);
		const spec = await add(w, "Refunds", "- One press, the whole order\n- Money back in two days", [0, 340], true);
		const size = { w: 400, h: 300 };
		const kaito = await put(
			stage,
			"Kaito",
			["Done. One press sends the whole order back, and the money is there in two days."],
			{ role: "Builder", x: 440, y: 340, ...size },
		);
		const iris = await put(stage, "Iris", ["No findings. The money is there in two days."], {
			role: "Reviewer",
			x: 880,
			y: 0,
			...size,
		});
		await uplink(stage, [spec.id, kaito], [kaito, iris]);
		// The other project: a newsletter, and who writes it.
		const other = await world(page.server, { name: "Newsletter", runsOn: PROJECT.runsOn });
		const there: Stage = { ...stage, w: other };
		await add(other, "Newsletter", "- [x] Interview\n- [ ] Refunds, in two lines\n- [ ] Dates", [440, 60]);
		const quill = await put(
			there,
			"Quill",
			[
				script(
					`return (await tools.pi__markdown_documents__document__read({ document: ${JSON.stringify(style.thing)} })).markdown;`,
				),
				"“One press sends the whole order back. The money is there in two days.”\n\nShort, and without an exclamation mark. House style asks for that, the global note.",
			],
			{ role: "Writer", x: 880, y: 60, w: 400, h: 460 },
		);
		try {
			await look(there, 230, -90, 0.92);
			await page.open(targetPath([w.pi, w.home], { kind: "thing", workspace: w.home, thing: w.grid }));
			await see(stage, `document.querySelector("[data-kurowire-stage]") !== null`);
			await prompt(w, kaito, "Build the refunds.");
			await prompt(w, iris, "Review src/refunds.");
			await says(kaito, "two days", w);
			await says(iris, "two days", w);
			await look(stage, -56, -76, 0.92);
			await awake(there);
			const tag = `[data-kurowire-card="${style.id}"] [data-kurowire-scope]`;
			await film.record("notes", async () => {
				await later(700);
				await film.click(tag, 800);
				await see(stage, `${many("[data-kurowire-scope-of]")} === 3`);
				await later(1300);
				await film.click('[data-kurowire-scope-of="global"]', 450);
				await see(stage, `document.querySelector('${tag}').dataset.kurowireScope === "global"`);
				await later(500);
				await film.still("still-notes");
				await later(1300);
				await film.hideCursor();
				await film.skipping(async () => {
					await page.open(
						targetPath([other.pi, other.home], { kind: "thing", workspace: other.home, thing: other.grid }),
					);
					await see(there, `document.querySelector("[data-kurowire-card] [data-composer-field]") !== null`);
					await film.cursor();
					await later(1200);
				});
				await later(900);
				await film.click(composer("Quill"), 700);
				await film.type("Write the two lines on refunds.", 28);
				await later(250);
				await page.browser.enter();
				await film.move({ x: 420, y: 640 }, 800);
				await film.hideCursor();
				await says(quill, "exclamation mark", other);
				await later(3600);
			});
		} finally {
			await other.close();
		}
	},
};
