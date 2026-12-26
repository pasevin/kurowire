// By hand too, what the other suites leave out: each found by counting which of the plugin's functions had never run
// (`.agents/skills/verify-kurowire`, `coverage`). Together they press everything there is.
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { after, before, beforeEach, describe, it } from "node:test";
import { BACKGROUND_CONTEXT as context, ThingsList, until, Workspace, withTicks } from "@earendil-works/pi-roam/v1";
import { DocumentKind } from "@earendil-works/pi-roam/v1/markdown-documents";
import { SessionControl } from "@earendil-works/pi-roam/v1/sessions";
import { BROWSER_SKIP, targetPath, within } from "@earendil-works/pi-roam/v1/testing";
import { LibraryKind } from "../contract.ts";
import { card, type Desk, desk, dialog, type Hands, item, noErrors, type Point, settled, text } from "./hands.ts";
import { assign, call, run, type World, world } from "./kit.ts";

const field = (name: string) => `[data-kurowire-field="${name}"]`;
const submit = (name: string) => `${dialog(name)} [data-kurowire-submit]`;
const head = (name: string) => `${card(name)} header strong`;
const composer = (name: string) => `${card(name)} [data-composer-field] [contenteditable]`;
const frame = "[data-kurowire-cell]";
const note = '[data-kurowire-card][data-kind="pin"]';
const LARGE = "[data-kurowire-large]";

