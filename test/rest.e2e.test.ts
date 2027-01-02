// By hand too, what the other suites leave out: each found by counting which of the plugin's functions had never run
// (`.agents/skills/verify-kurowire`, `coverage`). Together they press everything there is.
import assert from "node:assert/strict";
import { readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { after, before, beforeEach, describe, it } from "node:test";
import { setTimeout as nap } from "node:timers/promises";
import {
	BACKGROUND_CONTEXT as context,
	type EpochMs,
	ThingsList,
	until,
	Workspace,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { WidgetKind } from "@earendil-works/pi-roam/v1/html-widgets";
import { DocumentKind } from "@earendil-works/pi-roam/v1/markdown-documents";
import { makeThing, Things } from "@earendil-works/pi-roam/v1/server";
import { BROWSER_SKIP, within } from "@earendil-works/pi-roam/v1/testing";
import type { Board } from "../board.ts";
import { LibraryKind } from "../contract.ts";
import type { Point } from "../geometry.ts";
import { edit as editBoard } from "../store.ts";
import { sure } from "../sure.ts";
import { addressOf, type Desk, desk } from "./desk.ts";
import {
	CARD,
	CELL,
	card,
	collapsed,
	composer,
	countOf,
	dialog,
	EDITOR,
	field,
	found,
	head,
	item,
	LARGE,
	member,
	NOTE,
	onMessage,
	panel,
	READER,
	SELECTED,
	STAGE,
	section,
	sectorRow,
	submit,
	text,
} from "./elements.ts";
import { type Hands, noErrors } from "./hands.ts";
import { assign, call, run, type World, world } from "./kit.ts";
import { named, sorted } from "./lists.ts";

describe("the rest, by hand", { skip: BROWSER_SKIP }, () => {
	let d: Desk;
	let h: Hands;
	let w: World;
	/** Opens a page on a grid of its own, with who stands on it. */
	const start = async (crew: () => Promise<unknown> = async () => undefined) => {
		d = await desk();
		({ h, w } = d);
		await crew();
	};

	describe("an empty grid", () => {
		before(() => start());
		beforeEach(() => h.key("Escape"));
		after(() => d?.close());

		it("starts by the button, as well as by Enter", async () => {
			const goal = "textarea[data-kurowire-goal]";
			assert.equal(await h.js(`document.querySelector("[data-kurowire-start-goal]").disabled`), true);
			await h.click(goal);
			await h.write("First line");
			await h.key("Enter", { shift: true });
			assert.equal((await w.agents()).length, 0, "Shift and Enter is a new line");
			await h.click("[data-kurowire-start-goal]");
			const [operator] = await w.settled("agents", (agents) => agents.length === 1);
			assert.equal(sure(operator).operator, true);
			await w.as(({ edit }, ctx) => edit.remove({ ids: [sure(operator).id], archive: true }, ctx));
			await h.there("[data-kurowire-welcome]");
		});
		it("says what holds, as it is set, and leads to the guardrails", async () => {
			const says = (words: string) => h.says("[data-kurowire-welcome] form", words);
			await says("Operators can spawn agents here. Merging and pushing are yours.");
			await h.click(text("[data-kurowire-welcome] button", "Guardrails"));
			await h.there(dialog("settings"));
			for (const name of ["operators-spawn", "operators-merge", "agents-push"]) {
				await h.click(`${dialog("settings")} [data-kurowire-toggle="${name}"]`);
			}
			await w.settled(
				"settings",
				(all) => !all.operatorsSpawn && all.operatorsMerge && all.agentsPush && !all.frozen,
			);
			await h.click(text(`${dialog("settings")} button`, "Done"));
			await h.gone(dialog("settings"));
			await says("Only you add agents here. Operators may merge and push.");
			await w.as(({ edit }, ctx) =>
				edit.setSettings({ operatorsSpawn: true, maxAgents: 5, agentsPush: false }, ctx),
			);
			await says("up to 5 on the grid. Operators may merge. Pushing is yours.");
			await w.as(({ edit }, ctx) =>
				edit.setSettings({ maxAgents: 0, agentsPush: true, operatorsMerge: false }, ctx),
			);
			await says("Agents may open pull requests. Merging is yours.");
			await w.as(({ edit }, ctx) => edit.setSettings({ frozen: true }, ctx));
			await says(
				"The grid is frozen: agents send each other nothing, and operators spawn nobody, until you unfreeze it.",
			);
			assert.doesNotMatch(await h.words("[data-kurowire-welcome] form"), /can spawn/u);
			await w.as(({ edit }, ctx) => edit.setSettings({ frozen: false }, ctx));
			await says("Operators can spawn agents here.");
		});
		it("leads to all the protocols there are, where it shows but some", async () => {
			await h.click(text("[data-kurowire-welcome] button", "All "));
			await h.there(panel("protocols"));
			assert.ok((await h.count("[data-kurowire-protocol]")) > (await h.count("[data-kurowire-start]")));
			await h.key("Escape");
			await h.gone(panel("protocols"));
		});
		it("freezes from its settings, and says so on the grid until it is taken back", async () => {
			await h.click("[data-kurowire-more]");
			await h.choose("Settings");
			await h.click(`${dialog("settings")} [data-kurowire-toggle="frozen"]`);
			await w.settled("settings", ({ frozen }) => frozen);
			await h.key("Escape");
			await h.click("[data-kurowire-unfreeze]");
			await w.settled("settings", ({ frozen }) => !frozen);
		});
		it("says that a daemon needs an agent first", async () => {
			await h.click("[data-kurowire-more]");
			await h.choose("Daemons");
			assert.match(await h.words(dialog("daemons")), /Spawn an agent first/u);
			await h.key("Escape");
			await h.gone(dialog("daemons"));
		});
		it("spawns a single agent, sent off with its first message by the keys", async () => {
			await h.click(text("[data-kurowire-welcome] button", "Spawn a single agent"));
			await h.there(dialog("agent"));
			await h.fill(field("name"), "Solo");
			await h.click(field("first"));
			await h.write("Say hello");
			await h.key("Enter", { meta: true });
			await h.gone(dialog("agent"));
			await h.there(card("Solo"));
			await h.says(card("Solo"), "Say hello");
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("a model for a new agent, and the library", () => {
		before(() => start(() => w.add("Ann", ["ok"], { x: 0, y: 0 })));
		after(() => d?.close());
		const saved = (done: (all: readonly { readonly name: string }[]) => boolean) =>
			w.link.root(async (ctx) => {
				const listed = await ctx.get(ThingsList, { workspace: w.pi, kind: LibraryKind.name, from: "" });
				const row = sure((await until(listed.list, (list) => list.rows.length > 0, ctx)).rows.at(-1));
				const library = await ctx.get(LibraryKind.contract, { workspace: w.pi, thing: row.thing as never });
				return until(sure(library.protocols), done, within("the protocols", ctx));
			}, context);

		it("takes a model for a new agent, and none again", async () => {
			await h.gridKey("a");
			await h.there(dialog("agent"));
			const model = `${dialog("agent")} [data-providers-model-trigger], ${dialog("agent")} [aria-label="Model"]`;
			await h.click(model);
			await h.click(text('[role="option"]', "faux-thinking"));
			await h.see(`!${found(dialog("agent"))}.textContent.includes("The project's own")`);
			await h.click(model);
			await h.click("[data-providers-no-model]");
			await h.says(dialog("agent"), "The project's own");
		});
		it("lists the protocols on the library's page, and deletes one's own", async () => {
			await h.key("Escape");
			await h.gone(dialog("agent"));
			const mine = await w.as(({ edit, read }, ctx) =>
				edit.saveProtocol({ name: "Just Ann", description: "", ids: [sure(read.agents.value[0]).id] }, ctx),
			);
			assert.ok(mine.id);
			await h.click(text("a", "Kurowire library"));
			await h.there("[data-kurowire-library]");
			const deletes = `js:[...document.querySelectorAll("[data-kurowire-library] article")].find((each) => each.textContent.includes("Just Ann"))?.querySelector("[data-kurowire-protocol-way=delete]")`;
			await h.reach(deletes);
			await h.click(deletes);
			await h.says(dialog("delete"), "Agents, cells and notes that came from it stay");
			await h.key("Escape");
			await h.gone(dialog("delete"));
			assert.ok((await saved(() => true)).some(({ name }) => name === "Just Ann"));
			await h.click(deletes);
			await h.click(submit("delete"));
			await saved((all) => all.every(({ name }) => name !== "Just Ann"));
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("the menus", () => {
		before(() =>
			start(async () => {
				await w.add("Ann", ["Done.", "Heard.", "Heard."], { x: 0, y: 0, operator: true });
				for (const [n, name] of ["Bob", "Cy"].entries()) {
					await w.add(name, ["Heard.", "Heard."], { x: (n + 1) * 520, y: 0 });
				}
				await h.thereAre(3, `${CARD} [data-composer-field]`);
			}),
		);
		beforeEach(() => h.calm());
		after(() => d?.close());
		const onCard = async (name: string, words: string) => {
			await h.menuOn(head(name));
			await h.choose(words);
		};
		const onGrid = async (words: string) => {
			await h.menuAt(await h.bare());
			await h.choose(words);
		};

		it("opens an agent large, edits it, and starts a daemon for it", async () => {
			await onCard("Bob", "Open large");
			await h.there(`${LARGE} [data-composer-field]`);
			// A press on the dark beside it closes it.
			const { left, top, height } = await h.box(LARGE);
			await h.point({ x: left + 12, y: top + height / 2 });
			await h.gone(LARGE);
			await onCard("Bob", "Edit role and name");
			await h.role("Critic");
			await h.click(submit("agent"));
			await w.settled("agents", (all) => named(all, "Bob").role === "Critic");
			await onCard("Bob", "Start a daemon");
			await h.see(`${found(`${dialog("daemons")} select`)}.selectedOptions[0].textContent === "Bob"`);
			await h.key("Escape");
			await h.gone(dialog("daemons"));
		});
		it("has the keys in the message box of an agent opened large, from the first one on", async () => {
			const box = `${LARGE} [data-composer-field]`;
			const sectors = (await w.settled("sectors")).length;
			/** Types as a person does: each letter is a key the grid has something for. */
			const types = async (words: string) => {
				for (const letter of words) {
					await h.key(letter);
				}
			};
			const opens = [
				async () => {
					await h.click(head("Bob"));
					await h.gridKey("f");
				},
				() => onCard("Bob", "Open large"),
				() => h.twice(head("Bob")),
			];
			for (const open of opens) {
				await open();
				// At once, though its conversation may only now come.
				await types("tab in. ");
				await h.there(box);
				await types("nail");
				await h.says(box, "tab in. nail");
				assert.equal(await h.has("[data-kurowire-dialog]"), false, "a letter opened something");
				await h.see(`${found(box)}.contains(document.activeElement)`);
				// With something written there Escape leaves it, and closes it once the box is empty.
				await h.key("Escape");
				assert.ok(await h.has(LARGE));
				for (const _letter of "tab in. nail") {
					await h.key("Backspace");
				}
				await h.key("Escape");
				await h.gone(LARGE);
			}
			assert.equal((await w.settled("sectors")).length, sectors);
			// Closed, the keys are the grid's again.
			await h.key("/");
			await h.there(dialog("find"));
			await h.key("Escape");
			await h.gone(dialog("find"));
		});
		it("makes an agent an operator in its dialog, and none again", async () => {
			for (const operator of [true, false]) {
				await onCard("Cy", "Edit role and name");
				await h.click('[data-kurowire-toggle="operator"]');
				await h.click(submit("agent"));
				await h.gone(dialog("agent"));
				await w.settled("agents", (all) => named(all, "Cy").operator === operator);
			}
		});
		it("writes to several at once, by the button and by the keys", async () => {
			await h.select("Bob", "Cy");
			await onCard("Bob", "Write to 2 agents");
			await h.click(field("write"));
			await h.write("Both of you, listen");
			await h.key("Enter", { meta: true });
			await h.gone(dialog("write"));
			for (const name of ["Bob", "Cy"]) {
				await h.says(card(name), "Both of you, listen");
			}
		});
		it("groups from the menu, sees to the cell from its own, and dissolves it", async () => {
			await h.select("Bob", "Cy");
			await onCard("Bob", "Group into a cell");
			await h.there(`${CELL} ${member("Cy")}`);
			await h.calm();
			await h.menuOn(`${CELL} header`);
			await h.choose("Spawn an agent in it");
			await h.there(dialog("agent"));
			assert.match(await h.words(dialog("agent")), /Nobody in a cell spawns agents/u);
			await h.fill(field("name"), "Dee");
			await h.click(submit("agent"));
			await h.there(`${CELL} ${member("Dee")}`);
			await h.calm();
			await h.click(`${CELL} header [data-kurowire-cell-menu]`);
			await h.choose("Edit goal, lead and notes");
			await h.fill(field("goal"), "Settle it");
			await h.pick(field("lead"), (await w.agent("Ann")).id);
			await h.click(`${dialog("cell")} [data-hue="amber"]`);
			await h.click(submit("cell"));
			const ann = await w.agent("Ann");
			const [cell] = await w.settled("cells", ([one]) => one?.goal === "Settle it" && one.hue === "amber");
			assert.equal(sure(cell).spawner, ann.id);
			await h.calm();
			await h.menuOn(`${CELL} header`);
			await h.choose("Dissolve it, keep the agents");
			await h.agree("dissolve");
			await w.settled("cells", (all) => all.length === 0);
			const dee = await w.agent("Dee");
			await w.as(({ edit }, ctx) => edit.remove({ ids: [dee.id], archive: true }, ctx));
		});
		it("offers all of it on the bare grid", async () => {
			for (const [words, name] of [
				["Spawn agent", "agent"],
				["New cell", "cell"],
				["Add something already here", "existing"],
				["Protocols", "settings"],
			] as const) {
				await onGrid(words);
				await h.there(dialog(name));
				await h.key("Escape");
				await h.gone(dialog(name));
			}
			await w.as(async ({ edit }, ctx) => {
				const bob = await w.agent("Bob");
				await edit.place({ boxes: [{ id: bob.id, x: 40, y: 60 }] }, ctx);
			});
			await nap(300);
			await onGrid("Tidy up");
			await w.settled("agents", (all) => {
				const [ann, bob] = [named(all, "Ann"), named(all, "Bob")];
				return Math.abs(ann.x - bob.x) >= 420 || Math.abs(ann.y - bob.y) >= 520;
			});
			await onGrid("Fit the sector");
			await nap(400);
			await h.see(
				`[...document.querySelectorAll("[data-kurowire-card]")].every((each) => { const box = each.getBoundingClientRect(); return box.top >= 0 && box.bottom <= innerHeight; })`,
			);
		});
		it("cuts an uplink from its own menu, puts it back by undo, and opens its card by the keys", async () => {
			const [ann, bob] = [await w.agent("Ann"), await w.agent("Bob")];
			await w.as(({ edit }, ctx) => edit.link({ a: ann.id, b: bob.id }, ctx));
			await h.there("[data-kurowire-link]");
			await h.menuAt(await h.onUplink());
			await h.choose("Cut the uplink");
			await w.settled("links", (all) => all.length === 0);
			await h.gridKey("z", { meta: true });
			await w.settled("links", (all) => all.length === 1);
			await h.focus("[data-kurowire-link]");
			await h.key("Enter");
			await h.there("[data-kurowire-cut]");
			await h.click(text("button", "Close"));
			await h.gone("[data-kurowire-cut]");
			await w.as(({ edit }, ctx) => edit.unlink({ a: ann.id, b: bob.id }, ctx));
		});
		it("goes to an agent's session, and back to the grid", async () => {
			await onCard("Cy", "Go to its session");
			await h.see(`location.pathname.includes(${JSON.stringify((await w.agent("Cy")).id)})`);
			await h.click(text("a", "Kurowire"));
			await h.there(card("Cy"));
		});
		it("removes an agent and puts it back by the word on it", async () => {
			await onCard("Cy", "Remove Cy");
			await h.agree("remove");
			await h.gone(card("Cy"));
			await h.click(onMessage("Cy removed"));
			await h.there(card("Cy"));
			await h.click('[data-kurowire-toast] [aria-label="Dismiss"]');
			await h.see(`${countOf("[data-kurowire-toast]")} <= 1`);
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("what has a name, and when", () => {
		before(() => start(() => w.add("Ann", [call("bash", { command: "sleep 60" }), "ok"], { x: 0, y: 0 })));
		beforeEach(() => h.calm());
		after(() => d?.close());

		it("says that a cell's name is taken before anything is done, by a cell or an agent", async () => {
			await w.as(async ({ edit }, ctx) => {
				await edit.makeCell({ name: "Crew", members: [], x: 700, y: 0 }, ctx);
				await edit.makeCell({ name: "Second", members: [], x: 700, y: 500 }, ctx);
			});
			const second = text(`${CELL} header button`, "Second");
			await h.there(second);
			await h.fit();
			const isOff = async (name: string) => assert.equal(await h.js(`${found(submit(name))}.disabled`), true);
			await h.menuOn(second);
			await h.choose("Edit goal, lead and notes");
			await h.fill(field("cell"), "crew");
			await h.says(dialog("cell"), "There is a cell named crew on this grid already");
			await isOff("cell");
			await h.key("Enter");
			await h.fill(field("cell"), "Ann");
			await h.says(dialog("cell"), "There is an agent named Ann on this grid already");
			await h.fill(field("cell"), "Second");
			await h.see(`!${found(submit("cell"))}.disabled`);
			await h.key("Escape");
			await h.gone(dialog("cell"));
			await h.menuAt(await h.bare());
			await h.choose("New cell");
			await h.fill(field("cell"), "Crew");
			await h.says(dialog("cell"), "There is a cell named Crew on this grid already");
			await isOff("cell");
			await h.shot("name-taken");
			await h.calm();
			// The same of an agent, new or there already.
			await h.gridKey("a");
			await h.fill(field("name"), "Crew");
			await h.says(dialog("agent"), "There is a cell named Crew on this grid already");
			await isOff("agent");
			await h.calm();
			await h.menuOn(head("Ann"));
			await h.choose("Edit role and name");
			await h.fill(field("name"), "Crew");
			await h.says(dialog("agent"), "There is a cell named Crew on this grid already");
			await isOff("agent");
			await h.calm();
			// Written over where it stands, it is refused as it is saved.
			await h.twice(second);
			await h.over("Crew");
			await h.key("Enter");
			await h.there(
				text("[data-kurowire-toast]", "There is a cell named Crew on this grid already; pick another name"),
			);
			const names = (await w.settled("cells")).map(({ name }) => name);
			assert.deepEqual(names, ["Crew", "Second"]);
		});
		it("says why a daemon's turn was left out: it was missed, or its agent was busy", async () => {
			const { id: ann } = await w.agent("Ann");
			await w.as(({ edit }, ctx) =>
				edit.putDaemon({ name: "Digest", prompt: "Go", to: ann, rule: { kind: "every", minutes: 60 } }, ctx),
			);
			/** Has its turn be due `ago` milliseconds before now. */
			const due = async (ago: number) => {
				const next = (Date.now() - ago) as EpochMs;
				const late = (now: Board) => ({ ...now, daemons: now.daemons.map((one) => ({ ...one, next })) });
				await w.asServer((root) => editBoard(w.grid, late, root));
			};
			const hours = 3_600_000;
			await due(3 * hours);
			await h.click("[data-kurowire-more]");
			await h.choose("Daemons");
			await h.says(dialog("daemons"), "missed, Pi was off or the grid frozen");
			assert.match(await h.words(dialog("daemons")), /last [23]h/u);
			await h.shot("daemon-missed");
			// Nothing is sent for it, and its next turn counts.
			assert.deepEqual(await w.said(ann), []);
			await w.settled("daemons", ([one]) => (one?.next ?? 0) > Date.now());
			await w.tell(ann, "Work");
			await h.see(`document.querySelector('${card("Ann")}')?.dataset.tone === "working"`);
			await due(0);
			await h.says(dialog("daemons"), "skipped, it was busy");
			await h.click(`${dialog("daemons")} [aria-label^="Run now"]`);
			await w.settled("daemons", ([one]) => one?.outcome === "sent");
			await h.gone(text(`${dialog("daemons")} small`, "skipped"));
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("notes and other things", () => {
		before(() => start(() => w.add("Ann", ["ok"], { x: 0, y: 0 })));
		beforeEach(() => h.calm());
		after(() => d?.close());

		it("adds a note from the dock, opens it large and closes it", async () => {
			await h.click("[data-kurowire-add-note]");
			await h.there(dialog("note"));
			await h.write("Findings");
			await h.key("Enter");
			await h.there(NOTE);
			await h.calm();
			await h.menuOn(`${NOTE} header strong`);
			await h.choose("Open large");
			await h.there(LARGE);
			await h.says(LARGE, "Findings");
			await h.shot("note-large");
			await h.gridKey("Escape");
			await h.gone(LARGE);
			await h.click(`${NOTE} header strong`);
			await h.gridKey("f");
			await h.there(LARGE);
			await h.gridKey("f");
			await h.gone(LARGE);
		});
		it("keeps the caret in a note while other agents arrive", async () => {
			await h.editNote();
			let said = "";
			for (let n = 0; n < 6; n++) {
				await w.as(({ edit }, ctx) => edit.addAgent({ name: `New ${n}`, x: 520 + n * 60, y: n * 40 }, ctx));
				// Without a pause: a card takes the caret for some milliseconds only, and what is typed then is what gets lost.
				for (let word = 0; word < 40; word++) {
					await h.write(`${n}.${word} `);
					said += `${n}.${word} `;
					await nap(8);
				}
			}
			await nap(400);
			const holds = await h.words(EDITOR);
			assert.ok(holds.includes(said.trim()), `it holds ${holds}`);
			assert.equal(await h.count("[data-kurowire-dialog]"), 0);
			const added = (await w.agents()).filter(({ name }) => name.startsWith("New")).map(({ id }) => id);
			await w.as(({ edit }, ctx) => edit.remove({ ids: added, archive: true }, ctx));
			await nap(300);
		});
		it("goes to the document itself, and comes back", async () => {
			const was = await h.js<string>("location.pathname");
			await h.menuOn(`${NOTE} header strong`);
			await h.choose("Go to it");
			await h.see(`location.pathname !== ${JSON.stringify(was)}`);
			await h.js("history.back()");
			await h.there(NOTE);
		});
		it("takes a note off the grid, not out of the project, and puts it back from what is here", async () => {
			const [pin] = await w.settled("pins", (all) => all.length === 1);
			await h.menuOn(`${NOTE} header strong`);
			await h.choose("Take off the grid");
			await h.agree("remove");
			await w.settled("pins", (all) => all.length === 0);
			await w.link.root(async (ctx) => {
				const document = await ctx.get(DocumentKind.contract, {
					workspace: w.home,
					thing: sure(pin).thing as never,
				});
				assert.ok(withTicks(document, "read"), "the document went too");
			}, context);
			await h.gridKey("z", { meta: true });
			await w.settled("pins", ([one]) => one?.id === sure(pin).id);
			await h.gridKey("z", { meta: true, shift: true });
			await h.agree("remove");
			await w.settled("pins", (all) => all.length === 0);
			await h.click("[data-kurowire-more]");
			await h.choose("Add something already here");
			await h.write("Findings");
			await h.click(text(`${dialog("existing")} button`, "Findings"));
			await w.settled("pins", ([one]) => one?.thing === sure(pin).thing);
		});
		it("is as large as what is written in it, whatever that is, and scrolls once that is long", async () => {
			const texts: Readonly<Record<string, string>> = {
				Decision:
					"## Decision\n\nWe keep SQLite. It is **enough** for what we store, and nobody has to run anything.\n\n> Postgres was looked at in October, see [the notes](https://example.com/notes/october/postgres).\n\n---\n\nAsk Tane before you change `store.ts`.",
				Release:
					"# Release\n\n| Who | What they do for the release | When it is due | Notes |\n| --- | --- | --- | --- |\n| Ann | Build the login page and its tests | Monday morning | Needs the design first |\n| Bob | Review everything that comes in | Tuesday | Out on Wednesday |",
				Commands:
					"How to run it:\n\n```sh\nnpm ci\nnpm run check\nPI_ROAM_BROWSER_TESTS=1 npm test -- --only=focus\n```\n\nThen look at the pictures.",
				Lines: Array.from({ length: 12 }, (_, n) => `Line ${n}, by itself  `).join("\n"),
				Plain: "Who | What | When\n--- | --- | ---\nAnn | Login | Monday\nBob | Review | Tuesday\nCid | Release | Friday",
				Loud: "READ THIS BEFORE YOU MERGE ANYTHING INTO MAIN. ".repeat(6),
				Drawn: "```mermaid\ngraph TD\nPlan-->Build\nBuild-->Review\nReview-->Merge\n```",
				Tasks: "## Tasks\n\n- [x] One\n- [ ] Two, which takes more words than a line of it has room for\n  - with a part of it\n  - and another\n\n1. First\n2. Then",
			};
			for (const [index, [name, words]] of Object.entries(texts).entries()) {
				await w.as(({ edit }, ctx) => edit.addNote({ name, text: words, x: index * 700, y: 1200 }, ctx));
			}
			await w.as(({ edit }, ctx) =>
				edit.addNote({ name: "Everything", text: "Much was said here.\n\n".repeat(80), x: 5600, y: 1200 }, ctx),
			);
			/** How much of a note's text is out of its sight, and how much room is left below it. */
			const room = (name: string) =>
				h.js<{ hidden: number; aside: number; left: number }>(`(() => {
					const card = document.querySelector(${JSON.stringify(card(name))});
					const text = card.querySelector("[data-markdown-documents-text]");
					const around = text.parentElement.closest("[data-kurowire-scrolls] > *");
					const scale = card.getBoundingClientRect().height / card.offsetHeight;
					const last = [...text.querySelectorAll("*")].reduce((low, each) => Math.max(low, each.getBoundingClientRect().bottom), 0);
					const wide = [...text.querySelectorAll("pre, table")].map((each) => each.getBoundingClientRect().right);
					return {
						hidden: around.scrollHeight - around.clientHeight,
						aside: (Math.max(0, ...wide) - card.getBoundingClientRect().right) / scale,
						left: (card.getBoundingClientRect().bottom - last) / scale,
					};
				})()`);
			for (const name of Object.keys(texts)) {
				await h.calm();
				await h.click(card(name));
				await h.gridKey("@", { shift: true });
				await h.there(`${card(name)} [data-markdown-documents-text]${name === "Drawn" ? " svg" : ""}`);
				await nap(500);
				const { hidden, aside, left } = await room(name);
				assert.ok(hidden <= 0 && aside <= 0 && left < 90, `${name}: ${JSON.stringify({ hidden, aside, left })}`);
				await h.shot(`note-${name.toLowerCase()}`);
			}
			assert.equal(named(await w.settled("pins"), "Everything").h, 640);
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("who sees a note", () => {
		let blog: World;
		const tag = (name: string) => `${card(name)} [data-kurowire-scope]`;
		const says = (name: string, scope: string) => h.there(`${card(name)} [data-kurowire-scope="${scope}"]`);
		const pick = async (scope: string) => {
			await h.click(`[data-kurowire-scope-of="${scope}"]`);
			await h.gone("[data-kurowire-scope-of]");
		};
		const scopeOf = async (name: string, scope: string) => {
			await w.settled("pins", (all) => all.some((pin) => pin.name === name && pin.scope === scope));
			await says(name, scope);
		};
		const opens = async (of: World) => {
			await h.page.open(addressOf(of));
			await h.there(STAGE);
		};
		before(() =>
			start(async () => {
				const ann = await w.add("Ann", ["ok"], { x: 0, y: 0 });
				await w.as(({ edit }, ctx) => edit.makeCell({ name: "Pair", members: [ann] }, ctx));
				await w.as(({ edit }, ctx) => edit.addNote({ name: "Style", text: "# Style", x: 520, y: 0 }, ctx));
				blog = await world(h.page.server, { name: "Blog" });
				await says("Style", "grid");
			}),
		);
		beforeEach(() => h.calm());
		after(async () => {
			await blog?.close();
			await d?.close();
		});

		it("is a tag beside its name: a press on it changes that, and an undo changes it back", async () => {
			await h.click(tag("Style"));
			await h.there("[data-kurowire-scope-of]");
			await h.shot("note-scope");
			await pick("linked");
			await scopeOf("Style", "linked");
			await h.there(text("*", "Only linked agents see Style now"));
			await h.gridKey("z", { meta: true });
			await scopeOf("Style", "grid");
			// The one it has is no change.
			await h.click(tag("Style"));
			await pick("grid");
			await scopeOf("Style", "grid");
		});
		it("opens its menu by a press, and by two never the note itself", async () => {
			await h.twice(tag("Style"));
			await nap(300);
			assert.equal(await h.count(LARGE), 0);
		});
		it("is chosen as a note is made, and is whom it is made for where that is somebody", async () => {
			await h.click("[data-kurowire-add-note]");
			await h.there(dialog("note"));
			await h.write("Aside");
			await h.click('[data-kurowire-scope-pick="linked"]');
			await h.click(submit("note"));
			await scopeOf("Aside", "linked");
			await h.calm();
			await h.click(`${CELL} [data-kurowire-cell-notes]`);
			await h.choose("New note for it");
			await h.there('[data-kurowire-scope-pick="linked"][data-pressed]');
			await h.write("Theirs");
			await h.key("Enter");
			await scopeOf("Theirs", "linked");
		});
		it("is every grid when it is global: another project's shows it from its own list of them", async () => {
			await h.menuOn(head("Style"));
			await pick("global");
			await h.says(dialog("scope"), "Every agent on every grid is told of it");
			await h.key("Escape");
			await h.gone(dialog("scope"));
			await scopeOf("Style", "grid");
			await h.menuOn(head("Style"));
			await pick("global");
			await h.click(submit("scope"));
			await scopeOf("Style", "global");
			await opens(blog);
			assert.equal(await h.count(NOTE), 0);
			await h.gridKey("n");
			await h.there(dialog("note"));
			await h.shot("note-globals");
			await h.click('[data-kurowire-global="Style"]');
			await says("Style", "global");
			await h.there(`${card("Style")} [data-markdown-documents-text]`);
			assert.equal(sure((await blog.settled("pins", (all) => all.length === 1))[0]).scope, "global");
			// Shown here already, it isn't offered again.
			await h.gridKey("n");
			await h.there(dialog("note"));
			assert.equal(await h.count("[data-kurowire-global]"), 0);
			await h.key("Escape");
		});
		it("says that a global one is the person's to edit, until the grid's settings let its agents", async () => {
			await opens(w);
			/** Waits until what "Global" says of itself ends with `words`. */
			const isSaid = async (words: string) => {
				await h.click(tag("Style"));
				await h.there(
					text('[data-kurowire-scope-of="global"] small', `Every agent on every grid, in any project. ${words}`),
				);
				await h.key("Escape");
				await h.gone("[data-kurowire-scope-of]");
			};
			await isSaid("Only you edit it");
			await h.click("[data-kurowire-more]");
			await h.choose("Settings");
			await h.there(dialog("settings"));
			await h.shot("settings-globals");
			await h.click(`${dialog("settings")} [data-kurowire-toggle="agents-edit-globals"]`);
			await h.click(text(`${dialog("settings")} button`, "Done"));
			await w.settled("settings", (all) => all.agentsEditGlobals);
			await isSaid("Agents here may edit it");
		});
		it("asks before other projects' grids lose it", async () => {
			await opens(w);
			await h.click(tag("Style"));
			await pick("grid");
			await h.there(dialog("scope"));
			await h.says(dialog("scope"), "a grid in another project");
			await h.shot("note-scope-asks");
			await h.key("Escape");
			await h.gone(dialog("scope"));
			await scopeOf("Style", "global");
			await h.click(tag("Style"));
			await pick("grid");
			await h.click(submit("scope"));
			await scopeOf("Style", "grid");
			await blog.settled("pins", (all) => all.length === 0);
		});
		it("asks as it is undone and done again, too", async () => {
			await h.calm();
			await h.click(tag("Style"));
			await pick("global");
			await h.click(submit("scope"));
			await scopeOf("Style", "global");
			await h.gridKey("z", { meta: true });
			await scopeOf("Style", "grid");
			await h.gridKey("z", { meta: true, shift: true });
			await h.says(dialog("scope"), "Every agent on every grid is told of it");
			await h.key("Escape");
			await h.gone(dialog("scope"));
			await scopeOf("Style", "grid");
			await h.gridKey("z", { meta: true, shift: true });
			await h.click(submit("scope"));
			const [style] = await w.settled("pins", (all) => all.some(({ scope }) => scope === "global"));
			const { thing, kind } = sure(style);
			await blog.as(({ edit }, ctx) =>
				edit.pin({ thing, kind, name: "Style", sector: "core", w: 300, h: 300 }, ctx),
			);
			for (const way of ["Escape", "yes"]) {
				await h.gridKey("z", { meta: true });
				await h.says(dialog("scope"), "a grid in another project");
				await scopeOf("Style", "global");
				await (way === "Escape" ? h.key("Escape") : h.click(submit("scope")));
				await h.gone(dialog("scope"));
			}
			await scopeOf("Style", "grid");
			await blog.settled("pins", (all) => all.length === 0);
			// The other way round: it was global, and is made this grid's again.
			await h.gridKey("z", { meta: true, shift: true });
			await h.click(submit("scope"));
			await scopeOf("Style", "global");
			await h.click(tag("Style"));
			await pick("grid");
			await scopeOf("Style", "grid");
			await h.gridKey("z", { meta: true });
			await h.says(dialog("scope"), "Every agent on every grid is told of it");
			await h.click(submit("scope"));
			await scopeOf("Style", "global");
			await blog.as(({ edit }, ctx) =>
				edit.pin({ thing, kind, name: "Style", sector: "core", w: 300, h: 300 }, ctx),
			);
			await h.gridKey("z", { meta: true, shift: true });
			await h.says(dialog("scope"), "a grid in another project");
			await scopeOf("Style", "global");
			await h.click(submit("scope"));
			await scopeOf("Style", "grid");
			await blog.settled("pins", (all) => all.length === 0);
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("the view", () => {
		before(() =>
			start(async () => {
				await w.add("Ann", ["Answer."], { x: 0, y: 0 });
				await w.add("Bob", ["Answer."], { x: 520, y: 0, operator: true });
				await w.add("Cy", ["Answer."], { x: 1040, y: 0 });
				await h.thereAre(3, `${CARD} [data-composer-field]`);
			}),
		);
		beforeEach(() => h.calm());
		after(() => d?.close());

		const zoom = () => h.js<number>(`Number(document.querySelector("[data-kurowire-zoom]").dataset.kurowireZoom)`);

		it("zooms by its buttons and by the keys, to the same steps", async () => {
			const first = await zoom();
			await h.click('[aria-label="Zoom out"]');
			const out = await zoom();
			assert.ok(out < first);
			await h.click('[aria-label="Zoom in"]');
			assert.equal(await zoom(), first);
			await h.click("[data-kurowire-zoom]");
			assert.equal(await zoom(), 100);
			await h.gridKey("-");
			assert.equal(await zoom(), 80);
			await h.gridKey("=");
			assert.equal(await zoom(), 100);
			await h.gridKey("-");
			await h.gridKey("0");
			assert.equal(await zoom(), 100);
		});
		it("zooms by the wheel with a key held, at the cursor", async () => {
			const first = await zoom();
			await h.wheel(await h.bare(), { down: -40 }, { meta: true });
			await nap(200);
			assert.ok((await zoom()) > first);
		});
		it("fits what is selected, and moves about while Space is held", async () => {
			await h.select("Ann");
			await h.gridKey("@", { shift: true });
			await nap(450);
			const [ann, stage] = [await h.box(card("Ann")), await h.box(STAGE)];
			const aside = (ann.left + ann.right) / 2 - (stage.left + stage.right) / 2;
			assert.ok(Math.abs(aside) < 120, `it stands ${aside} from the middle`);
			await h.calm();
			const [was, at] = [await h.view(), await h.bare()];
			await h.focus(STAGE);
			await h.hold(" ");
			await h.drag(at, [{ x: at.x + 90, y: at.y - 60 }]);
			await h.letGo(" ");
			assert.notEqual(await h.view(), was);
			assert.equal(await h.count(SELECTED), 0, "it drew a marquee");
			const moved = await h.view();
			const again = await h.bare();
			await h.drag(again, [{ x: again.x + 30, y: again.y + 10 }]);
			assert.equal(await h.view(), moved, "the grid still moves with Space let go");
		});
		it("takes the hand and the arrow by their keys", async () => {
			await h.gridKey("h");
			await h.there('[data-kurowire-tool="hand"][aria-pressed="true"]');
			await h.gridKey("v");
			await h.there('[data-kurowire-tool="select"][aria-pressed="true"]');
		});
		it("selects all by the keys, uplinks them with L, and takes that back and does it again", async () => {
			await h.gridKey("a", { meta: true });
			await h.thereAre(3, SELECTED);
			await h.gridKey("l");
			await w.settled("links", (all) => all.length === 3);
			for (let n = 0; n < 3; n++) {
				await h.gridKey("z", { meta: true });
			}
			await w.settled("links", (all) => all.length === 0);
			for (let n = 0; n < 3; n++) {
				await h.gridKey("z", { meta: true, shift: true });
			}
			await w.settled("links", (all) => all.length === 3);
			for (let n = 0; n < 3; n++) {
				await h.gridKey("z", { meta: true });
			}
			await w.settled("links", (all) => all.length === 0);
		});
		it("goes round those that need the person with the full stop", async () => {
			await h.gridKey(".");
			await h.see(`document.body.textContent.includes("No agent needs you now")`);
			// An answer one is looking at waits for nobody: these come while the cards are collapsed.
			await h.gridKey("C", { shift: true });
			for (const name of ["Ann", "Cy"]) {
				await w.tell((await w.agent(name)).id, "Go");
			}
			await h.see(`document.querySelector("[data-kurowire-next]")?.textContent === "2 for you"`);
			const chosen = () => h.js<string>(`${found(SELECTED)}?.dataset.kurowireName ?? ""`);
			await h.gridKey(".");
			const first = await chosen();
			await h.click("[data-kurowire-next]");
			const second = await chosen();
			assert.deepEqual(sorted([first, second]), ["Ann", "Cy"]);
			await h.gridKey("C", { shift: true });
		});
		it("finds with the arrows, and by a press, and says when there is nobody", async () => {
			await h.gridKey("/");
			await h.there(dialog("find"));
			await h.key("ArrowDown");
			await h.key("ArrowDown");
			await h.key("ArrowUp");
			await h.key("Enter");
			await h.there(`${card("Bob")}[data-selected]`);
			await h.gridKey("/");
			await h.click(text(`${dialog("find")} button`, "Cy"));
			await h.there(`${card("Cy")}[data-selected]`);
			await h.gridKey("/");
			await h.write("zzz");
			await h.says(dialog("find"), "No agent by that name");
			await h.key("Escape");
		});
		it("wears and takes off the neon theme and the collapse from its settings", async () => {
			for (const theme of ["neon", "pi"]) {
				await h.click("[data-kurowire-more]");
				await h.choose("Settings");
				await h.click(section("look"));
				await h.click(`${panel("look")} [data-kurowire-theme-choice="${theme}"]`);
				await h.see(`(document.documentElement.dataset.kurowireTheme ?? "pi") === "${theme}"`);
				await h.key("Escape");
				await h.gone(dialog("settings"));
			}
			await h.click("[data-kurowire-more]");
			await h.click("[data-kurowire-collapse-all]");
			await h.thereAre(3, `${CARD}[data-collapsed]`);
			await h.click('[aria-label="Collapse every agent"]');
			await h.thereAre(0, `${CARD}[data-collapsed]`);
		});
		it("keeps what this browser remembered under the plugin's former name", async () => {
			await h.js(`(() => {
				localStorage.removeItem("pasevin.kurowire.theme");
				localStorage.setItem("ghost.kurowire.neon", "on");
				localStorage.setItem("ghost.kurowire.seen.someone", "7");
				localStorage.setItem("ghost.kurowire.camera.gone.core", "{}");
			})()`);
			await h.page.open(addressOf(w));
			await h.see(`document.documentElement.dataset.kurowireTheme === "neon"`);
			assert.deepEqual(
				await h.js(`Object.keys(localStorage).filter((key) => key.startsWith("ghost.kurowire"))`),
				[],
			);
			assert.equal(await h.js(`localStorage.getItem("pasevin.kurowire.seen.someone")`), "7");
			assert.equal(await h.js(`localStorage.getItem("pasevin.kurowire.camera.gone.core")`), null);
			await h.there(card("Cy"));
			await h.gridKey("N", { shift: true });
			await h.see("document.documentElement.dataset.kurowireTheme === undefined");
		});
		it("offers every command in Pi's command menu, and freezes from there", async () => {
			const row = `js:[...document.querySelectorAll('[data-command-menu] [role="option"]')].find((each) => each.textContent.includes("Freeze or unfreeze"))`;
			await h.select("Ann");
			await h.gridKey("k", { meta: true });
			await h.there("[data-command-menu] input");
			// Its field keeps its own keys: neither goes to the cards behind it.
			await h.write("Kurowire");
			await h.key("a", { meta: true });
			assert.equal(await h.count(SELECTED), 1, "Select all went to the grid behind");
			await h.over("freeze");
			await h.there(row);
			await h.shot("palette");
			await h.key("Enter");
			await w.settled("settings", ({ frozen }) => frozen);
			await h.click("[data-kurowire-unfreeze]");
			await w.settled("settings", ({ frozen }) => !frozen);
			await h.gridKey("k", { meta: true });
			await h.there("[data-command-menu] input");
			await h.write("Daemons");
			await h.there(row.replace("Freeze or unfreeze", "Daemons of the grid"));
			await h.key("Enter");
			await h.there(dialog("daemons"));
			await h.key("Escape");
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("a swipe over cards", () => {
		const long = Array.from({ length: 60 }, (_, n) => `Line ${n}.`).join("\n\n");
		const FRAME = `${card("Dice")} iframe`;
		/** What scrolls in the note, and how far it is. */
		const SCROLLED = `[...document.querySelectorAll('${card("Long")} *')].flatMap((each) => [each, ...(each.shadowRoot?.querySelectorAll("*") ?? [])]).reduce((most, each) => Math.max(most, each.scrollTop), 0)`;
		/** Turns the wheel at one place in steps, as a swipe does. */
		const swipe = async (at: Point, by: { right?: number; down?: number }, times = 6) => {
			for (let n = 0; n < times; n++) {
				await h.wheel(at, by);
				await nap(30);
			}
		};
		const over = () => nap(700);
		before(() =>
			start(async () => {
				await w.add("Ann", ["Answer."], { x: 0, y: 0 });
				await w.as(({ edit }, ctx) => edit.addNote({ name: "Long", text: long, x: 520, y: 0 }, ctx));
				const thing = await w.asServer(async (ctx) => {
					const html = `<button style="position:fixed;inset:0;width:100%" onclick="this.textContent='Pressed'">Roll</button>`;
					const by = { kind: "person", person: w.owner.person } as const;
					const things = await ctx.get(Things, {});
					return (
						await makeThing(things, WidgetKind, { workspace: w.home, name: "Dice", input: { html }, by }, ctx)
					).thing;
				});
				await w.as(({ edit }, ctx) =>
					edit.pin(
						{ thing, kind: WidgetKind.name, name: "Dice", sector: "core", x: 1040, y: 0, w: 400, h: 400 },
						ctx,
					),
				);
				await h.there(FRAME);
				await h.there(text(`${card("Long")} *`, "Line 3"));
			}),
		);
		beforeEach(async () => {
			await over();
			await h.calm();
		});
		after(() => d?.close());

		it("moves the grid on, whatever comes under the pointer", async () => {
			for (const name of ["Long", "Dice"]) {
				await h.calm();
				const [box, stage] = [await h.box(card(name)), await h.box(STAGE)];
				// Right above the card, which the swipe brings under the pointer.
				const at = { x: box.left + box.width / 2, y: box.top - 12 };
				assert.ok(at.y > stage.top, "there is no room above it");
				const scrolled = await h.js<number>(SCROLLED);
				await swipe(at, { down: 30 }, 8);
				await nap(60);
				const now = await h.box(card(name));
				assert.ok(Math.abs(box.top - now.top - 240) < 2, `${name} moved by ${box.top - now.top}, not 240`);
				assert.equal(await h.js(SCROLLED), scrolled);
				await over();
			}
		});
		it("scrolls what is in a card, and stops at its end", async () => {
			const [was, box] = [await h.view(), await h.box(card("Long"))];
			const at = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
			await swipe(at, { down: 900 }, 8);
			await over();
			assert.ok((await h.js<number>(SCROLLED)) > 100, "it didn't scroll");
			await swipe(at, { down: 60 });
			assert.equal(await h.view(), was, "the grid moved at the end of the text");
		});
		it("moves the grid from a card where nothing scrolls that way", async () => {
			for (const [name, by] of [
				["Long", { right: 20 }],
				["Ann", { down: 20 }],
			] as const) {
				const [was, box] = [await h.view(), await h.box(card(name))];
				await swipe({ x: box.left + box.width / 2, y: box.top + box.height / 2 }, by);
				await nap(60);
				assert.notEqual(await h.view(), was, `it stood still over ${name}`);
				await over();
			}
		});
		it("leaves a widget's button to the first press", async () => {
			await swipe(await h.bare(), { down: 5 });
			await over();
			await h.hover(await h.bare());
			await h.point(await h.at(FRAME));
			await nap(200);
			await h.shot("swipe-widget");
			assert.equal(await h.js(`document.activeElement === ${found(FRAME)}`), true);
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("daemons", () => {
		before(() =>
			start(async () => {
				await w.add("Ann", ["ok", "ok"], { x: 0, y: 0 });
				await w.add("Bob", ["ok", "ok"], { x: 520, y: 0 });
			}),
		);
		after(() => d?.close());
		it("sends on the days one picks, to whom one picks, at a time of one's own", async () => {
			await h.click("[data-kurowire-more]");
			await h.choose("Daemons");
			await h.pick(`${dialog("daemons")} select`, (await w.agent("Bob")).id);
			await h.click(`${dialog("daemons")} textarea`);
			await h.write("Report");
			for (const day of ["Mon", "Wed", "Fri", "Sun"]) {
				await h.click(text(`${dialog("daemons")} button`, day));
			}
			await h.pick(`${dialog("daemons")} [aria-label="Time"]`, "17:45");
			await h.click(submit("daemons"));
			const bob = await w.agent("Bob");
			const [daemon] = await w.settled("daemons", (all) => all.length === 1);
			assert.equal(sure(daemon).to, bob.id);
			const { rule } = sure(daemon);
			assert.deepEqual(rule.kind === "weekly" && [rule.days.toSorted((a, b) => a - b), rule.at], [
				[0, 2, 4],
				"17:45",
			]);
			await h.says(dialog("daemons"), "Bob · Tue, Thu, Sun at 17:45");
		});
		it("adds another, for once, which goes and is over", async () => {
			await h.click(text(`${dialog("daemons")} button`, "New daemon"));
			await h.click(`${dialog("daemons")} textarea`);
			await h.write("Once only");
			await h.click(text(`${dialog("daemons")} button`, "Once"));
			const at = new Date(Date.now() + 61_000);
			const local = new Date(at.getTime() - at.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
			await h.pick(`${dialog("daemons")} [aria-label="Day and time"]`, local);
			await h.click(submit("daemons"));
			const daemons = await w.settled("daemons", (all) => all.length === 2);
			assert.equal(named(daemons, "Once only").rule.kind, "once");
			await h.says(dialog("daemons"), "Once, ");
			await h.key("Escape");
			await h.click("[data-kurowire-more]");
			await h.there(item("Daemons (2 on)"));
			await h.key("Escape");
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("cells at work", () => {
		const slow = call("bash", { command: "sleep 45" });
		before(() =>
			start(async () => {
				await w.add("Boss", ["ok"], { x: -480, y: 0, operator: true });
				const { id: cell } = await w.as(({ edit }, ctx) =>
					edit.makeCell({ name: "Team", members: [], x: 0, y: 0, goal: "Work" }, ctx),
				);
				await w.add("Ann", [assign([{ to: "Bob", title: "Half", details: "x" }]), "Asked.", "All of it.", "ok"], {
					cell,
				});
				await w.add("Bob", ["Half done.", slow, "ok"], { cell });
				await w.as(({ edit }, ctx) => edit.addNote({ name: "Rules", text: "# Rules", x: 480, y: 0 }, ctx));
				await h.there(`${CELL} ${member("Bob")}`);
			}),
		);
		beforeEach(() => h.calm());
		after(() => d?.close());

		it("sparks between two of it as they give each other work", async () => {
			await h.click(`${CELL} p[data-kurowire-goal]`);
			await h.there(`${CELL}[data-selected], ${CELL} [data-selected]`);
			await h.gridKey("Enter");
			await h.there(dialog("write"));
			await h.write("Do it all");
			await h.click(submit("write"));
			await h.there("[data-kurowire-spark]");
			await w.tasks((all) => all.length === 1 && sure(all[0]).state === "done");
			await h.gone("[data-kurowire-spark]");
		});
		it("reads a note given by its menu, goes to it, and makes one for it", async () => {
			await h.click(`${CELL} [data-kurowire-cell-notes]`);
			await h.choose("Rules");
			await h.there('[data-kurowire-cell-note="Rules"]');
			await h.calm();
			await h.click('[data-kurowire-cell-note="Rules"]');
			await h.there(`${NOTE}[data-selected]`);
			await h.calm();
			await h.click(`${CELL} [data-kurowire-cell-notes]`);
			await h.choose("New note for it");
			await h.there(dialog("note"));
			await h.write("Log");
			await h.key("Enter");
			// There is room for one: the other is behind "+1", and goes to its card from there.
			await h.there("[data-kurowire-cell-more]");
			await h.calm();
			await h.click("[data-kurowire-cell-more]");
			await h.choose("Log");
			await h.there(`${card("Log")}[data-selected]`);
			await h.thereAre(1, SELECTED);
			// Taken off beside another one, and back: read by the cell again.
			await h.gridKey("Backspace");
			await h.agree("remove");
			await h.gone("[data-kurowire-cell-more]");
			await h.gridKey("z", { meta: true });
			await h.there("[data-kurowire-cell-more]");
			await w.settled("pins", (all) => all.length === 2);
		});
		it("opens one of it large by a double click on its row, and from beside the rows", async () => {
			await h.twice(`${CELL} ${member("Ann")} button`);
			await h.there(`${LARGE} [data-composer-field]`);
			await h.gridKey("Escape");
			await h.gone(LARGE);
			if ((await h.count(READER)) === 0) {
				await h.click(`${CELL} ${member("Ann")} button`);
			}
			await h.click(`${READER} [aria-label="Open Ann large"]`);
			await h.there(LARGE);
			await h.gridKey("Escape");
			await h.calm();
			await h.click("[data-kurowire-reader-close]");
			await h.gone(READER);
		});
		it("spawns one more by its foot, and stops all of it at once", async () => {
			await h.click(`${CELL} [data-kurowire-cell-add]`);
			await h.there(dialog("agent"));
			await h.key("Escape");
			await h.gone(dialog("agent"));
			await h.click(`${CELL} ${member("Bob")} button`);
			await h.click(`${READER} [data-composer-field] [contenteditable]`);
			await h.write("Keep busy");
			await h.key("Enter");
			// Escape in what one writes in would stop it already: that is Pi's.
			await h.there("[data-kurowire-working]");
			await h.menuOn(`${CELL} header button`);
			await h.choose("Stop the cell");
			await h.click(submit("stop"));
			await h.gone("[data-kurowire-working]");
		});
		it("edits one of it, which can't be an operator there", async () => {
			await h.click(`${CELL} ${member("Bob")} [data-kurowire-menu]`);
			await h.choose("Edit role and name");
			await h.says(dialog("agent"), "It and the others in Team all reach each other");
			assert.equal(await h.count(`${dialog("agent")} [data-kurowire-toggle="operator"]`), 0);
			await h.role("Critic");
			await h.click(submit("agent"));
			await w.settled("agents", (all) => named(all, "Bob").role === "Critic");
		});
		it("lets one out by its row's menu, and is removed with who is left, for good or by undo", async () => {
			await h.click(`${CELL} ${member("Bob")} [data-kurowire-menu]`);
			await h.choose("Take out of its cell");
			await w.settled("agents", (all) => named(all, "Bob").cell === null);
			await h.calm();
			await h.menuOn(`${CELL} header`);
			await h.choose("Remove it and its agents");
			await h.agree("remove");
			await w.settled("cells", (all) => all.length === 0);
			await h.click(onMessage("Team and its agent removed"));
			await w.settled("cells", (all) => all.length === 1);
			assert.notEqual((await w.agent("Ann")).cell, null);
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("sectors, the rest", () => {
		before(() => start(() => w.add("Ann", ["ok"], { x: 0, y: 0, operator: true })));
		beforeEach(() => h.calm());
		after(() => d?.close());
		const menu = async (name: string, words: string) => {
			await h.hover(await h.at(sectorRow(name)));
			await h.click(`[data-kurowire-sector-menu="${name}"]`);
			await h.choose(words);
		};

		it("opens one from the folded list, on a branch and from a commit one names", async () => {
			await h.click('[aria-label="Fold the sectors"]');
			await h.click('[aria-label="New sector"]');
			await h.there(dialog("sector"));
			await h.key("Escape");
			await h.gone(dialog("sector"));
			await h.click('[aria-label="Show the sectors"]');
			const sector = await w.as(({ edit }, ctx) => edit.openSector({ name: "Side" }, ctx));
			await h.click(sectorRow("Side"));
			// An empty sector asks for its own goal.
			await h.see(
				`document.querySelector("[data-kurowire-welcome] h2").textContent === "What should be done in Side?"`,
			);
			assert.match(await h.words("[data-kurowire-welcome]"), /git worktree/u);
			await writeFile(join(sector.workdir, "b.txt"), "b\n");
			await run(sector.workdir, "git", "add", "-A");
			await run(sector.workdir, "git", "commit", "-qm", "Add b");
		});
		it("is renamed and merged from its menu, who still works there named", async () => {
			await menu("Side", "Rename");
			await h.over("core");
			await h.key("Enter");
			await h.there(text("[data-kurowire-toast]", "There is a sector named core"));
			await h.there(sectorRow("Side"));
			await menu("Side", "Rename");
			await h.over("Aside");
			await h.key("Enter");
			const sectors = await w.settled("sectors", (all) => all.some(({ name }) => name === "Aside"));
			const { id } = named(sectors, "Aside");
			await w.add("Busy", [call("bash", { command: "sleep 45" }), "ok"], { sector: id });
			await h.click(sectorRow("Aside"));
			await h.click(composer("Busy"));
			await h.write("Work");
			await h.key("Enter");
			await h.there("[data-kurowire-working]");
			await menu("Aside", "Merge");
			await h.says(dialog("merge"), "Busy is at work. Its run ends");
			await h.key("Escape");
			await h.gone(dialog("merge"));
			await w.as(async ({ edit }, ctx) => edit.stop({ ids: [(await w.agent("Busy")).id] }, ctx));
			await h.gone("[data-kurowire-working]");
			await menu("Aside", "Merge");
			await h.click(submit("merge"));
			await h.gone(dialog("merge"));
			assert.equal(await run(w.folder, "git", "show", "HEAD:b.txt"), "b");
			await w.settled("sectors", (all) => all.length === 1);
		});
		it("starts a branch from the commit one names, and takes along what isn't committed", async () => {
			await writeFile(join(w.folder, "draft.txt"), "not yet\n");
			await run(w.folder, "git", "tag", "here");
			await h.gridKey("t");
			await h.click(field("sector"));
			await h.write("Draft");
			await h.click("[data-kurowire-branch] summary");
			await h.fill(`js:document.querySelectorAll("[data-kurowire-branch] input")[1]`, "here");
			await h.click(text(`${dialog("sector")} label`, "Copy uncommitted changes too"));
			await h.click(submit("sector"));
			await h.gone(dialog("sector"));
			const { workdir, id } = named(await w.settled("sectors", (all) => all.length === 2), "Draft");
			assert.equal(await readFile(join(workdir, "draft.txt"), "utf8"), "not yet\n");
			await w.as(({ edit }, ctx) => edit.closeSector({ id, discard: true }, ctx));
			await rm(join(w.folder, "draft.txt"));
			await w.settled("sectors", (all) => all.length === 1);
		});
		it("goes from the activity to who it names", async () => {
			const far = await w.as(({ edit }, ctx) => edit.openSector({ name: "Far", kind: "shared" }, ctx));
			await w.add("Eve", ["Here."], { sector: far.id });
			const [ann, eve] = [await w.agent("Ann"), await w.agent("Eve")];
			await w.scripted(ann.id, [assign([{ to: "Eve", title: "Small job", details: "x" }]), "Asked.", "Good."]);
			await h.click(sectorRow("Core"));
			await h.click(composer("Ann"));
			await h.write("Go");
			await h.key("Enter");
			await w.tasks((all) => all[0]?.state === "done");
			await h.calm();
			await h.click('[aria-label="Activity"]');
			await h.click(text("[data-kurowire-activity-panel] button", "Eve"));
			await h.there(card("Eve"));
			await h.click('[aria-label="Close the activity"]');
			await h.gone("[data-kurowire-activity-panel]");
			// Across sectors a card has a way to the other.
			await h.there("[data-kurowire-stub]");
			await h.click("[data-kurowire-stub]");
			await h.there(card("Ann"));
			assert.ok(eve);
		});
		it("says in the folded list where somebody has an answer nobody saw", async () => {
			const far = named(await w.settled("sectors"), "Far").id;
			const fay = await w.add("Fay", ["Look at me."], { sector: far });
			await h.click(sectorRow("Core"));
			await h.click('[aria-label="Fold the sectors"]');
			await w.tell(fay, "Go");
			await h.there(`[data-kurowire-to-sector="${far}"] [data-tone="answered"]`);
			await h.click('[aria-label="Show the sectors"]');
			await h.says(`[data-kurowire-to-sector="${far}"]`, "New answer from Fay");
			await w.as(({ edit }, ctx) => edit.remove({ ids: [fay], archive: true }, ctx));
		});
		it("tells of a refusal where it was asked, and changes nothing", async () => {
			await h.gridKey("t");
			await h.click(field("sector"));
			await h.write("Never");
			await h.click("[data-kurowire-branch] summary");
			await h.fill(`${dialog("sector")} [data-kurowire-branch] input`, "bad branch name");
			await h.click(submit("sector"));
			await h.see(
				`/branch|git/i.test(document.querySelector('${dialog("sector")} [role="alert"], ${dialog("sector")}').textContent) && document.querySelector('${dialog("sector")}') !== null`,
			);
			await nap(500);
			assert.equal(await h.count(dialog("sector")), 1, "it closed on a refusal");
			await h.shot("sector-refused");
			await h.key("Escape");
			await h.gone(dialog("sector"));
			assert.ok((await w.settled("sectors")).every(({ name }) => name !== "Never"));
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("a repository without a commit", () => {
		before(() =>
			start(async () => {
				await run(w.folder, "git", "update-ref", "-d", "HEAD");
				await run(w.folder, "git", "rm", "-rq", "--cached", ".");
			}),
		);
		after(() => d?.close());

		it("gets an empty first one where a sector is opened, once one says so", async () => {
			await h.gridKey("t");
			await h.click(field("sector"));
			await h.write("First");
			await h.click(submit("sector"));
			await h.says(dialog("sector"), "no commit yet");
			await h.click('[data-kurowire-toggle="seed"]');
			await h.click(submit("sector"));
			await h.gone(dialog("sector"));
			await h.there(sectorRow("First"));
			assert.equal(await run(w.folder, "git", "log", "--format=%s"), "Initial commit");
			assert.equal(await run(w.folder, "git", "ls-tree", "HEAD"), "");
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("what is done seldom", () => {
		const slow = call("bash", { command: "sleep 45" });
		let team = "";
		before(() =>
			start(async () => {
				const boss = await w.add("Boss", ["ok"], { x: -480, y: 0, operator: true, role: "Operator" });
				({ id: team } = await w.as(({ edit }, ctx) =>
					edit.makeCell({ name: "Team", members: [], x: 40, y: 0, goal: "Work", spawner: boss }, ctx),
				));
				await w.add("Ann", ["All of it.", "ok"], { cell: team });
				await w.add("Bob", ["ok", "ok"], { cell: team });
				await w.add("Cy", ["ok", "ok"], { x: 560, y: 0 });
				await w.add("Dee", ["ok", "ok"], { x: 560, y: 560 });
				await h.there(`${CELL} ${member("Bob")}`);
				await h.there(card("Dee"));
			}),
		);
		beforeEach(() => h.calm());
		after(() => d?.close());

		it("nudges to each side by the arrows, and ungroups by the keys", async () => {
			const { x, y } = await w.agent("Cy");
			await h.select("Cy");
			for (const [key, dx, dy] of [
				["ArrowRight", 1, 0],
				["ArrowDown", 0, 1],
				["ArrowLeft", -1, 0],
				["ArrowUp", 0, -1],
			] as const) {
				const from = await w.agent("Cy");
				await h.gridKey(key);
				await w.settled("agents", (all) => {
					const now = named(all, "Cy");
					return Math.sign(now.x - from.x) === dx && Math.sign(now.y - from.y) === dy;
				});
			}
			const back = await w.agent("Cy");
			assert.deepEqual([back.x, back.y], [x, y]);
			await h.click(`${CELL} p[data-kurowire-goal]`);
			await h.gridKey("g", { meta: true, shift: true });
			await h.agree("dissolve");
			await w.settled("cells", (all) => all.length === 0);
			await h.gridKey("z", { meta: true });
			await w.settled("cells", (all) => all.length === 1);
			await h.there(`${CELL} ${member("Bob")}`);
		});
		it("leaves the keys to the grid as the conversation of a card one pressed arrives", async () => {
			const there = await w.agents();
			for (const [n, name] of ["Eve", "Fay", "Gil", "Hal"].entries()) {
				await w.as(({ edit }, ctx) => edit.addAgent({ name, x: -480 + n * 200, y: 640 }, ctx));
				await h.there(head(name));
				const { left, top } = await h.box(head(name));
				await h.point({ x: left + 8, y: top + 6 });
				await h.there(`${card(name)} [data-composer-field]`);
				await nap(500);
				assert.equal(
					await h.js(`document.activeElement.closest("[data-composer-field]") === null`),
					true,
					`${name}'s field took the keys`,
				);
			}
			const more = (await w.agents()).filter(({ id }) => there.every((each) => each.id !== id));
			await w.as(({ edit }, ctx) => edit.remove({ ids: more.map(({ id }) => id), archive: true }, ctx));
			await w.settled("agents", (all) => all.length === there.length);
		});
		it("moves the view along when what opens beside a cell's rows would be off the window", async () => {
			await h.select("Boss");
			await h.gridKey("@", { shift: true });
			await nap(450);
			await h.click(`${CELL} ${member("Bob")} button`);
			await h.there(READER);
			await nap(450);
			const over = (await h.box(READER)).right - (await h.js<number>("innerWidth"));
			assert.ok(over <= 0, `${over} pixels of it are off the window`);
			await h.click("[data-kurowire-reader-close]");
			await h.gone(READER);
		});
		it("does no more by a quick double press on a button of a card's head", async () => {
			await h.twice(`${card("Cy")} [aria-label="Collapse Cy"]`);
			await nap(300);
			assert.equal(await h.count(LARGE), 0);
			if ((await h.count(collapsed("Cy"))) === 1) {
				await h.click(`${card("Cy")} [aria-label="Open Cy"]`);
			}
			await h.gone(collapsed("Cy"));
			await h.twice(`${card("Cy")} [data-kurowire-menu]`);
			await h.key("Escape");
			await nap(300);
			assert.equal(await h.count(LARGE), 0);
			await h.twice(`${card("Boss")} [data-kurowire-crew]`);
			await nap(300);
			assert.equal(await h.count(LARGE), 0);
			await h.there(`${CELL} ${member("Bob")}`);
		});
		it("collapses from the menu, opens again from it, and tidies by the button", async () => {
			await h.menuOn(head("Cy"));
			await h.choose("Collapse");
			await h.there(collapsed("Cy"));
			await h.menuOn(head("Cy"));
			await h.choose("Open the card");
			await h.gone(collapsed("Cy"));
			await w.as(async ({ edit }, ctx) =>
				edit.place({ boxes: [{ id: (await w.agent("Dee")).id, x: 580, y: 40 }] }, ctx),
			);
			await nap(300);
			await h.click('[aria-label="Tidy up"]');
			await w.settled("agents", (all) => {
				const [cy, dee] = [named(all, "Cy"), named(all, "Dee")];
				return Math.abs(cy.x - dee.x) >= cy.w || Math.abs(cy.y - dee.y) >= cy.h;
			});
			await h.gridKey("z", { meta: true });
			await w.settled("agents", (all) => named(all, "Dee").x === 580);
			await w.as(async ({ edit }, ctx) =>
				edit.place({ boxes: [{ id: (await w.agent("Dee")).id, x: 560, y: 560 }] }, ctx),
			);
			await nap(300);
		});
		it("names a cell with the caret put where one presses, and gives new ones names of their own", async () => {
			await h.twice(`${CELL} header button`);
			await h.there(`${CELL} header input`);
			await h.click(`${CELL} header input`);
			await h.there(`${CELL} header input`);
			await h.over("Crew");
			await h.key("Enter");
			await w.settled("cells", ([one]) => sure(one).name === "Crew");
			await h.calm();
			await h.select("Cy", "Dee");
			await h.gridKey("g", { meta: true });
			const cells = await w.settled("cells", (all) => all.length === 2);
			assert.equal(new Set(cells.map(({ name }) => name)).size, 2);
			await h.calm();
			await h.gridKey("z", { meta: true });
			await h.agree("dissolve");
			await w.settled("cells", (all) => all.length === 1);
		});
		it("takes back a choice of roles, of who joins and of notes before a cell is made", async () => {
			await h.menuAt(await h.bare());
			await h.choose("New cell");
			await h.click("[data-kurowire-cell-roles]");
			await h.click('[data-kurowire-role-menu] [data-kurowire-role="Tester"]');
			await h.click('[data-kurowire-cell-role="Tester"]');
			await h.click('[aria-label="One Tester less"]');
			await h.click('[data-kurowire-cell-joins="Cy"]');
			await h.click('[data-kurowire-cell-joins="Cy"]');
			await h.click('[data-kurowire-cell-joins="Dee"]');
			await h.click(submit("cell"));
			await h.gone(dialog("cell"));
			const cells = await w.settled("cells", (all) => all.length === 2);
			const made = sure(cells.find(({ id }) => id !== team));
			const agents = await w.settled("agents", (all) => all.length === 6);
			const inside = agents.filter(({ cell }) => cell === made.id);
			assert.deepEqual(sorted(inside.map(({ role, name }) => (name === "Dee" ? name : role))), ["Dee", "Tester"]);
			await w.as(({ edit }, ctx) => edit.dissolveCell({ id: made.id }, ctx));
			const tester = sure(agents.find(({ role }) => role === "Tester"));
			await w.as(({ edit }, ctx) => edit.remove({ ids: [tester.id], archive: true }, ctx));
			await w.settled("agents", (all) => all.length === 5);
			await w.as(async ({ edit }, ctx) =>
				edit.place({ boxes: [{ id: (await w.agent("Dee")).id, x: 560, y: 560 }] }, ctx),
			);
			await nap(300);
		});
		it("goes to who answers for a cell from the word on it", async () => {
			await h.click(`${CELL} p[data-kurowire-goal]`);
			await h.gridKey("Enter");
			await h.click(field("write"));
			await h.write("Count to three");
			await h.click(submit("write"));
			await h.click(text("[data-kurowire-toast] button", "Show"));
			await h.there(READER);
			await h.says(READER, "Count to three");
			await h.calm();
			await h.click("[data-kurowire-reader-close]");
			await h.gone(READER);
		});
		it("puts back a drop into a cell and out of it by the words on them", async () => {
			const isIn = () => w.settled("agents", (all) => named(all, "Cy").cell === team);
			const isOut = () => w.settled("agents", (all) => named(all, "Cy").cell === null);
			const from = await h.at(head("Cy"));
			await h.drag(from, [await h.at(`${CELL} ${member("Bob")}`)], { hold: 200 });
			await isIn();
			await h.click(onMessage("Cy joined"));
			await isOut();
			await h.gridKey("z", { meta: true, shift: true });
			await isIn();
			await h.calm();
			await h.click(`${CELL} ${member("Cy")} [data-kurowire-menu]`);
			await h.choose("Take out of its cell");
			await isOut();
			await h.click(onMessage("Cy left"));
			await isIn();
			await h.gridKey("z", { meta: true, shift: true });
			await isOut();
			await h.gridKey("z", { meta: true });
			await isIn();
			await h.gridKey("z", { meta: true, shift: true });
			await isOut();
			await h.there(card("Cy"));
		});
		it("opens an uplink's card by the label of the task that goes over it, and lists what went over it", async () => {
			await h.calm();
			const [boss, cy] = [await w.agent("Boss"), await w.agent("Cy")];
			await w.as(({ edit }, ctx) => edit.link({ a: boss.id, b: cy.id }, ctx));
			await w.scripted(cy.id, [slow, "Checked."]);
			await w.scripted(boss.id, [
				assign([
					{ to: "Cy", title: "Check it", details: "x" },
					{ to: "Crew", title: "Count", details: "To three." },
				]),
				"Asked.",
				"Good.",
				"Good.",
			]);
			await h.click(composer("Boss"));
			await h.write("Go");
			await h.key("Enter");
			await h.click('[data-kurowire-flow="Check it"]');
			await h.there("[data-kurowire-cut]");
			await h.see(
				`/Boss .*Check it/.test(document.querySelector("[data-kurowire-cut]").closest("[data-kurowire-solid], [role=dialog], div")?.parentElement?.textContent ?? "")`,
			);
			await h.click(text("button", "Close"));
			// What went between it and a cell is what went to and from who is in it.
			const read: string[] = [];
			for (let n = 0; n < (await h.count("[data-kurowire-link]")); n++) {
				await h.js(`document.querySelectorAll("[data-kurowire-link]")[${n}].focus()`);
				await h.key("Enter");
				await h.there("[data-kurowire-cut]");
				read.push(
					await h.js(`document.querySelector("[data-kurowire-cut]").parentElement.parentElement.textContent`),
				);
				await h.click(text("button", "Close"));
				await h.gone("[data-kurowire-cut]");
			}
			assert.ok(
				read.some((words) => /Boss and Crew/u.test(words) && /Count/u.test(words)),
				read.join("\n"),
			);
			await w.as(({ edit }, ctx) => edit.stop({ ids: [cy.id] }, ctx));
		});
		it("lets go of what is held when the window or the pointer is lost", async () => {
			await h.calm();
			await h.focus(STAGE);
			await h.hold(" ");
			await h.js(`window.dispatchEvent(new Event("blur"))`);
			const was = await h.view();
			const from = await h.bare();
			await h.drag(from, [{ x: from.x + 30, y: from.y + 20 }]);
			assert.equal(await h.view(), was, "Space is still held");
			await h.letGo(" ");
			// A pointer the system takes away in the middle of a marquee.
			const at = await h.bare();
			await h.grab(at);
			await h.carry(at, { x: at.x + 60, y: at.y + 40 }, 1);
			await h.js(
				`document.querySelector("[data-kurowire-stage]").dispatchEvent(new PointerEvent("pointercancel", { bubbles: true, pointerId: 1 }))`,
			);
			await h.drop(at);
			await nap(100);
			assert.equal(await h.count("[data-kurowire-marquee]"), 0);
			// And one in the middle of an uplink.
			await h.click(head("Cy"));
			const port = await h.at(`${card("Cy")} [data-kurowire-port="right"]`);
			await h.grab(port);
			await h.carry(port, { x: port.x + 120, y: port.y + 90 }, 4);
			await h.there("[data-linking]");
			await h.js(
				`document.querySelector("[data-kurowire-stage]").dispatchEvent(new PointerEvent("pointercancel", { bubbles: true, pointerId: 1 }))`,
			);
			await h.gone("[data-linking]");
			await h.drop(port);
			await nap(100);
			assert.equal(await h.count("[data-kurowire-dialog]"), 0);
		});
		it("saves the sector as a protocol from the list of them, and moves an agent, going after it", async () => {
			await h.click('[aria-label="Protocols"]');
			await h.click(text(`${panel("protocols")} button`, "Save this sector as one"));
			await h.there(dialog("save-protocol"));
			await h.key("Escape");
			await h.gone(dialog("save-protocol"));
			await h.calm();
			await w.as(({ edit }, ctx) => edit.openSector({ name: "Far", kind: "shared" }, ctx));
			await h.menuOn(head("Dee"));
			await h.choose("Far");
			await h.click(text("[data-kurowire-toast] button", "Show"));
			await h.there(`${card("Dee")}[data-selected]`);
			await h.there(`${sectorRow("Far")}[aria-current]`);
			await h.gridKey("z", { meta: true });
			await w.settled("agents", (all) => named(all, "Dee").sector === "core");
		});
		it("draws a protocol's uplink to one of a cell as one to the cell", async () => {
			const { id: ann } = await w.agent("Ann");
			await w.as(async ({ edit }, ctx) => {
				const { id: note } = await edit.addNote({ name: "For Ann", x: 40, y: 700, scope: "linked" }, ctx);
				await edit.link({ a: note, b: ann }, ctx);
				await edit.saveProtocol({ name: "With a note", description: "", ids: [note, ann] }, ctx);
				await edit.remove({ ids: [note], archive: false }, ctx);
			});
			await h.click('[aria-label="Protocols"]');
			await h.there('[data-kurowire-protocol="With a note"] svg path');
			await h.key("Escape");
			await h.gone(panel("protocols"));
		});
		it("starts a sector's work from its own goal, its operator named apart from the others", async () => {
			await w.as(({ edit }, ctx) => edit.openSector({ name: "New", kind: "shared" }, ctx));
			await h.click(sectorRow("New"));
			await h.click("textarea[data-kurowire-goal]");
			await h.write("Something new");
			await h.key("Enter");
			const agents = await w.settled("agents", (all) => all.length === 6);
			assert.equal(new Set(agents.map(({ name }) => name.toLowerCase())).size, 6);
		});
		it("goes to a cell of a folded crew from the sidebar, the crew open again", async () => {
			await h.click(sectorRow("Core"));
			await h.there(`${CELL} ${member("Bob")}`);
			await h.click(`${card("Boss")} [data-kurowire-crew]`);
			await h.gone(CELL);
			await h.click('[data-kurowire-folder="Kurowire"]');
			await h.click(`[data-kurowire-folder-group="Crew"] > div > button`);
			await h.there(`${CELL} ${member("Bob")}`);
			await h.shot("cell-from-sidebar");
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("many agents", () => {
		before(() =>
			start(async () => {
				for (let n = 0; n < 18; n++) {
					await w.add(`A${n}`, ["ok"], { x: (n % 5) * 440, y: Math.floor(n / 5) * 560 });
				}
				await w.as(({ edit }, ctx) => edit.openSector({ name: "Side", kind: "shared" }, ctx));
				await h.thereAre(18, CARD);
			}),
		);
		after(() => d?.close());
		const loaded = () => h.count(`${CARD} [data-composer-field]`);

		it("has none loaded that nobody looks at, but one that is awake, and has one gone back to again", async () => {
			for (let n = 0; n < 18; n++) {
				await h.gridKey("/");
				await h.there(dialog("find"));
				await h.write(`A${n}`);
				await h.key("Enter");
				await h.gone(dialog("find"));
				await h.there(`${card(`A${n}`)} [data-composer-field]`);
				// Those beside it come too: the next key is the grid's, not some other agent's.
				await nap(250);
				assert.equal(
					await h.js(
						`document.activeElement.closest("[data-composer-field]")?.closest("[data-kurowire-card]")?.dataset.kurowireName ?? "none"`,
					),
					"none",
					`the keys went to another card on the way to A${n}`,
				);
			}
			// Close to the last one only it and those beside it are near.
			for (let n = 0; n < 6; n++) {
				await h.gridKey("=");
			}
			await h.see(`${countOf(`${CARD} [data-composer-field]`)} <= 8`);
			assert.ok((await loaded()) >= 1, "nobody is there");
			await h.click(composer("A17"));
			await h.there(`${card("A17")} [data-way="alive"]:not([data-behind])`);
			await h.gridKey("Escape");
			// One gone back to is there again.
			await h.gridKey("/");
			await h.write("A0");
			await h.key("Enter");
			await h.there(`${card("A0")} [data-composer-field]`);
			assert.ok(await h.has(`${card("A17")} [data-way="alive"]`), "one that is awake went");
		});
		it("says so of an agent whose session was archived elsewhere", async () => {
			const { id } = await w.agent("A0");
			await w.asServer(async (root) =>
				sure(withTicks(await root.get(Workspace, { workspace: w.home }), "move")).archiveWorkspace(
					{ workspace: id, archived: true },
					root,
				),
			);
			await h.says(card("A0"), "archived");
			await h.shot("archived");
		});
		it("wrote no error to the page", () => noErrors(h));
	});
});
