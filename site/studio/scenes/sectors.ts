// Work on branches of its own: three features side by side, and one that is merged.

import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { callsAnswer } from "@earendil-works/pi-roam/v1/testing";
import { sure } from "../../../sure.ts";
import { run } from "../../../test/kit.ts";
import { later } from "../film.ts";
import {
	type Act,
	assign,
	card,
	composer,
	edits,
	idOf,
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
import { COMMITS } from "./login.ts";

export const SECTORS: Readonly<Record<string, Act>> = {
	/** Three features at once, each in a sector of its own. */
	async sectors(stage) {
		const { film, w, page } = stage;
		const features = [
			{
				name: "Search",
				agent: "Juno",
				file: "search",
				seconds: 3.2,
				done: "Search finds products as you type",
			},
			{
				name: "Reviews",
				agent: "Orin",
				file: "reviews",
				seconds: 4.6,
				done: "Star ratings, verified buyers only",
			},
			{
				name: "Gift cards",
				agent: "Dex",
				file: "gift",
				seconds: 6,
				done: "Gift cards work at checkout",
			},
		];
		const operator = await put(
			stage,
			"Nova",
			[
				callsAnswer(features.map(({ name }) => ({ tool: "open_sector", args: { name } }))),
				sh("ls src test && npm test -- smoke:3"),
				assign(
					features.map(({ name, agent }) => ({
						to: agent,
						title: name,
						details: `Build ${name.toLowerCase()}. Commit when the tests pass.`,
					})),
					true,
				),
				"Three sectors are open, one builder in each. None of them touches another's files.",
				"Search, reviews and gift cards are built, tested and committed. All three are ready to merge.",
			],
			{ role: "Operator", operator: true, x: 0, y: 0, w: 440, h: 420 },
		);
		await rail(stage, false);
		await look(stage, -310, -110, 0.95);
		await film.record("sectors", async () => {
			await later(300);
			await film.click(composer("Nova"), 600);
			await film.type("Build search, reviews and gift cards. In parallel.");
			await later(200);
			await page.browser.enter();
			await film.move({ x: 900, y: 660 }, 800);
			await film.hideCursor();
			await film.skipping(() => working(stage));
			await see(stage, `${many("[data-kurowire-show-sector]")} === 4`);
			const sectors = await w.as(async ({ read }) => {
				for (let tries = 0; tries < 200; tries++) {
					if (read.sectors.value.length === 4 && read.sectors.value.every((each) => each.state === "ready")) {
						break;
					}
					await later(50);
				}
				return read.sectors.value;
			});
			await Promise.all(
				features.map(async ({ name, agent, file, seconds, done }) => {
					const id = await w.add(
						agent,
						[
							report(`Building ${name.toLowerCase()}`, "working", 0.35),
							sh(`echo "export const ${file} = {};" > src/${file}.js && npm test -- ${file}:${seconds}`),
							report("Tests pass, committing", "working", 0.8),
							sh(`git add -A && git commit -qm "Add ${name.toLowerCase()}" && npm test -- all:0.8`),
							report(done, "review", 1),
							`${done}. Committed, tests pass.`,
						],
						{ role: "Builder", sector: sure(sectors.find((each) => each.name === name)).id, x: 0, y: 0 },
					);
					await edits(stage, (edit, ctx) => edit.link({ a: operator, b: id }, ctx));
				}),
			);
			await see(stage, `${many("[data-kurowire-stub][data-open]")} === 3`);
			await later(1200);
			await film.still("still-sectors");
			await says(operator, "ready to merge", w);
			await later(1300);
			await film.click('[data-kurowire-show-sector="Search"]', 900);
			await later(2400);
		});
	},

	/** A sector's work merged into the project, on this machine. */
	async merge(stage) {
		const { film, w } = stage;
		const sector = await edits(stage, (edit, ctx) => edit.openSector({ name: "Passwordless login" }, ctx));
		const builder = await put(
			stage,
			"Kaito",
			[
				report("Writing the magic-link endpoint", "working", 0.4),
				sh("npm test -- login:0.6"),
				report("Magic links work, reviewed, 24 tests pass", "review", 1),
				"Passwordless login is in: magic links that work once, and a sign-in screen with three states. Three commits, 24 tests pass.",
			],
			{ role: "Builder", sector: sector.id, x: 0, y: 0, w: 420, h: 400 },
		);
		const reviewer = await put(
			stage,
			"Iris",
			["No findings left. Links are single-use and bound to the browser that asked for them."],
			{ role: "Reviewer", sector: sector.id, x: 600, y: 0, w: 420, h: 400 },
		);
		await put(stage, "Nova", ["Passwordless login is ready to merge."], {
			role: "Operator",
			operator: true,
			x: 0,
			y: 0,
			w: 440,
			h: 400,
		});
		await uplink(stage, [builder, reviewer], [builder, await idOf(w, "Nova")]);
		for (const [path, text, message] of COMMITS) {
			await mkdir(dirname(join(sector.workdir, path)), { recursive: true });
			await writeFile(join(sector.workdir, path), text);
			await run(sector.workdir, "git", "add", "-A");
			await run(sector.workdir, "git", "commit", "-qm", message);
		}
		await prompt(w, builder, "Build passwordless login.");
		await prompt(w, await idOf(w, "Nova"), "Is anything ready?");
		await prompt(w, reviewer, "Review the login sector.");
		await says(builder, "Three commits", w);
		await rail(stage, false);
		await look(stage, -300, -120, 0.88);
		await look(stage, -45, -120, 0.88, sector.id);
		await see(stage, `document.querySelector("[data-kurowire-sector-bar]").textContent.includes("3 commits")`);
		await later(600);
		await film.record("merge", async () => {
			await later(700);
			await film.click("[data-kurowire-merge]", 800);
			await see(stage, `${many('[data-kurowire-dialog="merge"]')} === 1`);
			await later(1500);
			await film.still("still-merge");
			await film.click('[data-kurowire-dialog="merge"] [data-kurowire-submit]', 900);
			await film.skipping(() => see(stage, `${many('[data-kurowire-show-sector="Passwordless login"]')} === 0`));
			await film.skipping(() =>
				see(
					stage,
					`/ready to merge/.test(document.querySelector('${card("Nova")} [data-kurowire-scrolls]')?.textContent ?? "")`,
				),
			);
			await film.move({ x: 1000, y: 560 }, 700);
			await film.hideCursor();
			await later(2300);
		});
	},
};