describe("the rest, by hand", { skip: BROWSER_SKIP }, () => {
	let d: Desk;
	let h: Hands;
	let w: World;
	const calm = async () => {
		await h.key("Escape");
		await h.gridKey("Escape");
		await h.gridKey("!", { shift: true });
		await h.nap(420);
	};
	const start = async (crew: () => Promise<unknown> = async () => undefined) => {
		d = await desk();
		({ h, w } = d);
		await crew();
	};
	const bare = async (): Promise<Point> => {
		const points = await h.js<Point | null>(`(() => {
			const stage = document.querySelector("[data-kurowire-stage]");
			const box = stage.getBoundingClientRect();
			for (let y = box.bottom - 130; y > box.top + 90; y -= 30) for (let x = box.left + 40; x < box.right - 260; x += 40)
				if (document.elementFromPoint(x, y) === stage && document.elementFromPoint(x + 25, y + 20) === stage) return { x, y };
			return null;
		})()`);
		assert.ok(points, "no bare spot");
		return points;
	};
	const zoom = () => h.js<number>(`Number(document.querySelector("[data-kurowire-zoom]").dataset.kurowireZoom)`);
	const select = async (...names: string[]) => {
		for (const [index, name] of names.entries()) {
			await h.click(head(name), { shift: index > 0 });
		}
		await h.see(`document.querySelectorAll("[data-kurowire-card][data-selected]").length === ${names.length}`);
	};

	describe("an empty grid", () => {
		before(() => start());
		after(() => d?.close());
		beforeEach(() => h.key("Escape"));

		it("starts by the button, as well as by Enter", async () => {
			const goal = "textarea[data-kurowire-goal]";
			assert.equal(await h.js(`document.querySelector("[data-kurowire-start-goal]").disabled`), true);
			await h.click(goal);
			await h.write("First line");
			await h.key("Enter", { shift: true });
			assert.equal((await w.agents()).length, 0, "Shift and Enter is a new line");
			await h.click("[data-kurowire-start-goal]");
			const [operator] = await settled(w, "agents", (agents) => agents.length === 1);
			assert.equal(operator!.operator, true);
			await w.as(({ edit }, ctx) => edit.remove({ ids: [operator!.id], archive: true }, ctx));
			await h.there("[data-kurowire-welcome]");
		});
		it("says what holds, as it is set, and leads to the guardrails", async () => {
			const says = (words: string) =>
				h.see(
					`document.querySelector("[data-kurowire-welcome] form").textContent.includes(${JSON.stringify(words)})`,
				);
			await says("Operators can spawn agents here. Merging and pushing are yours.");
			await h.click(text("[data-kurowire-welcome] button", "Guardrails"));
			await h.there(dialog("settings"));
			for (const name of ["operators-spawn", "operators-merge", "agents-push"]) {
				await h.click(`${dialog("settings")} [data-kurowire-toggle="${name}"]`);
			}
			await settled(
				w,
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
		});
		it("freezes from its settings, and says so on the grid until it is taken back", async () => {
			await h.click("[data-kurowire-more]");
			await h.choose("Grid settings");
			await h.click(`${dialog("settings")} [data-kurowire-toggle="frozen"]`);
			await settled(w, "settings", ({ frozen }) => frozen);
			await h.key("Escape");
			await h.click("[data-kurowire-unfreeze]");
			await settled(w, "settings", ({ frozen }) => !frozen);
		});
		it("says that a daemon needs an agent first", async () => {
			await h.click("[data-kurowire-more]");
			await h.choose("Daemons");
			assert.match(await h.words(dialog("daemons")), /Spawn an agent first/);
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
			await h.see(`document.querySelector(${JSON.stringify(card("Solo"))}).textContent.includes("Say hello")`);
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("roles and the library", () => {
		before(() => start(async () => void (await w.add("Ann", ["ok"], { x: 0, y: 0 }))));
		after(() => d?.close());
		interface Saved {
			readonly name: string;
			readonly brief?: string;
		}
		const saved = (
			pick: "roles" | "protocols",
			done: (all: readonly Saved[]) => boolean,
		): Promise<readonly Saved[]> =>
			w.link.root(async (ctx) => {
				const listed = await ctx.get(ThingsList, { workspace: w.pi, kind: LibraryKind.name, from: "" });
				const row = (await until(listed.list, (list) => list.rows.length > 0, ctx)).rows.at(-1)!;
				const library = await ctx.get(LibraryKind.contract, { workspace: w.pi, thing: row.thing as never });
				return (await until(library[pick] as never, done as never, within(`the ${pick}`, ctx))) as readonly Saved[];
			}, context);

		it("offers each role from the dock, with its brief", async () => {
			await h.click("[data-kurowire-roles]");
			await h.choose("Tester");
			await h.there(dialog("agent"));
			assert.equal(await h.js(`document.querySelector(${JSON.stringify(field("role"))}).value`), "Tester");
			assert.match(await h.js(`document.querySelector(${JSON.stringify(field("brief"))}).value`), /Try to break/);
		});
		it("takes a model for a new agent, and none again", async () => {
			const model = `${dialog("agent")} [data-providers-model-trigger], ${dialog("agent")} [aria-label="Model"]`;
			await h.click(model);
			await h.click(text('[role="option"]', "faux-thinking"));
			await h.see(
				`!document.querySelector(${JSON.stringify(dialog("agent"))}).textContent.includes("The project's own")`,
			);
			await h.click(model);
			await h.click("[data-providers-no-model]");
			await h.see(
				`document.querySelector(${JSON.stringify(dialog("agent"))}).textContent.includes("The project's own")`,
			);
		});
		it("keeps a role of one's own for every grid, and deletes it on the library's page", async () => {
			await h.fill(field("role"), "Poet");
			await h.fill(field("brief"), "Rhyme everything.");
			await h.click(text(`${dialog("agent")} button`, "Save “Poet”"));
			await saved("roles", (all) => all.some(({ name }) => name === "Poet"));
			// Its brief changed: the same role, not another of its name.
			await h.fill(field("brief"), "Rhyme everything twice.");
			await h.click(text(`${dialog("agent")} button`, "Save “Poet”"));
			const roles = await saved("roles", (all) => all.some(({ brief }) => brief === "Rhyme everything twice."));
			assert.equal(roles.filter(({ name }) => name === "Poet").length, 1);
			await h.key("Escape");
			await h.gone(dialog("agent"));
			await h.click("[data-kurowire-roles]");
			await h.there(item("Poet"));
			await h.key("Escape");
			const mine = await w.as(({ edit, read }, ctx) =>
				edit.saveProtocol({ name: "Just Ann", description: "", ids: [read.agents.value[0]!.id] }, ctx),
			);
			assert.ok(mine.id);
			await h.click(text("a", "Kurowire library"));
			await h.there("[data-kurowire-library]");
			const deletes = (words: string, tag: string) =>
				`js:[...document.querySelectorAll('[data-kurowire-library] ${tag}')].find((each) => each.textContent.includes(${JSON.stringify(words)}))?.querySelector("button")`;
			await h.reach(deletes("Just Ann", "article"));
			await h.click(deletes("Just Ann", "article"));
			await saved("protocols", (all) => all.every(({ name }) => name !== "Just Ann"));
			await h.reach(deletes("Poet", "li"));
			await h.click(deletes("Poet", "li"));
			await saved("roles", (all) => all.every(({ name }) => name !== "Poet"));
			// What comes with it has no way to go.
			assert.equal(await h.js(`document.querySelectorAll("[data-kurowire-library] button").length`), 0);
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
				await h.see(`document.querySelectorAll("[data-kurowire-card] [data-composer-field]").length === 3`);
			}),
		);
		after(() => d?.close());
		beforeEach(() => calm());
		const onCard = async (name: string, words: string) => {
			await h.menuOn(head(name));
			await h.choose(words);
		};
		const onGrid = async (words: string) => {
			await h.point(await bare(), 1, {}, "right");
			await h.choose(words);
		};

		it("opens an agent large, edits it, and starts a daemon for it", async () => {
			await onCard("Bob", "Open large");
			await h.there(`${LARGE} [data-composer-field]`);
			// A press on the dark beside it closes it.
			await h.point(
				await h.js<Point>(
					`(() => { const box = document.querySelector("${LARGE}").getBoundingClientRect(); return { x: box.left + 12, y: box.top + box.height / 2 }; })()`,
				),
			);
			await h.gone(LARGE);
			await onCard("Bob", "Edit role and brief");
			await h.fill(field("role"), "Critic");
			await h.click(submit("agent"));
			await settled(w, "agents", (all) => all.find(({ name }) => name === "Bob")!.role === "Critic");
			await onCard("Bob", "Start a daemon");
			await h.see(
				`document.querySelector(${JSON.stringify(`${dialog("daemons")} select`)}).selectedOptions[0].textContent === "Bob"`,
			);
			await h.key("Escape");
			await h.gone(dialog("daemons"));
		});
		it("writes to several at once, by the button and by the keys", async () => {
			await select("Bob", "Cy");
			await onCard("Bob", "Write to 2 agents");
			await h.click(field("write"));
			await h.write("Both of you, listen");
			await h.key("Enter", { meta: true });
			await h.gone(dialog("write"));
			for (const name of ["Bob", "Cy"]) {
				await h.see(
					`document.querySelector(${JSON.stringify(card(name))}).textContent.includes("Both of you, listen")`,
				);
			}
		});
		it("groups from the menu, sees to the cell from its own, and dissolves it", async () => {
			await select("Bob", "Cy");
			await onCard("Bob", "Group into a cell");
			await h.there(`${frame} [data-kurowire-member="Cy"]`);
			await calm();
			await h.menuOn(`${frame} header`);
			await h.choose("Spawn an agent in it");
			await h.there(dialog("agent"));
			assert.match(await h.words(dialog("agent")), /Nobody in a cell spawns agents/);
			await h.fill(field("name"), "Dee");
			await h.click(submit("agent"));
			await h.there(`${frame} [data-kurowire-member="Dee"]`);
			await calm();
			await h.click(`${frame} header [data-kurowire-cell-menu]`);
			await h.choose("Edit goal, lead and notes");
			await h.fill(field("goal"), "Settle it");
			await h.pick(field("lead"), (await w.agent("Ann")).id);
			await h.click(`${dialog("cell")} [data-hue="amber"]`);
			await h.click(submit("cell"));
			const ann = await w.agent("Ann");
			const [cell] = await settled(w, "cells", ([one]) => one?.goal === "Settle it" && one.hue === "amber");
			assert.equal(cell!.spawner, ann.id);
			await calm();
			await h.menuOn(`${frame} header`);
			await h.choose("Dissolve it, keep the agents");
			await settled(w, "cells", (all) => all.length === 0);
			const dee = await w.agent("Dee");
			await w.as(({ edit }, ctx) => edit.remove({ ids: [dee.id], archive: true }, ctx));
		});
		it("offers all of it on the bare grid", async () => {
			for (const [words, name] of [
				["Spawn agent", "agent"],
				["New cell", "cell"],
				["Add something already here", "existing"],
				["Protocols", "protocols"],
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
			await h.nap(300);
			await onGrid("Tidy up");
			await settled(w, "agents", (all) => {
				const [ann, bob] = ["Ann", "Bob"].map((name) => all.find((each) => each.name === name)!);
				return Math.abs(ann!.x - bob!.x) >= 420 || Math.abs(ann!.y - bob!.y) >= 520;
			});
			await onGrid("Fit the sector");
			await h.nap(400);
			await h.see(
				`[...document.querySelectorAll("[data-kurowire-card]")].every((each) => { const box = each.getBoundingClientRect(); return box.top >= 0 && box.bottom <= innerHeight; })`,
			);
		});
		it("cuts an uplink from its own menu, puts it back by undo, and opens its card by the keys", async () => {
			const [ann, bob] = [await w.agent("Ann"), await w.agent("Bob")];
			await w.as(({ edit }, ctx) => edit.link({ a: ann.id, b: bob.id }, ctx));
			await h.there("[data-kurowire-link]");
			const middle = () =>
				h.js<Point>(
					`(() => { const p = document.querySelector("[data-kurowire-link]"); const m = p.getPointAtLength(p.getTotalLength() / 2); const to = p.getScreenCTM(); return { x: m.x * to.a + to.e, y: m.y * to.d + to.f }; })()`,
				);
			await h.point(await middle(), 1, {}, "right");
			await h.choose("Cut the uplink");
			await settled(w, "links", (all) => all.length === 0);
			await h.gridKey("z", { meta: true });
			await settled(w, "links", (all) => all.length === 1);
			await h.js(`document.querySelector("[data-kurowire-link]").focus()`);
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
			await h.gone(card("Cy"));
			await h.click(text("[data-kurowire-toast] button", "Undo"));
			await h.there(card("Cy"));
			await h.click('[data-kurowire-toast] [aria-label="Dismiss"]');
			await h.see(`document.querySelectorAll("[data-kurowire-toast]").length <= 1`);
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("notes and other things", () => {
		before(() => start(async () => void (await w.add("Ann", ["ok"], { x: 0, y: 0 }))));
		after(() => d?.close());
		beforeEach(() => calm());

		it("adds a note from the dock, opens it large and closes it", async () => {
			await h.click("[data-kurowire-add-note]");
			await h.there(dialog("note"));
			await h.write("Findings");
			await h.key("Enter");
			await h.there(note);
			await calm();
			await h.menuOn(`${note} header strong`);
			await h.choose("Open large");
			await h.there(LARGE);
			await h.see(`document.querySelector("${LARGE}").textContent.includes("Findings")`);
			await h.shot("note-large");
			await h.gridKey("Escape");
			await h.gone(LARGE);
			await h.click(`${note} header strong`);
			await h.gridKey("f");
			await h.there(LARGE);
			await h.gridKey("f");
			await h.gone(LARGE);
		});
		it("keeps the caret in a note while other agents arrive", async () => {
			await h.click(
				`js:[...document.querySelectorAll('${note} button')].find((each) => each.textContent === "Edit")`,
			);
			const editor = `[...document.querySelectorAll('${note} *')].find((each) => each.shadowRoot !== null)?.shadowRoot`;
			await h.there(`js:${editor}?.querySelector("[contenteditable]")`);
			await h.point(
				await h.js<Point>(
					`(() => { const box = ${editor}.querySelector("[contenteditable]").getBoundingClientRect(); return { x: box.x + 60, y: box.y + 12 }; })()`,
				),
			);
			let said = "";
			for (let n = 0; n < 6; n++) {
				await w.as(({ edit }, ctx) => edit.addAgent({ name: `New ${n}`, x: 520 + n * 60, y: n * 40 }, ctx));
				// Without a pause: a card takes the caret for some milliseconds only, and what is typed then is what gets lost.
				for (let word = 0; word < 40; word++) {
					await h.write(`${n}.${word} `);
					said += `${n}.${word} `;
					await h.nap(8);
				}
			}
			await h.nap(400);
			assert.ok(
				await h.js(`${editor}?.textContent.includes(${JSON.stringify(said.trim())}) === true`),
				`it holds ${await h.js(`${editor}?.textContent`)}`,
			);
			assert.equal(await h.count("[data-kurowire-dialog]"), 0);
			const added = (await w.agents()).filter(({ name }) => name.startsWith("New")).map(({ id }) => id);
			await w.as(({ edit }, ctx) => edit.remove({ ids: added, archive: true }, ctx));
			await h.nap(300);
		});
		it("goes to the document itself, and comes back", async () => {
			const before = await h.js<string>("location.pathname");
			await h.menuOn(`${note} header strong`);
			await h.choose("Go to it");
			await h.see(`location.pathname !== ${JSON.stringify(before)}`);
			await h.js("history.back()");
			await h.there(note);
		});
		it("takes a note off the grid, not out of the project, and puts it back from what is here", async () => {
			const [pin] = await settled(w, "pins", (all) => all.length === 1);
			await h.menuOn(`${note} header strong`);
			await h.choose("Take off the grid");
			await settled(w, "pins", (all) => all.length === 0);
			await w.link.root(async (ctx) => {
				const document = await ctx.get(DocumentKind.contract, { workspace: w.home, thing: pin!.thing as never });
				assert.ok(withTicks(document, "read"), "the document went too");
			}, context);
			await h.gridKey("z", { meta: true });
			await settled(w, "pins", ([one]) => one?.id === pin!.id);
			await h.gridKey("z", { meta: true, shift: true });
			await settled(w, "pins", (all) => all.length === 0);
			await h.click("[data-kurowire-more]");
			await h.choose("Add something already here");
			await h.write("Findings");
			await h.click(text(`${dialog("existing")} button`, "Findings"));
			await settled(w, "pins", ([one]) => one?.thing === pin!.thing);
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
			await settled(w, "pins", (all) => all.some((pin) => pin.name === name && pin.scope === scope));
			await says(name, scope);
		};
		const opens = async (of: World) => {
			await h.page.open(targetPath([of.pi, of.home], { kind: "thing", workspace: of.home, thing: of.grid }));
			await h.there("[data-kurowire-stage]");
		};
		before(() =>
			start(async () => {
				const ann = await w.add("Ann", ["ok"], { x: 0, y: 0 });
				await w.as(({ edit }, ctx) => edit.makeCell({ name: "Pair", members: [ann] }, ctx));
				await w.as(({ edit }, ctx) => edit.addNote({ name: "Style", text: "# Style", x: 520, y: 0 }, ctx));
				blog = await world(d.h.page.server, { name: "Blog" });
				await says("Style", "grid");
			}),
		);
		after(async () => {
			await blog?.close();
			await d?.close();
		});
		beforeEach(() => calm());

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
		it("is chosen as a note is made, and is whom it is made for where that is somebody", async () => {
			await h.click("[data-kurowire-add-note]");
			await h.there(dialog("note"));
			await h.write("Aside");
			await h.click('[data-kurowire-scope-pick="linked"]');
			await h.click(submit("note"));
			await scopeOf("Aside", "linked");
			await calm();
			await h.click(`${frame} [data-kurowire-cell-notes]`);
			await h.choose("New note for it");
			await h.there('[data-kurowire-scope-pick="linked"][data-pressed]');
			await h.write("Theirs");
			await h.key("Enter");
			await scopeOf("Theirs", "linked");
		});
		it("is every grid when it is global: another project's shows it from its own list of them", async () => {
			await h.menuOn(head("Style"));
			await pick("global");
			await scopeOf("Style", "global");
			await opens(blog);
			assert.equal(await h.count(note), 0);
			await h.gridKey("n");
			await h.there(dialog("note"));
			await h.shot("note-globals");
			await h.click('[data-kurowire-global="Style"]');
			await says("Style", "global");
			await h.there(`${card("Style")} [data-markdown-documents-text]`);
			assert.equal((await settled(blog, "pins", (all) => all.length === 1))[0]!.scope, "global");
			// Shown here already, it isn't offered again.
			await h.gridKey("n");
			await h.there(dialog("note"));
			assert.equal(await h.count("[data-kurowire-global]"), 0);
			await h.key("Escape");
		});
		it("says that a global one is the person's to edit, until the grid's settings let its agents", async () => {
			await opens(w);
			const says = async (words: string) => {
				await h.click(tag("Style"));
				await h.there(
					text('[data-kurowire-scope-of="global"] small', `Every agent on every grid, in any project. ${words}`),
				);
				await h.key("Escape");
				await h.gone("[data-kurowire-scope-of]");
			};
			await says("Only you edit it");
			await h.click("[data-kurowire-more]");
			await h.choose("Grid settings");
			await h.there(dialog("settings"));
			await h.shot("settings-globals");
			await h.click(`${dialog("settings")} [data-kurowire-toggle="agents-edit-globals"]`);
			await h.click(text(`${dialog("settings")} button`, "Done"));
			await w.as(({ read }, ctx) =>
				until(read.settings, (all) => all.agentsEditGlobals, within("the setting", ctx)),
			);
			await says("Agents here may edit it");
		});
		it("asks before other projects' grids lose it", async () => {
			await opens(w);
			await h.click(tag("Style"));
			await pick("grid");
			await h.there(dialog("scope"));
			await h.see(`document.querySelector('${dialog("scope")}').textContent.includes("a grid in another project")`);
			await h.shot("note-scope-asks");
			await h.key("Escape");
			await h.gone(dialog("scope"));
			await scopeOf("Style", "global");
			await h.click(tag("Style"));
			await pick("grid");
			await h.click(submit("scope"));
			await scopeOf("Style", "grid");
			await settled(blog, "pins", (all) => all.length === 0);
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("the view", () => {
		before(() =>
			start(async () => {
				await w.add("Ann", ["Answer."], { x: 0, y: 0 });
				await w.add("Bob", ["Answer."], { x: 520, y: 0, operator: true });
				await w.add("Cy", ["Answer."], { x: 1040, y: 0 });
				await h.see(`document.querySelectorAll("[data-kurowire-card] [data-composer-field]").length === 3`);
			}),
		);
		after(() => d?.close());
		beforeEach(() => calm());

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
			await h.page.browser.call("Input.dispatchMouseEvent", {
				type: "mouseWheel",
				...(await bare()),
				deltaX: 0,
				deltaY: -40,
				modifiers: 4,
			});
			await h.nap(200);
			assert.ok((await zoom()) > first);
		});
		it("fits what is selected, and moves about while Space is held", async () => {
			await select("Ann");
			await h.gridKey("@", { shift: true });
			await h.nap(450);
			const box = await h.js<{ x: number; w: number }>(
				`(() => { const box = document.querySelector(${JSON.stringify(card("Ann"))}).getBoundingClientRect(); const stage = document.querySelector("[data-kurowire-stage]").getBoundingClientRect(); return { x: (box.left + box.right) / 2 - (stage.left + stage.right) / 2, w: box.width }; })()`,
			);
			assert.ok(Math.abs(box.x) < 120, `it stands ${box.x} from the middle`);
			await calm();
			const view = () => h.js<string>(`document.querySelector("[data-kurowire-stage] > div").style.transform`);
			const [before, at] = [await view(), await bare()];
			await h.js(`document.querySelector("[data-kurowire-stage]").focus()`);
			const space = { key: " ", code: "Space", windowsVirtualKeyCode: 32 };
			await h.page.browser.call("Input.dispatchKeyEvent", { type: "rawKeyDown", ...space });
			await h.drag(at, [{ x: at.x + 90, y: at.y - 60 }]);
			await h.page.browser.call("Input.dispatchKeyEvent", { type: "keyUp", ...space });
			assert.notEqual(await view(), before);
			assert.equal(await h.count("[data-kurowire-card][data-selected]"), 0, "it drew a marquee");
			const after = await view();
			const again = await bare();
			await h.drag(again, [{ x: again.x + 30, y: again.y + 10 }]);
			assert.equal(await view(), after, "the grid still moves with Space let go");
		});
		it("takes the hand and the arrow by their keys", async () => {
			await h.gridKey("h");
			await h.there('[data-kurowire-tool="hand"][aria-pressed="true"]');
			await h.gridKey("v");
			await h.there('[data-kurowire-tool="select"][aria-pressed="true"]');
		});
		it("selects all by the keys, uplinks them with L, and takes that back and does it again", async () => {
			await h.gridKey("a", { meta: true });
			await h.see(`document.querySelectorAll("[data-kurowire-card][data-selected]").length === 3`);
			await h.gridKey("l");
			await settled(w, "links", (all) => all.length === 3);
			for (let n = 0; n < 3; n++) {
				await h.gridKey("z", { meta: true });
			}
			await settled(w, "links", (all) => all.length === 0);
			for (let n = 0; n < 3; n++) {
				await h.gridKey("z", { meta: true, shift: true });
			}
			await settled(w, "links", (all) => all.length === 3);
			for (let n = 0; n < 3; n++) {
				await h.gridKey("z", { meta: true });
			}
			await settled(w, "links", (all) => all.length === 0);
		});
		it("goes round those that need the person with the full stop", async () => {
			await h.gridKey(".");
			await h.see(`document.body.textContent.includes("No agent needs you now")`);
			// An answer one is looking at waits for nobody: these come while the cards are collapsed.
			await h.gridKey("C", { shift: true });
			for (const name of ["Ann", "Cy"]) {
				const { id } = await w.agent(name);
				await w.asServer(async (root) =>
					(await root.get(SessionControl, { session: id })).send(
						{ text: "Go", author: { kind: "person", person: w.owner.person, name: "Ghost" }, requestId: name },
						root,
					),
				);
			}
			await h.see(`document.querySelector("[data-kurowire-next]")?.textContent === "2 for you"`);
			const chosen = () =>
				h.js<string>(`document.querySelector("[data-kurowire-card][data-selected]")?.dataset.kurowireName ?? ""`);
			await h.gridKey(".");
			const first = await chosen();
			await h.click("[data-kurowire-next]");
			const second = await chosen();
			assert.deepEqual([first, second].sort(), ["Ann", "Cy"]);
			await h.gridKey("C", { shift: true });
		});
		it("finds with the arrows, and by a press, and says when there is nobody", async () => {
			await h.gridKey("/");
			await h.there(dialog("find"));
			await h.key("ArrowDown");
			await h.key("ArrowDown");
			await h.key("ArrowUp");
			await h.key("Enter");
			await h.see(`document.querySelector(${JSON.stringify(card("Bob"))}).hasAttribute("data-selected")`);
			await h.gridKey("/");
			await h.click(text(`${dialog("find")} button`, "Cy"));
			await h.see(`document.querySelector(${JSON.stringify(card("Cy"))}).hasAttribute("data-selected")`);
			await h.gridKey("/");
			await h.write("zzz");
			await h.see(
				`document.querySelector(${JSON.stringify(dialog("find"))}).textContent.includes("No agent by that name")`,
			);
			await h.key("Escape");
		});
		it("wears and takes off the neon theme and the collapse from its settings", async () => {
			const toggles = async (name: string) => {
				await h.click("[data-kurowire-more]");
				await h.choose("Grid settings");
				await h.click(`${dialog("settings")} [data-kurowire-toggle="${name}"]`);
				await h.key("Escape");
				await h.gone(dialog("settings"));
			};
			await toggles("neon");
			await h.see(`document.documentElement.hasAttribute("data-kurowire-neon")`);
			await h.click("[data-kurowire-more]");
			await h.click("[data-kurowire-neon-toggle]");
			await h.see(`!document.documentElement.hasAttribute("data-kurowire-neon")`);
			await h.click("[data-kurowire-more]");
			await h.click("[data-kurowire-collapse-all]");
			await h.see(`document.querySelectorAll("[data-kurowire-card][data-collapsed]").length === 3`);
			await h.click('[aria-label="Collapse every agent"]');
			await h.see(`document.querySelectorAll("[data-kurowire-card][data-collapsed]").length === 0`);
		});
		it("keeps what this browser remembered under the plugin's former name", async () => {
			await h.js(`(() => {
				localStorage.removeItem("pasevin.kurowire.neon");
				localStorage.setItem("ghost.kurowire.neon", "on");
				localStorage.setItem("ghost.kurowire.seen.someone", "7");
				localStorage.setItem("ghost.kurowire.camera.gone.core", "{}");
			})()`);
			await h.page.open(targetPath([w.pi, w.home], { kind: "thing", workspace: w.home, thing: w.grid }));
			await h.see(`document.documentElement.hasAttribute("data-kurowire-neon")`);
			assert.deepEqual(
				await h.js(`Object.keys(localStorage).filter((key) => key.startsWith("ghost.kurowire"))`),
				[],
			);
			assert.equal(await h.js(`localStorage.getItem("pasevin.kurowire.seen.someone")`), "7");
			assert.equal(await h.js(`localStorage.getItem("pasevin.kurowire.camera.gone.core")`), null);
			await h.there(card("Cy"));
			await h.gridKey("N", { shift: true });
			await h.see(`!document.documentElement.hasAttribute("data-kurowire-neon")`);
		});
		it("offers every command in Pi's command menu, and freezes from there", async () => {
			const row = `js:[...document.querySelectorAll('[data-command-menu] [role="option"]')].find((each) => each.textContent.includes("Freeze or unfreeze"))`;
			await select("Ann");
			await h.gridKey("k", { meta: true });
			await h.there("[data-command-menu] input");
			// Its field keeps its own keys: neither goes to the cards behind it.
			await h.write("Kurowire");
			await h.key("a", { meta: true });
			assert.equal(await h.count("[data-kurowire-card][data-selected]"), 1, "Select all went to the grid behind");
			await h.over("freeze");
			await h.there(row);
			await h.shot("palette");
			await h.key("Enter");
			await settled(w, "settings", ({ frozen }) => frozen);
			await h.click("[data-kurowire-unfreeze]");
			await settled(w, "settings", ({ frozen }) => !frozen);
			await h.gridKey("k", { meta: true });
			await h.there("[data-command-menu] input");
			await h.write("Daemons");
			await h.there(row.replace("Freeze or unfreeze", "Kurowire: Daemons"));
			await h.key("Enter");
			await h.there(dialog("daemons"));
			await h.key("Escape");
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
			const [daemon] = await settled(w, "daemons", (all) => all.length === 1);
			assert.equal(daemon!.to, bob.id);
			assert.deepEqual(daemon!.rule.kind === "weekly" && [[...daemon!.rule.days].sort(), daemon!.rule.at], [
				[0, 2, 4],
				"17:45",
			]);
			await h.see(
				`/Bob · Tue, Thu, Sun at 17:45/.test(document.querySelector(${JSON.stringify(dialog("daemons"))}).textContent)`,
			);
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
			const all = await settled(w, "daemons", (list) => list.length === 2);
			assert.equal(all.find(({ name }) => name === "Once only")!.rule.kind, "once");
			await h.see(`document.querySelector(${JSON.stringify(dialog("daemons"))}).textContent.includes("Once, ")`);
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
				await h.there(`${frame} [data-kurowire-member="Bob"]`);
			}),
		);
		after(() => d?.close());
		beforeEach(() => calm());

		it("sparks between two of it as they give each other work", async () => {
			await h.click(`${frame} p[data-kurowire-goal]`);
			await h.there(`${frame}[data-selected], ${frame} [data-selected]`);
			await h.gridKey("Enter");
			await h.there(dialog("write"));
			await h.write("Do it all");
			await h.click(submit("write"));
			await h.there("[data-kurowire-spark]");
			await w.tasks((all) => all.length === 1 && all[0]!.state === "done");
			await h.gone("[data-kurowire-spark]");
		});
		it("reads a note given by its menu, goes to it, and makes one for it", async () => {
			await h.click(`${frame} [data-kurowire-cell-notes]`);
			await h.choose("Rules");
			await h.there('[data-kurowire-cell-note="Rules"]');
			await calm();
			await h.click('[data-kurowire-cell-note="Rules"]');
			await h.see(`document.querySelector(${JSON.stringify(note)}).hasAttribute("data-selected")`);
			await calm();
			await h.click(`${frame} [data-kurowire-cell-notes]`);
			await h.choose("New note for it");
			await h.there(dialog("note"));
			await h.write("Log");
			await h.key("Enter");
			await h.there('[data-kurowire-cell-note="Log"]');
			// Taken off beside another one, and back: read by the cell again.
			await calm();
			await h.click('[data-kurowire-cell-note="Log"]');
			await h.see(`document.querySelectorAll("[data-kurowire-card][data-selected]").length === 1`);
			await h.gridKey("Backspace");
			await h.gone('[data-kurowire-cell-note="Log"]');
			await h.gridKey("z", { meta: true });
			await h.there('[data-kurowire-cell-note="Log"]');
			await settled(w, "pins", (all) => all.length === 2);
		});
		it("opens one of it large by a double click on its row, and from beside the rows", async () => {
			await h.twice(`${frame} [data-kurowire-member="Ann"] button`);
			await h.there(`${LARGE} [data-composer-field]`);
			await h.gridKey("Escape");
			await h.gone(LARGE);
			if ((await h.count("[data-kurowire-reader]")) === 0) {
				await h.click(`${frame} [data-kurowire-member="Ann"] button`);
			}
			await h.click('[data-kurowire-reader] [aria-label="Open Ann large"]');
			await h.there(LARGE);
			await h.gridKey("Escape");
			await calm();
			await h.click("[data-kurowire-reader-close]");
			await h.gone("[data-kurowire-reader]");
		});
		it("spawns one more by its foot, and stops all of it at once", async () => {
			await h.click(`${frame} [data-kurowire-cell-add]`);
			await h.there(dialog("agent"));
			await h.key("Escape");
			await h.gone(dialog("agent"));
			await h.click(`${frame} [data-kurowire-member="Bob"] button`);
			await h.click("[data-kurowire-reader] [data-composer-field] [contenteditable]");
			await h.write("Keep busy");
			await h.key("Enter");
			// Escape in what one writes in would stop it already: that is Pi's.
			await h.there("[data-kurowire-working]");
			await h.menuOn(`${frame} header button`);
			await h.choose("Stop the cell");
			await h.gone("[data-kurowire-working]");
		});
		it("lets one out by its row's menu, and is removed with who is left, for good or by undo", async () => {
			await h.click(`${frame} [data-kurowire-member="Bob"] [data-kurowire-menu]`);
			await h.choose("Take out of its cell");
			await settled(w, "agents", (all) => all.find(({ name }) => name === "Bob")!.cell === null);
			await calm();
			await h.menuOn(`${frame} header`);
			await h.choose("Remove it and its agents");
			await settled(w, "cells", (all) => all.length === 0);
			await h.click(text("[data-kurowire-toast] button", "Undo"));
			await settled(w, "cells", (all) => all.length === 1);
			assert.notEqual((await w.agent("Ann")).cell, null);
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("sectors, the rest", () => {
		before(() => start(() => w.add("Ann", ["ok"], { x: 0, y: 0, operator: true })));
		after(() => d?.close());
		beforeEach(() => calm());
		const row = (name: string) => `[data-kurowire-show-sector="${name}"]`;
		const menu = async (name: string, words: string) => {
			await h.point(await h.at(row(name)), 0);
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
			await h.click(row("Side"));
			// An empty sector asks for its own goal.
			await h.see(
				`document.querySelector("[data-kurowire-welcome] h2").textContent === "What should be done in Side?"`,
			);
			assert.match(await h.words("[data-kurowire-welcome]"), /git worktree/);
			await writeFile(join(sector.workdir, "b.txt"), "b\n");
			await run(sector.workdir, "git", "add", "-A");
			await run(sector.workdir, "git", "commit", "-qm", "Add b");
		});
		it("is renamed and merged from its menu, who still works there named", async () => {
			await menu("Side", "Rename");
			await h.over("Aside");
			await h.key("Enter");
			await settled(w, "sectors", (all) => all.some(({ name }) => name === "Aside"));
			const { id } = await w.as(async ({ read }) => read.sectors.value.find(({ name }) => name === "Aside")!);
			await w.add("Busy", [call("bash", { command: "sleep 45" }), "ok"], { sector: id });
			await h.click(row("Aside"));
			await h.click(composer("Busy"));
			await h.write("Work");
			await h.key("Enter");
			await h.there("[data-kurowire-working]");
			await menu("Aside", "Merge");
			await h.see(
				`/Busy is still working on it/.test(document.querySelector(${JSON.stringify(dialog("merge"))}).textContent)`,
			);
			await h.key("Escape");
			await h.gone(dialog("merge"));
			await w.as(async ({ edit }, ctx) => edit.stop({ ids: [(await w.agent("Busy")).id] }, ctx));
			await h.gone("[data-kurowire-working]");
			await menu("Aside", "Merge");
			await h.click(submit("merge"));
			await h.gone(dialog("merge"));
			assert.equal(await run(w.folder, "git", "show", "HEAD:b.txt"), "b");
			await settled(w, "sectors", (all) => all.length === 1);
		});
		it("goes from the activity to who it names", async () => {
			const far = await w.as(({ edit }, ctx) => edit.openSector({ name: "Far", kind: "shared" }, ctx));
			await w.add("Eve", ["Here."], { sector: far.id });
			const [ann, eve] = [await w.agent("Ann"), await w.agent("Eve")];
			await w.scripted(ann.id, [assign([{ to: "Eve", title: "Small job", details: "x" }]), "Asked.", "Good."]);
			await h.click(row("Core"));
			await h.click(composer("Ann"));
			await h.write("Go");
			await h.key("Enter");
			await w.tasks((all) => all[0]?.state === "done");
			await calm();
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
			await h.nap(500);
			assert.equal(await h.count(dialog("sector")), 1, "it closed on a refusal");
			await h.shot("sector-refused");
			await h.key("Escape");
			await h.gone(dialog("sector"));
			assert.ok((await w.as(async ({ read }) => read.sectors.value)).every(({ name }) => name !== "Never"));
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
				await h.there(`${frame} [data-kurowire-member="Bob"]`);
				await h.there(card("Dee"));
			}),
		);
		after(() => d?.close());
		beforeEach(() => calm());
		const goesTo = (name: string) =>
			h.see(`document.querySelector(${JSON.stringify(card(name))})?.hasAttribute("data-selected") === true`);
		const box = async (name: string) => {
			const { x, y } = await w.agent(name);
			return [x, y];
		};

		it("nudges to each side by the arrows, and ungroups by the keys", async () => {
			const [x, y] = (await box("Cy")) as [number, number];
			await select("Cy");
			for (const [key, dx, dy] of [
				["ArrowRight", 1, 0],
				["ArrowDown", 0, 1],
				["ArrowLeft", -1, 0],
				["ArrowUp", 0, -1],
			] as const) {
				const [fromX, fromY] = (await box("Cy")) as [number, number];
				await h.gridKey(key);
				await settled(w, "agents", (all) => {
					const now = all.find(({ name }) => name === "Cy")!;
					return Math.sign(now.x - fromX) === dx && Math.sign(now.y - fromY) === dy;
				});
			}
			assert.deepEqual(await box("Cy"), [x, y]);
			await h.click(`${frame} p[data-kurowire-goal]`);
			await h.gridKey("g", { meta: true, shift: true });
			await settled(w, "cells", (all) => all.length === 0);
			await h.gridKey("z", { meta: true });
			await settled(w, "cells", (all) => all.length === 1);
			await h.there(`${frame} [data-kurowire-member="Bob"]`);
		});
		it("leaves the keys to the grid as the conversation of a card one pressed arrives", async () => {
			const there = await w.agents();
			for (const [n, name] of ["Eve", "Fay", "Gil", "Hal"].entries()) {
				await w.as(({ edit }, ctx) => edit.addAgent({ name, x: -480 + n * 200, y: 640 }, ctx));
				await h.there(card(name));
				const at = await h.js<Point>(
					`(() => { const box = document.querySelector(${JSON.stringify(head(name))}).getBoundingClientRect(); return { x: box.x + 8, y: box.y + 6 }; })()`,
				);
				await h.point(at);
				await h.there(`${card(name)} [data-composer-field]`);
				await h.nap(500);
				assert.equal(
					await h.js(`document.activeElement.closest("[data-composer-field]") === null`),
					true,
					`${name}'s field took the keys`,
				);
			}
			const more = (await w.agents()).filter(({ id }) => there.every((each) => each.id !== id));
			await w.as(({ edit }, ctx) => edit.remove({ ids: more.map(({ id }) => id), archive: true }, ctx));
			await settled(w, "agents", (all) => all.length === there.length);
		});
		it("moves the view along when what opens beside a cell's rows would be off the window", async () => {
			await select("Boss");
			await h.gridKey("@", { shift: true });
			await h.nap(450);
			await h.click(`${frame} [data-kurowire-member="Bob"] button`);
			await h.there("[data-kurowire-reader]");
			await h.nap(450);
			const right = await h.js<number>(
				`document.querySelector("[data-kurowire-reader]").getBoundingClientRect().right - innerWidth`,
			);
			assert.ok(right <= 0, `${right} pixels of it are off the window`);
			await h.click("[data-kurowire-reader-close]");
			await h.gone("[data-kurowire-reader]");
		});
		it("does no more by a quick double press on a button of a card's head", async () => {
			await h.twice(`${card("Cy")} [aria-label="Collapse Cy"]`);
			await h.nap(300);
			assert.equal(await h.count(LARGE), 0);
			if ((await h.count(`${card("Cy")}[data-collapsed]`)) === 1) {
				await h.click(`${card("Cy")} [aria-label="Open Cy"]`);
			}
			await h.gone(`${card("Cy")}[data-collapsed]`);
			await h.twice(`${card("Cy")} [data-kurowire-menu]`);
			await h.key("Escape");
			await h.nap(300);
			assert.equal(await h.count(LARGE), 0);
			await h.twice(`${card("Boss")} [data-kurowire-crew]`);
			await h.nap(300);
			assert.equal(await h.count(LARGE), 0);
			await h.there(`${frame} [data-kurowire-member="Bob"]`);
		});
		it("collapses from the menu, opens again from it, and tidies by the button", async () => {
			await h.menuOn(head("Cy"));
			await h.choose("Collapse");
			await h.there(`${card("Cy")}[data-collapsed]`);
			await h.menuOn(head("Cy"));
			await h.choose("Open the card");
			await h.gone(`${card("Cy")}[data-collapsed]`);
			await w.as(async ({ edit }, ctx) =>
				edit.place({ boxes: [{ id: (await w.agent("Dee")).id, x: 580, y: 40 }] }, ctx),
			);
			await h.nap(300);
			await h.click('[aria-label="Tidy up"]');
			await settled(w, "agents", (all) => {
				const [cy, dee] = ["Cy", "Dee"].map((name) => all.find((each) => each.name === name)!);
				return Math.abs(cy!.x - dee!.x) >= cy!.w || Math.abs(cy!.y - dee!.y) >= cy!.h;
			});
			await h.gridKey("z", { meta: true });
			await settled(w, "agents", (all) => all.find(({ name }) => name === "Dee")!.x === 580);
			await w.as(async ({ edit }, ctx) =>
				edit.place({ boxes: [{ id: (await w.agent("Dee")).id, x: 560, y: 560 }] }, ctx),
			);
			await h.nap(300);
		});
		it("names a cell with the caret put where one presses, and gives new ones names of their own", async () => {
			await h.twice(`${frame} header button`);
			await h.there(`${frame} header input`);
			await h.click(`${frame} header input`);
			await h.there(`${frame} header input`);
			await h.over("Crew");
			await h.key("Enter");
			await settled(w, "cells", ([one]) => one!.name === "Crew");
			await calm();
			await select("Cy", "Dee");
			await h.gridKey("g", { meta: true });
			const cells = await settled(w, "cells", (all) => all.length === 2);
			assert.equal(new Set(cells.map(({ name }) => name)).size, 2);
			await calm();
			await h.gridKey("z", { meta: true });
			await settled(w, "cells", (all) => all.length === 1);
		});
		it("takes back a choice of roles, of who joins and of notes before a cell is made", async () => {
			await h.point(await bare(), 1, {}, "right");
			await h.choose("New cell");
			await h.click('[data-kurowire-cell-role="Tester"]');
			await h.click('[data-kurowire-cell-role="Tester"]');
			await h.click('[aria-label="One Tester less"]');
			await h.click('[data-kurowire-cell-joins="Cy"]');
			await h.click('[data-kurowire-cell-joins="Cy"]');
			await h.click('[data-kurowire-cell-joins="Dee"]');
			await h.click(submit("cell"));
			await h.gone(dialog("cell"));
			const cells = await settled(w, "cells", (all) => all.length === 2);
			const made = cells.find(({ id }) => id !== team)!;
			const all = await settled(w, "agents", (list) => list.length === 6);
			assert.deepEqual(
				all
					.filter(({ cell }) => cell === made.id)
					.map(({ role, name }) => (name === "Dee" ? name : role))
					.sort(),
				["Dee", "Tester"],
			);
			await w.as(({ edit }, ctx) => edit.dissolveCell({ id: made.id }, ctx));
			const tester = all.find(({ role }) => role === "Tester")!;
			await w.as(({ edit }, ctx) => edit.remove({ ids: [tester.id], archive: true }, ctx));
			await settled(w, "agents", (list) => list.length === 5);
			await w.as(async ({ edit }, ctx) =>
				edit.place({ boxes: [{ id: (await w.agent("Dee")).id, x: 560, y: 560 }] }, ctx),
			);
			await h.nap(300);
		});
		it("goes to who answers for a cell from the word on it", async () => {
			await h.click(`${frame} p[data-kurowire-goal]`);
			await h.gridKey("Enter");
			await h.click(field("write"));
			await h.write("Count to three");
			await h.click(submit("write"));
			await h.click(text("[data-kurowire-toast] button", "Show"));
			await h.there("[data-kurowire-reader]");
			await h.see(`document.querySelector("[data-kurowire-reader]").textContent.includes("Count to three")`);
			await calm();
			await h.click("[data-kurowire-reader-close]");
			await h.gone("[data-kurowire-reader]");
		});
		it("puts back a drop into a cell and out of it by the words on them", async () => {
			const into = async () => {
				const from = await h.at(head("Cy"));
				await h.drag(from, [await h.at(`${frame} [data-kurowire-member="Bob"]`)], { hold: 200 });
				await settled(w, "agents", (all) => all.find(({ name }) => name === "Cy")!.cell === team);
			};
			await into();
			await h.click(text("[data-kurowire-toast] button", "Undo"));
			await settled(w, "agents", (all) => all.find(({ name }) => name === "Cy")!.cell === null);
			await h.gridKey("z", { meta: true, shift: true });
			await settled(w, "agents", (all) => all.find(({ name }) => name === "Cy")!.cell === team);
			await calm();
			await h.click(`${frame} [data-kurowire-member="Cy"] [data-kurowire-menu]`);
			await h.choose("Take out of its cell");
			await settled(w, "agents", (all) => all.find(({ name }) => name === "Cy")!.cell === null);
			await h.click(text("[data-kurowire-toast] button", "Undo"));
			await settled(w, "agents", (all) => all.find(({ name }) => name === "Cy")!.cell === team);
			await h.gridKey("z", { meta: true, shift: true });
			await settled(w, "agents", (all) => all.find(({ name }) => name === "Cy")!.cell === null);
			await h.gridKey("z", { meta: true });
			await settled(w, "agents", (all) => all.find(({ name }) => name === "Cy")!.cell === team);
			await h.gridKey("z", { meta: true, shift: true });
			await settled(w, "agents", (all) => all.find(({ name }) => name === "Cy")!.cell === null);
			await h.there(card("Cy"));
		});
		it("opens an uplink's card by the label of the task that goes over it, and lists what went over it", async () => {
			await calm();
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
				read.some((card) => /Boss and Crew/.test(card) && /Count/.test(card)),
				read.join("\n"),
			);
			await w.as(({ edit }, ctx) => edit.stop({ ids: [cy.id] }, ctx));
		});
		it("lets go of what is held when the window or the pointer is lost", async () => {
			await calm();
			const view = () => h.js<string>(`document.querySelector("[data-kurowire-stage] > div").style.transform`);
			await h.js(`document.querySelector("[data-kurowire-stage]").focus()`);
			await h.page.browser.call("Input.dispatchKeyEvent", {
				type: "rawKeyDown",
				key: " ",
				code: "Space",
				windowsVirtualKeyCode: 32,
			});
			await h.js(`window.dispatchEvent(new Event("blur"))`);
			const was = await view();
			const from = await bare();
			await h.drag(from, [{ x: from.x + 30, y: from.y + 20 }]);
			assert.equal(await view(), was, "Space is still held");
			await h.page.browser.call("Input.dispatchKeyEvent", {
				type: "keyUp",
				key: " ",
				code: "Space",
				windowsVirtualKeyCode: 32,
			});
			// A pointer the system takes away in the middle of a marquee.
			const at = await bare();
			const move = (type: string, more: object) =>
				h.page.browser.call("Input.dispatchMouseEvent", { type, ...at, ...more });
			await move("mousePressed", { button: "left", buttons: 1, clickCount: 1 });
			await move("mouseMoved", { x: at.x + 60, y: at.y + 40, button: "left", buttons: 1 });
			await h.js(
				`document.querySelector("[data-kurowire-stage]").dispatchEvent(new PointerEvent("pointercancel", { bubbles: true, pointerId: 1 }))`,
			);
			await move("mouseReleased", { button: "left", buttons: 0, clickCount: 1 });
			await h.nap(100);
			assert.equal(await h.count("[data-kurowire-marquee]"), 0);
		});
		it("saves the sector as a protocol from the list of them, and moves an agent, going after it", async () => {
			await h.click('[aria-label="Protocols"]');
			await h.click(text(`${dialog("protocols")} button`, "Save this sector as one"));
			await h.there(dialog("save-protocol"));
			await h.key("Escape");
			await h.gone(dialog("save-protocol"));
			await calm();
			await w.as(({ edit }, ctx) => edit.openSector({ name: "Far", kind: "shared" }, ctx));
			await h.menuOn(head("Dee"));
			await h.choose("Far");
			await h.click(text("[data-kurowire-toast] button", "Show"));
			await goesTo("Dee");
			await h.see(
				`document.querySelector('[data-kurowire-show-sector="Far"]').getAttribute("aria-current") !== null`,
			);
			await h.gridKey("z", { meta: true });
			await settled(w, "agents", (all) => all.find(({ name }) => name === "Dee")!.sector === "core");
		});
		it("starts a sector's work from its own goal, its operator named apart from the others", async () => {
			await w.as(({ edit }, ctx) => edit.openSector({ name: "New", kind: "shared" }, ctx));
			await h.click('[data-kurowire-show-sector="New"]');
			await h.click("textarea[data-kurowire-goal]");
			await h.write("Something new");
			await h.key("Enter");
			const all = await settled(w, "agents", (list) => list.length === 6);
			assert.equal(new Set(all.map(({ name }) => name.toLowerCase())).size, 6);
		});
		it("goes to a cell of a folded crew from the sidebar, the crew open again", async () => {
			await h.click('[data-kurowire-show-sector="Core"]');
			await h.there(`${frame} [data-kurowire-member="Bob"]`);
			await h.click(`${card("Boss")} [data-kurowire-crew]`);
			await h.gone(frame);
			await h.click('[data-kurowire-folder="Kurowire"]');
			await h.click(`[data-kurowire-folder-group="Crew"] > div > button`);
			await h.there(`${frame} [data-kurowire-member="Bob"]`);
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
				await h.see(`document.querySelectorAll("[data-kurowire-card]").length === 18`);
			}),
		);
		after(() => d?.close());
		const loaded = () => h.count("[data-kurowire-card] [data-composer-field]");

		it("keeps only the last ones loaded once nobody looks at them, and has one gone back to again", async () => {
			for (let n = 0; n < 18; n++) {
				await h.gridKey("/");
				await h.there(dialog("find"));
				await h.write(`A${n}`);
				await h.key("Enter");
				await h.gone(dialog("find"));
				await h.see(`document.querySelector(${JSON.stringify(`${card(`A${n}`)} [data-composer-field]`)}) !== null`);
				// Those beside it come too: the next key is the grid's, not some other agent's.
				await h.nap(250);
				assert.equal(
					await h.js(
						`document.activeElement.closest("[data-composer-field]")?.closest("[data-kurowire-card]")?.dataset.kurowireName ?? "none"`,
					),
					"none",
					`the keys went to another card on the way to A${n}`,
				);
			}
			// Close to the last one only it and those beside it are near; of the others ten stay, for the way back.
			for (let n = 0; n < 6; n++) {
				await h.gridKey("=");
			}
			await h.see(`document.querySelectorAll("[data-kurowire-card] [data-composer-field]").length <= 16`);
			assert.ok((await loaded()) >= 10, `only ${await loaded()} are kept`);
			// One gone back to is there again.
			await h.gridKey("/");
			await h.write("A0");
			await h.key("Enter");
			await h.there(`${card("A0")} [data-composer-field]`);
		});
		it("says so of an agent whose session was archived elsewhere", async () => {
			const { id } = await w.agent("A0");
			await w.asServer(async (root) =>
				withTicks(await root.get(Workspace, { workspace: w.home }), "move")!.archiveWorkspace(
					{ workspace: id, archived: true },
					root,
				),
			);
			await h.see(`/archived/.test(document.querySelector(${JSON.stringify(card("A0"))})?.textContent ?? "")`);
			await h.shot("archived");
		});
		it("wrote no error to the page", () => noErrors(h));
	});
});
