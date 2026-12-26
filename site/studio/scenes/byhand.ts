// What a person sets up on the grid by hand: lines, agents at their ends, and whole crews from one press.
import { sure } from "../../../sure.ts";
import { later } from "../film.ts";
import {
	type Act,
	assign,
	awake,
	CARD,
	card,
	composer,
	edits,
	key,
	look,
	many,
	opened,
	put,
	says,
	see,
	sh,
	working,
} from "../kit.ts";

export const BY_HAND: Readonly<Record<string, Act>> = {
	/** An uplink drawn by hand, and an agent spawned at the end of another. */
	async uplink(stage) {
		const { film, w } = stage;
		await put(stage, "Kaito", ["Ready when you are."], { role: "Builder", x: 0, y: 60, ...CARD });
		await put(stage, "Iris", ["Ready when you are."], { role: "Reviewer", x: 640, y: -40, ...CARD });
		await look(stage, -130, -190, 0.92);
		await film.record("uplink", async () => {
			await later(300);
			await film.move(await film.middle(`${card("Kaito")} header strong`), 500);
			await later(150);
			const port = await film.middle(`${card("Kaito")} [data-kurowire-port="right"]`);
			const target = await film.middle(`${card("Iris")} header`);
			await film.drag(
				port,
				[
					{ x: (port.x + target.x) / 2, y: port.y - 90 },
					{ x: target.x - 60, y: target.y + 90 },
				],
				650,
				180,
			);
			await see(stage, `${many("[data-kurowire-link]")} === 1`);
			await later(900);
			await film.move(await film.middle(`${card("Iris")} header strong`), 600);
			await later(150);
			const below = await film.middle(`${card("Iris")} [data-kurowire-port="bottom"]`);
			await film.drag(below, [{ x: below.x - 210, y: below.y + 150 }], 800, 350);
			await see(stage, `${many('[data-kurowire-dialog="agent"]')} === 1`);
			await later(700);
			await film.click('[data-kurowire-role="Tester"]', 600);
			await later(700);
			await film.still("still-spawn");
			await film.click('[data-kurowire-dialog="agent"] [data-kurowire-submit]', 700);
			await see(stage, `${many("[data-kurowire-card]")} === 3`);
			const tester = sure((await w.agents()).find(({ role }) => role === "Tester"));
			await w.scripted(tester.id, ["Ready when you are."]);
			await film.move({ x: 1120, y: 700 }, 900);
			await film.hideCursor();
			await opened(stage, 3);
			await later(2000);
		});
	},

	/** A workflow drawn by hand: a note, a builder, a reviewer and a tester, lines between them, and work that runs along those. */
	async draw(stage) {
		const { film, w, page } = stage;
		const text =
			"# The seat map\n\n- 2,304 seats, six blocks\n- A seat is held for ten minutes\n- It has to work on a phone\n";
		const { id: note } = await edits(stage, (edit, ctx) =>
			edit.addNote({ name: "The seat map", text, scope: "linked" }, ctx),
		);
		await edits(stage, (edit, ctx) => edit.place({ boxes: [{ id: note, x: -90, y: -90, w: 370, h: 310 }] }, ctx));
		const kaito = await put(
			stage,
			"Kaito",
			[
				sh("npm test -- seats:1.8"),
				assign([{ to: "Iris", title: "Review the seat map", details: "Read src/seats. Have Dex try it." }]),
				"It is built. Iris is reading it.",
				"The seat map is in: reviewed, and tried by 10,000 buyers.",
			],
			{ role: "Builder", x: 400, y: 50, w: 370, h: 310 },
		);
		await put(
			stage,
			"Iris",
			[
				sh("npm test -- diff:1.6"),
				assign([{ to: "Dex", title: "10,000 buyers", details: "Buy every seat at the same time." }]),
				"One finding, and it is fixed. Dex is trying to break it.",
				"No findings are left. Nobody got a seat twice.",
			],
			{ role: "Reviewer", x: 940, y: -130, w: 370, h: 310 },
		);
		await put(stage, "Dex", [sh("npm test -- buyers:2.6"), "10,000 buyers. No seat sold twice."], {
			role: "Tester",
			x: 850,
			y: 350,
			w: 340,
			h: 290,
		});
		await look(stage, -190, -180, 0.78);
		await awake(stage);
		const noteCard = `[data-kurowire-card="${note}"]`;
		await film.record("draw", async () => {
			await later(500);
			const line = async (from: string, side: string, to: string, off: { x: number; y: number }) => {
				await film.move(await film.middle(`${from} header`), 550);
				await later(120);
				const port = await film.middle(`${from} [data-kurowire-port="${side}"]`);
				const target = await film.middle(`${to} header`);
				await film.drag(port, [{ x: target.x + off.x, y: target.y + off.y }], 850, 140);
				await later(260);
			};
			await line(noteCard, "right", card("Kaito"), { x: -70, y: 80 });
			await line(card("Kaito"), "right", card("Iris"), { x: -70, y: 90 });
			await line(card("Iris"), "bottom", card("Dex"), { x: 20, y: 70 });
			await later(300);
			await film.click(composer("Kaito"), 700);
			await film.type("Build what the note says.", 26);
			await later(200);
			await page.browser.enter();
			await film.move({ x: 300, y: 610 }, 800);
			await film.hideCursor();
			await film.skipping(() => working(stage));
			await see(stage, `${many("svg g[data-flowing]")} >= 2`);
			await later(900);
			await film.still("still-draw");
			await says(kaito, "10,000 buyers", w);
			await later(1900);
		});
	},

	/** A whole crew from one press. */
	async protocol(stage) {
		const { film } = stage;
		await see(stage, `${many("[data-kurowire-start]")} === 4`);
		await later(900);
		await film.still("still-empty");
		await film.record("protocol", async () => {
			await later(500);
			await film.click('[data-kurowire-start="Research desk"]', 800);
			await see(stage, `${many("[data-kurowire-card]")} === 2 && ${many("[data-kurowire-member]")} === 3`);
			for (const { id } of await stage.w.agents()) {
				await stage.w.scripted(id, ["Ready when you are."]);
			}
			await film.move({ x: 1180, y: 420 }, 700);
			await film.hideCursor();
			await opened(stage, 2);
			await later(2600);
		});
		await key(stage, "b", "KeyB", 0, 66);
		await see(stage, `${many("[data-kurowire-protocol]")} === 8`);
		await later(600);
		await film.still("still-protocols");
	},
};
