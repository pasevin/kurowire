// The rows of a phone's sheets that end something, move it, delete it or let agents see each other, each pressed as a thumb does:
// it asks where a desk asks, does it to the one it was pressed for, and touches nothing else. What each asks and does is tested on
// a desk, too. Runs with the browser tests: PI_ROAM_BROWSER_TESTS=1 CHROMIUM_BIN=<chromium> npm test
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { after, afterEach, before, describe, it } from "node:test";
import { setTimeout as nap } from "node:timers/promises";
import { isDeepStrictEqual } from "node:util";
import { type SessionId, ThingsList, until } from "@earendil-works/pi-roam/v1";
import { BROWSER_SKIP } from "@earendil-works/pi-roam/v1/testing";
import { GridKind } from "../contract.ts";
import { CORE } from "../shapes.ts";
import { type Desk, desk } from "./desk.ts";
import { found, text, type What } from "./elements.ts";
import { type Hands, noErrors } from "./hands.ts";
import { call, run, type World } from "./kit.ts";
import { stepsIn } from "./steps.ts";

const SHEET = "[data-kurowire-sheet][data-kurowire-dialog]";
const sheet = (name: string) => `[data-kurowire-sheet][data-kurowire-dialog="${name}"]`;
/** A row or a button of sheet `name`, by how its words begin. */
const row = (name: string, words: string) => text(`${sheet(name)} button`, words);
const yes = (name: string) => `${sheet(name)} [data-kurowire-submit]`;
const WHO = '[data-kurowire-bar] [data-place="0"]';
const SECTOR = "[data-kurowire-sector-name]";
const TOAST = "[data-kurowire-toast]";
const UNDO = text(`${TOAST} button`, "Undo");
const sorted = (all: readonly string[]) => all.toSorted((a, b) => a.localeCompare(b));
const onMap = (name: string) => `[data-kurowire-stage] [data-kurowire-name="${name}"]`;

