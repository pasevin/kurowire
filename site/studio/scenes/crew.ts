// How a crew comes to be, and how it works: from the empty grid, in a talk with its operator, and with a person stepping in.
import { sure } from "../../../sure.ts";
import { script } from "../../../test/kit.ts";
import { later } from "../film.ts";
import {
	type Act,
	card,
	composer,
	idOf,
	item,
	key,
	learns,
	look,
	many,
	newOnesSay,
	prompt,
	put,
	running,
	says,
	see,
	sh,
	spawns,
	working,
} from "../kit.ts";
import { LOGIN, loginCrew } from "./login.ts";

export const CREW: Readonly<Record<string, Act>> = {
	/** An empty grid, a goal; the operator spawns whom it needs, and the work goes round. */
	async build(stage) {
		const { film, w, page } = stage;
		await newOnesSay(stage, [
			spawns(
				{ name: "Kaito", role: "Builder" },
				{ name: "Mika", role: "Designer" },
				{ name: "Iris", role: "Reviewer" },
			),
			script(
				`await tools.pasevin__kurowire__grid__add_uplink({ a: "Kaito", b: "Iris" }); await tools.bash({ command: "sleep 2.4" });`,
			),
			sure(LOGIN.operator[0]),
			"I spawned a builder, a designer and a reviewer. Kaito has the endpoint, Mika the screen.",
			sure(LOGIN.operator[2]),
		]);
		await see(stage, `${many("[data-kurowire-goal]")} === 1`);
		await later(900);
		await film.still("still-goal");
		await film.record("build", async () => {
			await later(500);
			await page.browser.evaluate(`document.querySelector("[data-kurowire-goal]").spellcheck = false`);
			await film.click("[data-kurowire-goal]", 700);
			await film.type("Ship passwordless login. Keep passwords working.");
			await later(300);
			await film.click("[data-kurowire-start-goal]", 550);
			await film.skipping(() => see(stage, `${many("[data-kurowire-card]")} === 1`));
			await film.move({ x: 200, y: 690 }, 900);
			await film.hideCursor();
			const taught = learns(stage, { Kaito: LOGIN.builder, Mika: LOGIN.designer, Iris: LOGIN.reviewer });
			await film.skipping(() => see(stage, `${many("[data-kurowire-card]")} >= 2`));
			await see(stage, `${many("[data-kurowire-card]")} === 4`);
			await taught;
			await later(1300);
			await film.skipping(() => see(stage, `${many("svg g[data-flowing]")} >= 1`));
			await later(900);
			await see(stage, `${many("svg g[data-flowing]")} >= 3`);
			await later(900);
			await film.still("still-build");
			await says(await idOf(w, "Nova"), "ready to merge", w);
			await later(1700);
			// In on what came of it.
			await film.move(await film.middle(`${card("Nova")}`), 700);
			await film.zoom(1.75, 1500);
			await film.hideCursor();
			await later(1800);
		});
	},

	/** A crew put together in a talk with its operator, and kept as a protocol. */
	async shape(stage) {
		const { film, w, page } = stage;
		await newOnesSay(stage, ["Ready when you are."]);
		const nova = await put(
			stage,
			"Nova",
			[
				"Two builders, one for the ledger and one for invoices. A reviewer who reads every diff. A tester on a small model. Shall I spawn them?",
				spawns(
					{ name: "Kaito", role: "Builder" },
					{ name: "Rook", role: "Builder" },
					{ name: "Iris", role: "Reviewer" },
					{ name: "Dex", role: "Tester" },
					{ name: "Vera", role: "Security" },
				),
				"All five are here. Vera reads whatever touches card data before Iris does.",
				script(
					`await tools.pasevin__kurowire__grid__save_protocol({ name: "Billing crew", description: "Ledger, invoices, review, tests and security. For work on payments." });`,
				),
				"Saved as Billing crew. Every grid offers it now.",
			],
			{ role: "Operator", operator: true, x: 0, y: 0 },
		);
		await look(stage, -430, -100, 1);
		const send = async (words: string) => {
			await film.click(composer("Nova"), 600);
			await film.type(words, 26);
			await later(250);
			await page.browser.enter();
		};
		await film.record("shape", async () => {
			await later(300);
			await send("Which crew would you put on the billing rewrite?");
			await film.skipping(() => working(stage));
			await says(nova, "Shall I spawn them", w);
			await later(2600);
			await send("Yes. Add someone for security.");
			await film.move({ x: 240, y: 660 }, 500);
			await film.hideCursor();
			await film.skipping(() => see(stage, `${many("[data-kurowire-card]")} >= 2`));
			await see(stage, `${many("[data-kurowire-card]")} === 6`);
			await key(stage, "!", "Digit1", 8, 49);
			await says(nova, "All five are here", w);
			await later(2300);
			await film.still("still-shape");
			// Back in on Nova, to write to it again.
			await film.click(`${card("Nova")} strong`, 600);
			await key(stage, "Enter", "Enter", 0, 13);
			await see(stage, `document.querySelector(${JSON.stringify(composer("Nova"))}) !== null`);
			await later(900);
			await send("Save this crew.");
			await film.hideCursor();
			await says(nova, "Every grid offers it now", w);
			await later(1500);
			await film.click("[data-kurowire-protocols]", 800);
			await see(stage, `${many("[data-kurowire-protocol]")} === 9`);
			await later(500);
			await film.move(await film.middle('[data-kurowire-protocol="Billing crew"]'), 800);
			await later(2200);
		});
	},

	/** What a person leaves to the agents, set on the grid; and stepping in all the same. */
	async guardrails(stage) {
		const { film, w, page } = stage;
		const operator = await loginCrew(stage, {
			operator: [
				...LOGIN.operator.slice(0, 2),
				"Passwordless login is done and reviewed, and 24 tests pass. The screen matches checkout, as you told Mika.",
			],
			designer: [
				sh("npm test -- screen:11"),
				"The screen has one field and three states: sent, expired, already used.",
				"It has the spacing and the button of the checkout screen now.",
			],
		});
		await look(stage, -20, -80, 0.78);
		await prompt(w, operator, "Ship passwordless login. Keep passwords working.");
		await see(stage, `${many("[data-kurowire-flow]")} >= 2`);
		await running(stage, "Kaito", "Mika");
		await film.record("guardrails", async () => {
			await later(700);
			await film.click("[data-kurowire-more]", 800);
			await later(350);
			await page.browser.evaluate(`${item("Grid settings")}.setAttribute("data-film", "")`);
			await film.click("[data-film]", 600);
			await see(stage, `${many('[data-kurowire-dialog="settings"]')} === 1`);
			await later(900);
			await film.click('[data-kurowire-limit="agents"] input', 700);
			await film.type("12", 120);
			await later(250);
			await film.click('[data-kurowire-toggle="operators-merge"] [role="switch"]', 650);
			await later(450);
			await film.click('[data-kurowire-toggle="agents-push"] [role="switch"]', 550);
			await later(900);
			await film.still("still-guardrails");
			await page.browser.escape();
			await see(stage, `${many('[data-kurowire-dialog="settings"]')} === 0`);
			await later(500);
			await film.click(composer("Mika"), 900);
			await film.type("Match the checkout screen, please.", 26);
			await later(250);
			await page.browser.enter();
			await film.move({ x: 420, y: 700 }, 800);
			await film.hideCursor();
			await says(operator, "matches checkout", w);
			await later(2400);
		});
	},

	/** A person asks once; the crew splits the work, reviews itself and answers with one result. */
	async crew(stage) {
		const { film, w, page } = stage;
		const operator = await loginCrew(stage);
		await look(stage, -20, -80, 0.78);
		await film.record("crew", async () => {
			await later(300);
			await film.click(composer("Nova"), 700);
			await film.type("Ship passwordless login. Keep passwords working.");
			await later(250);
			await page.browser.enter();
			await film.move({ x: 420, y: 700 }, 900);
			await film.hideCursor();
			await film.skipping(() => working(stage));
			await see(stage, `${many("[data-kurowire-flow]")} >= 2`);
			await later(700);
			await film.skipping(() => running(stage, "Kaito", "Mika"));
			await see(stage, `${many("[data-kurowire-flow]")} >= 3 || /ready to merge/.test(document.body.textContent)`);
			await later(900);
			await film.still("still-crew");
			await says(operator, "ready to merge", w);
			await later(3400);
		});
	},
};
