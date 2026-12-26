// The grid itself: in Pi's own look and in neon, and its panels.
import { later } from "../film.ts";
import { type Act, CARD, card, edits, idOf, item, key, look, many, prompt, type Rule, says, see, sh } from "../kit.ts";
import { loginCrew } from "./login.ts";

export const LOOKS: Readonly<Record<string, Act>> = {
	/** The same grid in Pi's own look and in neon. */
	async neon(stage) {
		const { film, w, page } = stage;
		await loginCrew(stage);
		await page.browser.evaluate(`localStorage.setItem("pasevin.kurowire.neon", "off")`);
		await look(stage, -20, -80, 0.78);
		const operator = await idOf(w, "Nova");
		await w.scripted(await idOf(w, "Iris"), [sh("npm test -- replay:22"), "Done."]);
		await w.scripted(await idOf(w, "Mika"), [sh("npm test -- screen:22"), "Done."]);
		await prompt(w, operator, "Ship passwordless login. Keep passwords working.");
		await see(stage, `${many("[data-kurowire-flow]")} === 3`);
		await later(1300);
		await film.still("still-light");
		await film.record("neon", async () => {
			await later(900);
			await film.click("[data-kurowire-more]", 700);
			await later(450);
			await film.click("[data-kurowire-neon-toggle]", 500);
			await film.move({ x: 420, y: 700 }, 700);
			await film.hideCursor();
			await later(2600);
		});
		await film.still("still-neon");
	},

	/** The panels: what went by, daemons, a note, the kill switch, an agent large. */
	async panels(stage) {
		const { film, w, page } = stage;
		const operator = await loginCrew(stage);
		await edits(stage, async (edit, ctx) => {
			const { id } = await edit.addNote(
				{
					name: "What login must do",
					x: 1140,
					y: 390,
					text: "# What login must do\n\n- One email field, no password\n- A link works once, for ten minutes\n- Only in the browser that asked\n- Passwords keep working\n\nOpen: what do we show when mail is slow?\n",
				},
				ctx,
			);
			await edit.place({ boxes: [{ id, x: 0, y: 590, ...CARD }] }, ctx);
			await edit.link({ a: id, b: (await w.agent("Mika")).id }, ctx);
			const daily: Rule = { kind: "weekly", days: [1, 2, 3, 4, 5], at: "09:00" };
			await edit.putDaemon(
				{ name: "Morning report", prompt: "What changed since yesterday?", to: operator, rule: daily },
				ctx,
			);
			await edit.putDaemon(
				{
					name: "Dependency watch",
					prompt: "Check for security updates.",
					to: await idOf(w, "Iris"),
					rule: { kind: "every", minutes: 360 },
				},
				ctx,
			);
			await edit.putDaemon(
				{
					name: "Friday clean-up",
					prompt: "Close what is finished.",
					to: operator,
					rule: { kind: "weekly", days: [5], at: "16:30" },
				},
				ctx,
			);
		});
		await look(stage, -40, -70, 0.7);
		await prompt(w, operator, "Ship passwordless login. Keep passwords working.");
		await see(stage, `${many("[data-kurowire-flow]")} === 3`);
		await later(700);
		await film.click("[data-kurowire-working]", 200);
		await later(600);
		await film.still("still-kill");
		await page.browser.escape();
		await says(operator, "ready to merge", w);
		await later(3200);
		await film.still("still-note");
		await key(stage, "i", "KeyI", 0, 73);
		await later(900);
		await film.still("still-activity");
		await key(stage, "i", "KeyI", 0, 73);
		await film.click("[data-kurowire-more]", 200);
		await page.browser.evaluate(`${item("Daemons")}.click()`);
		await see(stage, `${many('[data-kurowire-dialog="daemons"]')} === 1`);
		await later(700);
		await film.still("still-daemons");
		await page.browser.escape();
		await later(400);
		await film.click(`${card("Nova")} header strong`, 200);
		await key(stage, "f", "KeyF", 0, 70);
		await see(stage, `${many("[data-kurowire-large] [data-composer-field]")} === 1`);
		await later(900);
		await film.still("still-large");
	},
};