describe("the rows of a phone's sheets", { skip: BROWSER_SKIP }, () => {
	let d: Desk;
	let h: Hands;
	let w: World;
	const ids = new Map<string, SessionId>();
	const idOf = (name: string) => ids.get(name) as SessionId;
	const { isAtWork, atWork } = stepsIn(() => w);

	const tap = async (what: What) => {
		await h.reach(what);
		await h.tap(await h.at(what));
	};
	/** Says yes in sheet `name`, once that can be pressed. */
	const agrees = async (name: string) => {
		const button = found(yes(name));
		await h.see(`${button}?.disabled === false && ${button}.ariaBusy !== "true"`);
		await tap(yes(name));
		await h.gone(sheet(name));
	};
	/** Thinks again in sheet `name`. */
	const cancels = async (name: string) => {
		await tap(row(name, "Cancel"));
		await h.gone(sheet(name));
	};
	const sectors = async () => {
		// Who has just come back to the map isn't heard there: it may be the second tap on the arrow.
		await nap(550);
		await tap(SECTOR);
		await h.there(`${sheet("where")} [data-kurowire-show-sector]`);
	};
	const goesTo = async (sector: string) => {
		await sectors();
		await tap(`${sheet("where")} [data-kurowire-show-sector="${sector}"]`);
		await h.gone(SHEET);
		await h.says(SECTOR, sector);
	};
	/** Goes inside card `name` of the sector shown, by the list of what is there. */
	const enters = async (name: string) => {
		await sectors();
		await tap('[data-kurowire-where="here"]');
		await tap(row("where", name));
		await h.gone(SHEET);
		await h.says(`${WHO} strong`, name);
		await nap(420);
	};
	/** Presses the row that begins with `words` in the sheet of the card one is with. */
	const does = async (words: string) => {
		await tap("[data-kurowire-about]");
		await h.there(sheet("card"));
		await tap(row("card", words));
	};
	/** The same in the sheet of sector `name`. */
	const doesWith = async (name: string, words: string) => {
		await sectors();
		await tap(`${sheet("where")} [data-kurowire-sector-menu="${name}"]`);
		await h.says(sheet("card"), name);
		await tap(row("card", words));
	};
	const more = async (words: string) => {
		await tap('[aria-label="Everything else"]');
		await h.there(sheet("more"));
		await tap(row("more", words));
	};
	const movesTo = (sector: string) => tap(`${sheet("to-sector")} [data-kurowire-show-sector="${sector}"]`);
	const sectorsToPick = () =>
		h.js<string[]>(
			`[...document.querySelectorAll('${sheet("to-sector")} [data-kurowire-show-sector]')].map((each) => each.dataset.kurowireShowSector)`,
		);

	/** All that is on the grid, by its name: where each card is, which sectors, uplinks and daemons there are. */
	const grid = async () => {
		const [agents, cells, pins, groups, all, links, daemons] = await Promise.all([
			w.settled("agents"),
			w.settled("cells"),
			w.settled("pins"),
			w.settled("groups"),
			w.settled("sectors"),
			w.settled("links"),
			w.settled("daemons"),
		]);
		const names = new Map<string, string>(
			[...agents, ...cells, ...pins, ...groups, ...all].map(({ id, name }) => [id, name]),
		);
		const placeOf = (sector: string, cell: string | null = null) =>
			[sector, cell].flatMap((each) => (each === null ? [] : (names.get(each) ?? each))).join(", in ");
		return {
			cards: Object.fromEntries([
				...agents.map(({ name, sector, cell }) => [name, placeOf(sector, cell)] as const),
				...[...cells, ...pins, ...groups].map(({ name, sector }) => [name, placeOf(sector)] as const),
			]),
			sectors: all.map(({ name }) => name),
			links: sorted(links.map(({ a, b }) => sorted([a, b].map((end) => names.get(end) ?? end)).join(" and "))),
			daemons: daemons.map(({ name }) => name),
		};
	};
	type Grid = Awaited<ReturnType<typeof grid>>;
	/** Waits until the grid is `wanted`, and is that still a moment later: nothing else was touched. */
	const becomes = async (wanted: Grid) => {
		for (let tries = 0; tries < 80; tries++) {
			if (isDeepStrictEqual(await grid(), wanted)) {
				break;
			}
			await nap(100);
		}
		await nap(300);
		assert.deepEqual(await grid(), wanted);
	};
	const moved = (was: Grid, to: Readonly<Record<string, string>>): Grid => ({
		...was,
		cards: { ...was.cards, ...to },
	});
	const without = (all: readonly string[], ...gone: readonly string[]) => all.filter((each) => !gone.includes(each));
	const opens = async (name: string, kind: "worktree" | "shared" = "worktree") =>
		w.as(({ edit }, ctx) => edit.openSector({ name, kind }, ctx));
	/** Opens a sector with one commit in it. */
	const opensWith = async (name: string, file: string) => {
		const { id, folder } = await opens(name);
		await writeFile(join(folder, file), "export const so = 1;\n");
		await run(folder, "git", "add", "-A");
		await run(folder, "git", "commit", "-qm", name);
		return id;
	};

	before(async () => {
		d = await desk({ phone: true });
		({ h, w } = d);
		await opens("Night boats");
		await opens("Day trips", "shared");
		await w.as(async ({ edit }, ctx) => {
			const add = async (name: string, x: number, y: number) =>
				ids.set(name, (await edit.addAgent({ name, x, y }, ctx)).id);
			await add("Ann", 0, 0);
			await add("Bob", 520, 0);
			await add("Cid", 1040, 0);
			await add("Dan", 1560, 0);
			await edit.makeCell({ name: "Pair", members: [idOf("Cid"), idOf("Dan")], x: 1040, y: 0 }, ctx);
			await edit.addNote({ name: "Plan", text: "# Plan", x: 0, y: 600 }, ctx);
			const notes: string[] = [];
			for (const name of ["Tides", "Fares"]) {
				notes.push((await edit.addNote({ name, text: `# ${name}`, x: 520, y: 600 }, ctx)).id);
			}
			await edit.groupNotes({ notes, name: "Papers" }, ctx);
		});
		// Two at work for as long as all of this takes.
		for (const [n, name] of ["Kim", "Lou"].entries()) {
			const works = [call("bash", { command: "sleep 600" }), "Never."];
			ids.set(name, await w.add(name, works, { x: n * 520, y: 1200 }));
			await w.tell(idOf(name), "Go");
			await atWork(idOf(name));
		}
		await h.there(onMap("Papers"));
		await nap(300);
	});
	afterEach(async () => {
		for (let tries = 0; (await h.has(SHEET)) && tries < 4; tries++) {
			await h.js("history.back()");
			await nap(350);
		}
		if (await h.has("[data-kurowire-page]:not([inert])")) {
			await h.js("history.back()");
			await h.gone("[data-kurowire-page]");
		}
		if (!(await h.words(SECTOR)).includes("Core")) {
			await goesTo("Core");
		}
	});
	after(async () => {
		const going = (await w.settled("runs")).filter(({ state }) => state === "running").map(({ id }) => id);
		if (going.length > 0) {
			await w.as(({ edit }, ctx) => edit.stopRuns({ ids: going }, ctx));
		}
		await w.as(({ edit }, ctx) => edit.stop({ ids: [idOf("Kim"), idOf("Lou")] }, ctx));
		await d?.close();
	});

	it("move the agent one is with to the sector one picks, there and back, and nobody else", async () => {
		const was = await grid();
		await enters("Ann");
		await does("Move to another sector…");
		await h.says(sheet("to-sector"), "Move Ann to");
		assert.deepEqual(await sectorsToPick(), without(was.sectors, "Core"));
		await movesTo("Day trips");
		await h.gone(SHEET);
		await becomes(moved(was, { Ann: "Day trips" }));
		await h.says(TOAST, "Moved to Day trips");
		// One is with her still, where she is now.
		await h.says(`${WHO} strong`, "Ann");
		await does("Move to another sector…");
		assert.deepEqual(await sectorsToPick(), without(was.sectors, "Day trips"));
		await movesTo("Core");
		await becomes(was);
		await noErrors(h);
	});
	it("ask before an agent at work is moved to another folder, as a desk does, and not where the folder stays", async () => {
		const was = await grid();
		await enters("Lou");
		await does("Move to another sector…");
		await movesTo("Day trips");
		const there = moved(was, { Lou: "Day trips" });
		await becomes(there);
		await does("Move to another sector…");
		await movesTo("Night boats");
		await h.says(sheet("move"), "Move Lou to Night boats?");
		await h.says(sheet("move"), "Lou is at work");
		await cancels("move");
		await becomes(there);
		await does("Move to another sector…");
		await movesTo("Night boats");
		await agrees("move");
		await becomes(moved(was, { Lou: "Night boats" }));
		assert.ok(await isAtWork(idOf("Lou")), "it goes on with its work");
		await w.as(({ edit }, ctx) => edit.moveAgents({ ids: [idOf("Lou")], sector: CORE }, ctx));
		await becomes(was);
		await noErrors(h);
	});
	it("move a note by itself and a group with all its notes, and take each back by Undo", async () => {
		const was = await grid();
		await enters("Plan");
		await does("Move to another sector…");
		await h.says(sheet("to-sector"), "Move Plan to");
		await movesTo("Day trips");
		await becomes(moved(was, { Plan: "Day trips" }));
		await h.says(TOAST, "Plan moved to Day trips");
		await tap(UNDO);
		await becomes(was);
		await h.js("history.back()");
		await h.gone("[data-kurowire-page]");
		await enters("Papers");
		await does("Move to another sector…");
		await h.says(sheet("to-sector"), "Move Papers to");
		await movesTo("Night boats");
		await becomes(moved(was, { Papers: "Night boats", Tides: "Night boats", Fares: "Night boats" }));
		await tap(UNDO);
		await becomes(was);
		await noErrors(h);
	});
	it("take the agent one is with out of its cell, and put it back by Undo", async () => {
		const was = await grid();
		assert.equal(was.cards.Cid, "Core, in Pair");
		await enters("Cid");
		await does("Take out of its cell");
		await becomes(moved(was, { Cid: "Core" }));
		await h.says(TOAST, "Cid left Pair");
		await tap(UNDO);
		await becomes(was);
		await noErrors(h);
	});
	it("stop the agent one is with once one says so, and nobody else", async () => {
		await enters("Kim");
		await does("Stop Kim…");
		await h.says(sheet("stop"), "Stop Kim?");
		await cancels("stop");
		await nap(500);
		assert.ok(await isAtWork(idOf("Kim")), "not before one says so");
		await does("Stop Kim…");
		await agrees("stop");
		await h.there(`${WHO} small[data-tone="stopped"]`);
		assert.deepEqual([await isAtWork(idOf("Kim")), await isAtWork(idOf("Lou"))], [false, true]);
		await noErrors(h);
	});
	it("end what one agent left in the background once one says so, and nothing of another's", async () => {
		for (const [n, name] of ["Pat", "Sue"].entries()) {
			const left = call("bash", { command: `nohup sleep ${301 + n} >/dev/null 2>&1 &` });
			ids.set(name, await w.add(name, [left, "It runs."], { x: n * 520, y: 1800 }));
			await w.tell(idOf(name), "Go");
			await w.heard(idOf(name), /It runs/u);
		}
		const going = async () =>
			(await w.settled("runs")).filter(({ state }) => state === "running").map(({ session }) => session);
		await w.settled("runs", (all) => all.length === 2);
		await enters("Pat");
		await does("In the background");
		await h.thereAre(1, `${sheet("runs")} [data-kurowire-run-row]`);
		await tap(`${sheet("runs")} [data-kurowire-run-row="sleep 301"]`);
		const stop = `${sheet("runs")} [data-kurowire-stop-run]`;
		await tap(stop);
		await h.says(sheet("runs"), "It ends in the middle of what it does");
		await tap(row("runs", "Cancel"));
		await h.says(stop, "Stop…");
		assert.equal((await going()).length, 2, "not before one says so");
		await tap(stop);
		await h.says(stop, "Stop it");
		await tap(stop);
		await w.settled("runs", (all) => all.some(({ state }) => state !== "running"));
		await nap(300);
		assert.deepEqual(await going(), [idOf("Sue")]);
		await noErrors(h);
	});
	it("delete the daemon whose row is pressed once one says so, and no other", async () => {
		await w.as(async ({ edit }, ctx) => {
			for (const name of ["Morning", "Evening", "Night"]) {
				const rule = { kind: "every", minutes: 600 } as const;
				await edit.putDaemon({ name, prompt: `The ${name} round.`, to: idOf("Bob"), rule }, ctx);
			}
		});
		const was = await grid();
		const evening = `${sheet("daemons")} [data-kurowire-daemon="Evening"]`;
		const asks = async () => {
			await tap(evening);
			await h.says(sheet("daemon"), "The Evening round.");
			await tap(row("daemon", "Delete…"));
			await h.says(sheet("delete"), "Delete the daemon “Evening”?");
		};
		await more("Daemons");
		await asks();
		await cancels("delete");
		await becomes(was);
		await asks();
		await agrees("delete");
		await becomes({ ...was, daemons: without(was.daemons, "Evening") });
		await h.gone(evening);
		await h.thereAre(2, `${sheet("daemons")} [data-kurowire-daemon]`);
		await noErrors(h);
	});
	it("rename the sector whose row is pressed, and no other", async () => {
		await opens("Quay", "shared");
		const was = await grid();
		await doesWith("Quay", "Rename…");
		await h.says(sheet("rename-sector"), "Rename Quay");
		await tap(`${sheet("rename-sector")} [data-kurowire-field="name"]`);
		await h.over("The old quay");
		await agrees("rename-sector");
		await becomes({ ...was, sectors: [...without(was.sectors, "Quay"), "The old quay"] });
		await noErrors(h);
	});
	it("lead to merging the sector whose row is pressed, and merge that one alone", async () => {
		await opensWith("Signs", "signs.ts");
		await opensWith("Nets", "nets.ts");
		const was = await grid();
		await doesWith("Signs", "Merge…");
		await h.says(sheet("merge"), "Merge Signs");
		await agrees("merge");
		await becomes({ ...was, sectors: without(was.sectors, "Signs") });
		assert.deepEqual(
			["signs.ts", "nets.ts"].map((file) => existsSync(join(w.folder, file))),
			[true, false],
		);
		await noErrors(h);
	});
	it("lead to closing the sector whose row is pressed, and close that one with who is in it once one says so", async () => {
		const sector = await opensWith("Ropes", "ropes.ts");
		await w.as(({ edit }, ctx) => edit.addAgent({ name: "Tim", sector, x: 0, y: 0 }, ctx));
		const was = await grid();
		const asks = async () => {
			await doesWith("Ropes", "Close sector…");
			await h.says(sheet("close"), "Close Ropes?");
			await h.says(sheet("close"), "It has work that isn't merged (1 commit)");
		};
		await asks();
		await cancels("close");
		await becomes(was);
		await asks();
		await agrees("close");
		const { Tim: _gone, ...cards } = was.cards;
		await becomes({ ...was, cards, sectors: without(was.sectors, "Ropes") });
		assert.equal(existsSync(join(w.folder, "ropes.ts")), false, "nothing of it is merged");
		await noErrors(h);
	});
	it("uplink those one picked, each with the others, and nobody else", async () => {
		const { id: sector } = await opens("Pier", "shared");
		await w.as(async ({ edit }, ctx) => {
			for (const [n, name] of ["Uma", "Vic", "Wes"].entries()) {
				await edit.addAgent({ name, sector, x: n * 520, y: 0 }, ctx);
			}
			await edit.addNote({ name: "Tolls", text: "# Tolls", sector, x: 0, y: 600 }, ctx);
		});
		await goesTo("Pier");
		await h.there(onMap("Tolls"));
		const was = await grid();
		await more("Pick several");
		await h.there('[data-kurowire-picked="0"]');
		for (const name of ["Uma", "Vic", "Tolls"]) {
			await h.tap(await h.at(onMap(name)));
		}
		await h.there('[data-kurowire-picked="3"]');
		await h.tap(await h.at('[data-kurowire-picked] button[aria-label="Uplink them"]'));
		await h.gone("[data-kurowire-picked]");
		const links = sorted([...was.links, "Tolls and Uma", "Tolls and Vic", "Uma and Vic"]);
		await becomes({ ...was, links });
		await noErrors(h);
	});
});

