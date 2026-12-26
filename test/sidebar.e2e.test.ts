// Pi's sidebar with grids in it, by hand: each grid a folder of its agents and notes, everything else as Pi lists it.
// Runs with the browser tests: PI_ROAM_BROWSER_TESTS=1 CHROMIUM_BIN=<chromium> npm test
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import {
	BACKGROUND_CONTEXT,
	type FolderPath,
	type SessionId,
	type WorkspaceId,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { makeThing, makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
import { SessionControl, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { BROWSER_SKIP, targetPath } from "@earendil-works/pi-roam/v1/testing";
import { GridKind } from "../contract.ts";
import { card, type Desk, desk, dialog, type Hands, item, noErrors, settled } from "./hands.ts";
import type { World } from "./kit.ts";

const fold = (grid: string) => `[data-kurowire-folder="${grid}"]`;
/** The sidebar's lines a person sees, top to bottom. */
const LINES = `[...document.querySelectorAll("[data-coding-places] :is([data-coding-row-name], [data-kurowire-folder-group] > div)")].filter((each) => each.checkVisibility()).map((each) => each.textContent.trim())`;

describe("the sidebar", { skip: BROWSER_SKIP }, () => {
	let d: Desk;
	let h: Hands;
	let w: World;
	let ann: SessionId;
	const lines = () => h.js<string[]>(LINES);
	/** Waits until the sidebar's lines are `wanted`. */
	const shows = async (wanted: readonly string[]) => {
		await h.see(`JSON.stringify(${LINES}) === ${JSON.stringify(JSON.stringify(wanted))}`).catch(() => undefined);
		assert.deepEqual(await lines(), wanted);
	};
	const by = () => ({ kind: "person", person: w.owner.person }) as const;
	const session = (name: string, workspace: WorkspaceId = w.home) =>
		w.asServer(
			async (ctx) =>
				(
					await makeWorkspace(
						await ctx.get(Things, {}),
						SessionWorkspace,
						{ workspace, name, input: {}, by: by() },
						ctx,
					)
				).workspace,
		);
	const grid = (name: string) =>
		w.asServer(
			async (ctx) =>
				(
					await makeThing(
						await ctx.get(Things, {}),
						GridKind,
						{ workspace: w.home, name, input: {}, by: by() },
						ctx,
					)
				).thing,
		);

	/** The end of `grid`'s row, as it reads. */
	const end = (grid: string) =>
		`[...document.querySelectorAll("[data-coding-places] [data-coding-thing]")].find((each) => each.textContent.trim() === ${JSON.stringify(grid)}).closest("[data-coding-item]").querySelector("[data-kurowire-folder-status]")`;
	const row = (name: string) =>
		`js:[...document.querySelectorAll("[data-coding-places] :is([data-coding-row], [data-coding-thing])")].find((each) => each.checkVisibility() && each.textContent.trim() === ${JSON.stringify(name)})`;
	const FOLDED = ["Kurowire library", "Shop", "Kurowire", "Second", "Solo"];
	const OPEN = [
		"Kurowire library",
		"Shop",
		"Kurowire",
		"Core4",
		"Ann",
		"Bob",
		"Builders2",
		"Cid",
		"Dee",
		"Notes1",
		"Plan",
		"Second",
		"Solo",
	];
	/** The sidebar's lines with `names` gone and Core counting that many fewer. */
	const OPEN_BUT = (...names: string[]) =>
		OPEN.filter((each) => !names.includes(each)).map((each) => (each === "Core4" ? `Core${4 - names.length}` : each));
	const foldOf = (group: string) => `[data-kurowire-folder-group="${group}"] > div button[aria-expanded]`;
	const line = (group: string) => `[data-kurowire-folder-group="${group}"] > div > button`;
	/** Presses the + of a line, which shows while the pointer is on it. */
	const addIn = async (group: string) => {
		await h.point(await h.at(line(group)), 0);
		await h.nap(80);
		await h.click(`[data-kurowire-add-in="${group}"]`);
	};
	const inView = (name: string) => `(() => {
		const card = [...document.querySelectorAll(${JSON.stringify(card(name))})].find((each) => each.checkVisibility());
		if (!card) return false;
		const box = card.getBoundingClientRect();
		const stage = card.closest("[data-kurowire-stage]").getBoundingClientRect();
		return stage.width > 0 && box.left >= stage.left && box.right <= stage.right + 1 && box.top >= stage.top && box.bottom <= stage.bottom + 1;
	})()`;
	/** Starts the page anew at the grid, as a person who comes back. */
	const reload = async () => {
		await d.h.page.open(targetPath([w.pi, w.home], { kind: "thing", workspace: w.home, thing: w.grid }));
		await h.there("[data-kurowire-stage]");
		await h.there(row("Kurowire"));
	};

	describe("of a project with grids", () => {
		before(async () => {
			d = await desk();
			({ h, w } = d);
			await session("Solo");
			ann = await w.add("Ann", ["Done.", "Done again."], { x: 0, y: 0, operator: true });
			const cid = await w.add("Cid", ["Done."], { x: 520, y: 0 });
			const dee = await w.add("Dee", ["Done."], { x: 1040, y: 0 });
			await w.add("Bob", ["Done."], { x: 0, y: 500 });
			await w.as(({ edit }, ctx) => edit.makeCell({ name: "Builders", members: [cid, dee] }, ctx));
			await w.as(({ edit }, ctx) => edit.addNote({ name: "Plan", text: "Build it.", x: 520, y: 600 }, ctx));
			await grid("Second");
			await h.there(fold("Kurowire"));
		});
		after(() => d?.close());

		it("lists the grids and who is on none, not every agent", async () => {
			await shows(FOLDED);
			assert.equal(await h.js(`${end("Kurowire")}.textContent`), "44 agents");
			await h.shot("sidebar-folded");
		});
		it("opens a grid nobody is on to its sector, where one can add an agent", async () => {
			await h.click(fold("Second"));
			await shows(["Kurowire library", "Shop", "Kurowire", "Second", "Core0", "Solo"]);
			await h.click(fold("Second"));
			await shows(FOLDED);
		});
		it("opens a grid's folder by its fold, and closes it", async () => {
			await h.click(fold("Kurowire"));
			await shows(OPEN);
			await h.shot("sidebar-open");
			await h.click(fold("Kurowire"));
			await shows(FOLDED);
		});
		it("opens it by the keys", async () => {
			await h.js(`document.querySelector(${JSON.stringify(fold("Kurowire"))}).focus()`);
			await h.key("Enter");
			await shows(OPEN);
			assert.equal(
				await h.js(`document.activeElement.getAttribute("data-kurowire-folder")`),
				"Kurowire",
				"the focus left the fold",
			);
		});
		it("folds a cell, and keeps that and the folder open over a reload", async () => {
			await h.click(foldOf("Builders"));
			const folded = OPEN.filter((each) => each !== "Cid" && each !== "Dee");
			await shows(folded);
			await reload();
			await shows(folded);
			await h.click(foldOf("Builders"));
			await shows(OPEN);
		});
		it("folds the notes by a press on their name", async () => {
			await shows(OPEN);
			await h.click(line("Notes"));
			await shows(OPEN.filter((each) => each !== "Plan"));
			await h.click(line("Notes"));
			await shows(OPEN);
		});
		it("lists a global note where it lives, and in the folder of a grid that shows it", async () => {
			const [plan] = await settled(w, "pins", (pins) => pins.length === 1);
			const put = (scope: "global" | "grid") => w.as(({ edit }, ctx) => edit.setScope({ id: plan!.id, scope }, ctx));
			await put("global");
			await shows(["Kurowire library", "Plan", ...OPEN.slice(1)]);
			await put("grid");
			await shows(OPEN);
		});
		it("never lists its agents loose while the page loads", async () => {
			await h.click(fold("Kurowire"));
			await shows(FOLDED);
			await h.page.browser.call("Page.addScriptToEvaluateOnNewDocument", {
				source: `window.seen = []; const look = () => { const now = ${LINES}; if (JSON.stringify(now) !== JSON.stringify(window.seen.at(-1))) window.seen.push(now); requestAnimationFrame(look); }; requestAnimationFrame(look);`,
			});
			for (let time = 0; time < 3; time++) {
				await reload();
				await shows(FOLDED);
				const seen = await h.js<string[][]>("window.seen");
				const loose = seen.filter((each) => each.includes("Ann") || each.includes("Plan"));
				assert.deepEqual(loose, [], `drawn: ${JSON.stringify(seen)}`);
			}
			await h.click(fold("Kurowire"));
			await shows(OPEN);
		});
		it("shows an agent on its grid by a press on its row, and marks the row", async () => {
			await h.click(row("Solo"));
			await h.see(`document.querySelector('[data-coding-row][aria-current="page"]')?.textContent.trim() === "Solo"`);
			await h.click(row("Dee"));
			await h.see(inView("Dee"));
			// One in a cell is read there, its row marked.
			assert.equal(await h.count(`[data-kurowire-member="Dee"][data-selected]`), 1);
			await h.see(
				`document.querySelector("[data-kurowire-folder-item][data-chosen]")?.textContent.startsWith("Dee")`,
			);
			await h.shot("sidebar-chosen");
			// Again, with the grid there already and moved away meanwhile.
			await h.click(row("Ann"));
			await h.see(inView("Ann"));
			await h.click(row("Dee"));
			await h.see(inView("Dee"));
		});
		it("gives agents an icon, and operators one that stands out", async () => {
			const colour = (name: string) =>
				h.js<string>(
					`getComputedStyle(${row(name).slice(3)}.closest("[data-kurowire-folder-item]").querySelector("svg")).color`,
				);
			assert.notEqual(await colour("Ann"), await colour("Bob"));
			assert.equal(await colour("Bob"), await colour("Cid"));
		});
		it("opens an agent's session from its menu", async () => {
			await h.menuOn(row("Bob"));
			await h.there(item("Open its session"));
			assert.equal(await h.js(`Boolean(${item("Show on its grid").slice(3)})`), false);
			await h.shot("sidebar-menu");
			await h.choose("Open its session");
			await h.see(
				`document.querySelector('[data-kurowire-folder-item] [aria-current="page"]')?.textContent.trim() === "Bob"`,
			);
			await h.shot("sidebar-agent");
		});
		it("shows a cell and a sector on the grid by a press on their names", async () => {
			await h.click(`${line("Builders")}:not([aria-expanded])`);
			await h.there('[data-kurowire-cell-name="Builders"][data-selected]');
			await h.see(
				`["Cid", "Dee"].every((name) => document.querySelector('[data-kurowire-member="' + name + '"]')?.checkVisibility())`,
			);
			await h.click(`${line("Core")}:not([aria-expanded])`);
			await h.see(
				`document.querySelector("[data-kurowire-show-sector=Core]")?.getAttribute("aria-current") === "true"`,
			);
		});
		it("shows a note on its grid from its menu", async () => {
			await h.menuOn(row("Plan"));
			await h.choose("Show on its grid");
			await h.see(inView("Plan"));
		});
		it("offers that on no session that is on no grid", async () => {
			await h.menuOn(row("Solo"));
			await h.there(item("Rename"));
			assert.equal(await h.js(`Boolean(${item("Show on its grid").slice(3)})`), false);
			await h.key("Escape");
			await h.gone(item("Rename"));
		});
		it("marks a folded grid while one of its agents answered unseen", async () => {
			const tell = (words: string) =>
				w.asServer(async (root) =>
					(await root.get(SessionControl, { session: ann })).send(
						{ text: words, author: { ...by(), name: "Ghost" }, requestId: words },
						root,
					),
				);
			// Pi calls an answer unseen once its session was looked at before.
			await h.menuOn(row("Ann"));
			await h.choose("Open its session");
			await tell("Go");
			await h.see(`document.querySelector("main, body").textContent.includes("Done.")`);
			await h.nap(400);
			await h.click(row("Solo"));
			await h.click(fold("Kurowire"));
			await shows(FOLDED);
			assert.equal(await h.js(`${end("Kurowire")}.dataset.kurowireFolderStatus`), "idle");
			await tell("Again");
			await h.see(`${end("Kurowire")}.dataset.kurowireFolderStatus === "unread"`);
			await h.shot("sidebar-unread");
			await h.click(fold("Kurowire"));
			await h.see(`${end("Kurowire")}.dataset.kurowireFolderStatus === "idle"`);
			await shows(OPEN);
		});
		it("moves a pinned agent to Pinned, and back", async () => {
			await h.menuOn(row("Bob"));
			await h.choose("Pin");
			await shows(OPEN_BUT("Bob"));
			assert.equal(await h.js(`document.querySelector("[data-coding-pinned]").textContent.includes("Bob")`), true);
			await h.menuOn(
				`js:[...document.querySelectorAll("[data-coding-pinned] [data-coding-row]")].find((each) => each.textContent.trim() === "Bob")`,
			);
			await h.choose("Unpin");
			await shows(OPEN);
		});
		it("renames an agent in its row", async () => {
			await h.menuOn(row("Bob"));
			await h.choose("Rename");
			await h.there("[data-coding-places] input");
			await h.over("Rob");
			await h.key("Enter");
			await shows(OPEN.map((each) => (each === "Bob" ? "Rob" : each)));
		});
		it("lists an agent among the others again once it is off the grid", async () => {
			const bob = await w.agent("Bob");
			await w.as(({ edit }, ctx) => edit.remove({ ids: [bob.id], archive: false }, ctx));
			await shows([...OPEN_BUT("Bob").filter((each) => each !== "Solo"), "Rob", "Solo"]);
		});
		it("lists one put on the grid there, at once", async () => {
			const bob = await h.js<string>(`${row("Rob").slice(3)}.getAttribute("data-coding-row")`);
			await w.as(({ edit }, ctx) => edit.adopt({ session: bob as SessionId, name: "Bob" }, ctx));
			await shows(OPEN.map((each) => (each === "Bob" ? "Rob" : each)));
		});
		it("leaves out what is archived", async () => {
			await h.menuOn(row("Rob"));
			await h.choose("Archive");
			await shows(OPEN_BUT("Bob"));
		});
		it("lists a sector with one agent, and a cell with none", async () => {
			const { id } = await w.as(({ edit }, ctx) => edit.openSector({ name: "Payments", kind: "shared" }, ctx));
			await w.add("Pam", ["Done."], { sector: id });
			await w.as(({ edit }, ctx) => edit.makeCell({ name: "Reviewers", members: [], sector: id }, ctx));
			await shows([
				...["Kurowire library", "Shop", "Kurowire", "Core3", "Ann", "Builders2", "Cid", "Dee"],
				...["Payments1", "Pam", "Reviewers0", "Notes1", "Plan", "Second", "Solo"],
			]);
			await h.shot("sidebar-sectors");
		});
		it("puts a new agent in a cell nobody is in, and in a sector, from their lines", async () => {
			await addIn("Reviewers");
			await h.there(dialog("agent"));
			assert.match(await h.words(dialog("agent")), /Spawn an agent in Reviewers/);
			await h.fill('[data-kurowire-field="name"]', "Rex");
			await h.click(`${dialog("agent")} [data-kurowire-submit]`);
			await h.gone(dialog("agent"));
			await h.see(inView("Rex"));
			await addIn("Payments");
			await h.there(dialog("agent"));
			await h.fill('[data-kurowire-field="name"]', "Pat");
			await h.click(`${dialog("agent")} [data-kurowire-submit]`);
			await h.gone(dialog("agent"));
			await shows([
				...["Kurowire library", "Shop", "Kurowire", "Core3", "Ann", "Builders2", "Cid", "Dee"],
				...["Payments3", "Pam", "Pat", "Reviewers1", "Rex", "Notes1", "Plan", "Second", "Solo"],
			]);
			const [rex, pat] = [await w.agent("Rex"), await w.agent("Pat")];
			assert.ok(rex.cell !== null && rex.sector === pat.sector && pat.cell === null);
		});
		it("adds one from away, opening the grid first, and a note from Notes", async () => {
			await h.click(row("Solo"));
			await h.see(`document.querySelector('[data-coding-row][aria-current="page"]')?.textContent.trim() === "Solo"`);
			await addIn("Core");
			await h.there(dialog("agent"));
			await h.key("Escape");
			await h.gone(dialog("agent"));
			await addIn("Notes");
			await h.there(dialog("note"));
			await h.key("Escape");
			await h.gone(dialog("note"));
		});
		it("keeps each grid's agents apart", async () => {
			const second = await h.js<string>(`${row("Second").slice(3)}.getAttribute("data-coding-thing")`);
			await w.link.root(async (ctx) => {
				const ref = await ctx.get(GridKind.contract, { workspace: w.home, thing: second as never });
				await withTicks(ref, "edit")!.addAgent({ name: "Eve" }, ctx);
			}, BACKGROUND_CONTEXT);
			await h.there(fold("Second"));
			assert.equal((await lines()).includes("Eve"), false);
			await h.click(fold("Second"));
			await h.there(row("Eve"));
			assert.deepEqual((await lines()).slice(-4), ["Second", "Core1", "Eve", "Solo"]);
		});
		it("lists every agent as Pi does once their grid is deleted", async () => {
			await h.menuOn(row("Kurowire"));
			await h.choose("Delete");
			await h.click(
				`js:[...document.querySelectorAll('[role="dialog"] button, [role="alertdialog"] button')].find((each) => /^Delete/.test(each.textContent.trim()))`,
			);
			await h.gone(fold("Kurowire"));
			const left = await lines();
			for (const name of ["Ann", "Cid", "Dee", "Pam", "Pat", "Rex", "Solo"]) {
				assert.ok(left.includes(name), `${name} is nowhere: ${left.join(", ")}`);
			}
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("elsewhere", () => {
		before(async () => {
			d = await desk();
			({ h, w } = d);
			await w.add("Ann", ["Done."], { x: 0, y: 0, operator: true });
			await w.add("Bob", ["Done."], { x: 520, y: 0 });
			await w.as(({ edit }, ctx) => edit.addNote({ name: "Plan", text: "Build it.", x: 520, y: 600 }, ctx));
			await h.there(fold("Kurowire"));
		});
		after(() => d?.close());

		it("leaves a project without a grid as it is", async () => {
			await w.asServer(async (ctx) => {
				const { workspace } = await makeWorkspace(
					await ctx.get(Things, {}),
					Project,
					{ workspace: w.pi, name: "Plain", input: { folder: w.folder as FolderPath }, by: by() },
					ctx,
				);
				for (const name of ["One", "Two"]) {
					await makeWorkspace(
						await ctx.get(Things, {}),
						SessionWorkspace,
						{ workspace, name, input: {}, by: by() },
						ctx,
					);
				}
			});
			await h.click(
				`js:[...document.querySelectorAll("[data-coding-row]")].find((each) => each.textContent.trim() === "Plain")`,
			);
			await h.there(row("Two"));
			const all = await lines();
			assert.deepEqual(all.slice(all.indexOf("Plain")).sort(), ["One", "Plain", "Shop", "Kurowire", "Two"].sort());
		});
		it("shows a grid's agents again when its project is closed and opened", async () => {
			const project = `js:[...document.querySelectorAll("[data-coding-fold]")].find((each) => /Shop/.test(each.getAttribute("aria-label")))`;
			await h.click(project);
			await h.gone(fold("Kurowire"));
			await h.click(project);
			await h.there(fold("Kurowire"));
			await h.nap(200);
			assert.equal((await lines()).includes("Ann"), false);
			await h.click(fold("Kurowire"));
			assert.ok((await lines()).includes("Ann"));
		});
		it("folds an agent over its own things while the sidebar shows them", async () => {
			await w.asServer(async (ctx) => {
				const { DocumentKind } = await import("@earendil-works/pi-roam/v1/markdown-documents");
				const ann = await w.agent("Ann");
				await makeThing(
					await ctx.get(Things, {}),
					DocumentKind,
					{ workspace: ann.id as unknown as WorkspaceId, name: "Draft", input: {}, by: by() },
					ctx,
				);
			});
			await h.click("[data-coding-things-switch]");
			const chevron = `js:[...document.querySelectorAll('[data-kurowire-folder-item] [data-coding-fold]')].find((each) => /Ann/.test(each.getAttribute("aria-label")))`;
			await h.point(await h.at(row("Ann")).then(({ y }) => ({ x: 200, y })), 0);
			await h.click(chevron);
			await h.there(row("Draft"));
			await h.shot("sidebar-things");
			await h.click(row("Draft"));
			await h.see("/~thing/.test(location.href)");
			await h.click(chevron);
			await h.gone(row("Draft"));
		});
		it("lists every agent as Pi does while the sidebar shows no things", async () => {
			await h.click("[data-coding-things-switch]");
			await h.gone(fold("Kurowire"));
			await h.there(row("Ann"));
			await h.there(row("Bob"));
			await h.click("[data-coding-things-switch]");
			await h.there(fold("Kurowire"));
			assert.equal((await lines()).filter((each) => each === "Ann").length, 1);
		});
		it("reads the same in the dark", async () => {
			await h.page.browser.call("Emulation.setEmulatedMedia", {
				features: [{ name: "prefers-color-scheme", value: "dark" }],
			});
			await h.nap(200);
			await h.shot("sidebar-dark");
		});
		it("keeps no agent hidden whose grid was deleted meanwhile", async () => {
			const on = (await w.agents()).map(({ id }) => id);
			await w.as(({ edit }, ctx) => edit.remove({ ids: on, archive: false }, ctx));
			await h.there(row("Ann"));
			// What a page left behind that knew a grid with them, deleted since.
			const kept = JSON.stringify([["gone", { at: w.home, ids: on }]]);
			await h.js(`localStorage.setItem("pasevin.kurowire.folders", ${JSON.stringify(kept)})`);
			await reload();
			assert.equal((await lines()).includes("Ann"), false, "what was remembered wasn't used");
			await h.there(row("Ann"));
			await h.there(row("Bob"));
			assert.equal((await h.js<string>(`localStorage.getItem("pasevin.kurowire.folders")`)).includes("gone"), false);
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("on a phone", () => {
		before(async () => {
			d = await desk({ phone: true });
			({ h, w } = d);
			await w.add("Ann", ["Done."], { x: 0, y: 0, operator: true });
			const [cid, dee] = [
				await w.add("Cid", ["Done."], { x: 520, y: 0 }),
				await w.add("Dee", ["Done."], { x: 1040, y: 0 }),
			];
			await w.as(({ edit }, ctx) => edit.makeCell({ name: "Builders", members: [cid, dee] }, ctx));
			await h.click("[data-coding-rail-open]");
			await h.there(fold("Kurowire"));
		});
		after(() => d?.close());

		it("opens a folder by its chevron, and an agent from it", async () => {
			await h.nap(400);
			await shows(["Kurowire library", "Shop", "Kurowire"]);
			await h.click(fold("Kurowire"));
			await shows(["Kurowire library", "Shop", "Kurowire", "Core3", "Ann", "Builders2", "Cid", "Dee"]);
			await h.shot("sidebar-phone");
			await h.click(row("Cid"));
			// The drawer goes, and Cid's card is what shows.
			await h.see(`document.querySelector("[data-coding-drawer]") === null`);
			await h.there('[data-kurowire-member="Cid"][data-selected]');
			await h.there(card("Cid"));
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("for who may only look", () => {
		before(async () => {
			d = await desk({ looksOnly: true });
			({ h, w } = d);
			await w.add("Ann", ["Done."], { x: 0, y: 0 });
			await w.add("Bob", ["Done."], { x: 520, y: 0 });
			await h.there(fold("Kurowire"));
		});
		after(() => d?.close());

		it("folds the same", async () => {
			assert.equal((await lines()).includes("Ann"), false);
			await h.click(fold("Kurowire"));
			await h.there(row("Bob"));
			assert.deepEqual((await lines()).slice(-3), ["Core2", "Ann", "Bob"]);
			assert.equal(await h.count("[data-kurowire-add-in]"), 0);
			await h.shot("sidebar-looks-only");
		});
		it("wrote no error to the page", () => noErrors(h));
	});
});