describe("the row of a phone's settings that deletes the grid", { skip: BROWSER_SKIP }, () => {
	let d: Desk;
	before(async () => {
		d = await desk({ phone: true });
	});
	after(() => d?.close());

	it("asks first, deletes this grid and no other, and leads to its project for good", async () => {
		const { h, w } = d;
		const second = await w.makeGrid("Second");
		const ann = await w.add("Ann", ["Ready."], { x: 0, y: 0 });
		const grids = () =>
			w.asServer(async (ctx) => {
				const { list } = await ctx.get(ThingsList, { workspace: w.home, kind: GridKind.name, from: "here" });
				return sorted((await until(list, () => true, ctx)).rows.map(({ thing }) => thing as string));
			});
		const tap = async (what: What) => {
			await h.reach(what);
			await h.tap(await h.at(what));
		};
		const both = sorted([w.grid, second]);
		assert.deepEqual(await grids(), both);
		await h.there(onMap("Ann"));
		await tap('[aria-label="Everything else"]');
		await tap(row("more", "Settings"));
		await tap(`${sheet("settings")} [data-kurowire-section="grid"]`);
		const ends = `${sheet("settings")} [data-kurowire-delete-grid]`;
		await tap(ends);
		await h.says(sheet("delete"), "Delete this grid?");
		await h.says(sheet("delete"), "Ann keeps its session");
		await tap(row("delete", "Cancel"));
		await h.gone(sheet("delete"));
		await nap(300);
		assert.deepEqual(await grids(), both, "not before one says so");
		await tap(ends);
		await h.see(`${found(yes("delete"))}?.disabled === false`);
		await tap(yes("delete"));
		await h.gone("[data-kurowire-stage]");
		await h.gone(SHEET);
		assert.deepEqual(await grids(), [second as string]);
		// The sheets that were open were steps in the page's history: none of them leads back to where the grid was.
		await nap(1500);
		const at = await h.js<string>("location.pathname");
		assert.ok(at.includes(w.home) && !at.includes(w.grid), at);
		assert.notEqual(await w.worksIn(ann), null);
		await noErrors(h);
	});
});
