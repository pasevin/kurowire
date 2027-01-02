// The ways a phone has to what stands at the side of a desk: who is next, a whole cell, several at once, what runs, what went
// by, whatever can be made. Each is pressed as a thumb does, and what comes of it is looked for on the grid, not only on the
// page. Runs with the browser tests: PI_ROAM_BROWSER_TESTS=1 CHROMIUM_BIN=<chromium> npm test
import assert from "node:assert/strict";
import { after, afterEach, before, describe, it } from "node:test";
import { setTimeout as nap } from "node:timers/promises";
import type { SessionId } from "@earendil-works/pi-roam/v1";
import { BROWSER_SKIP } from "@earendil-works/pi-roam/v1/testing";
import { sure } from "../sure.ts";
import { addressOf, type Desk, desk } from "./desk.ts";
import { field, text, type What } from "./elements.ts";
import { type Hands, noErrors } from "./hands.ts";
import { assign, call, type World } from "./kit.ts";
import { rolesIn } from "./role-kit.ts";
import { HERE, onMap, row, SECTOR, SHEET, sheet, thumbOf, WHO, yes } from "./thumb.ts";

const NEXT = `${HERE} [data-kurowire-round]`;
const NEW = '[aria-label="Something new"]';
const ASKS = call("ask_person", {
	about: "The late boat",
	questions: [{ question: "How should it look?", choices: ["Amber", "Red"], suggested: ["Amber"] }],
} as never);
const says = (args: object) => call("report_status", args as never);

describe("the ways of a phone", { skip: BROWSER_SKIP }, () => {
	let d: Desk;
	let h: Hands;
	let w: World;
	let side: string;
	const { tap, agrees, goesTo, enters, does, doesWith, more, leaves, holds } = thumbOf(() => h);
	const idOf = async (name: string) => (await w.agent(name)).id;
	const writes = async (what: What, words: string) => {
		await tap(what);
		await h.write(words);
	};
	const opens = (name: string) => h.there(sheet(name));

	before(async () => {
		d = await desk({ phone: true });
		({ h, w } = d);
		await w.add("Ann", ["Ann does it."], { x: 0, y: 0, role: "Builder", brief: "Build it." });
		await w.add("Bob", ["Bob does it."], { x: 520, y: 0 });
		await w.add("Cid", ["Cid does it."], { x: 1040, y: 0 });
		const [dan, eva] = [await w.add("Dan", ["Dan does it."]), await w.add("Eva", ["Eva does it."])];
		side = (await w.as(({ edit }, ctx) => edit.openSector({ name: "Day trips", kind: "shared" }, ctx))).id;
		await w.as(async ({ edit }, ctx) => {
			await edit.makeCell({ name: "Pair", members: [dan, eva], x: 0, y: 1200, goal: "Keep it green" }, ctx);
			await edit.addAgent({ name: "Zoe", role: "Skipper", sector: side, x: 0, y: 0 }, ctx);
			await edit.addNote({ name: "Plan", text: "# Plan", x: 0, y: 600 }, ctx);
			const notes: string[] = [];
			for (const name of ["Tides", "Fares"]) {
				notes.push((await edit.addNote({ name, text: `Words of ${name}.`, x: 520, y: 600 }, ctx)).id);
			}
			await edit.groupNotes({ notes, name: "Papers" }, ctx);
		});
		await h.there(onMap("Papers"));
		await nap(300);
	});
	afterEach(async () => {
		await leaves();
		if (!(await h.words(SECTOR)).includes("Core")) {
			await goesTo("Core");
		}
	});
	after(() => d?.close());

	it("open a card from what one can do with it, and a sector from the same of that", async () => {
		await h.gridKey("!", { shift: true });
		await nap(500);
		await holds("Bob");
		await tap(row("card", "Open"));
		await h.gone(SHEET);
		await h.says(`${WHO} strong`, "Bob");
		await leaves();
		await doesWith("Day trips", "Go there");
		await h.gone(SHEET);
		await h.says(SECTOR, "Day trips");
		await h.there(onMap("Zoe"));
		await noErrors(h);
	});
	it("give a cell something to do from inside it: one of it answers for all", async () => {
		await enters("Pair");
		await writes(`${HERE} [data-composer-field] [contenteditable]`, "Paint the pier");
		await tap(`${HERE} button[type="submit"]`);
		await h.says("[data-kurowire-toast]", "answers for Pair");
		const told = async (name: string) => (await w.spoken(await idOf(name))).includes("Paint the pier");
		const [voice] = /^\w+/u.exec(await h.words("[data-kurowire-toast]")) ?? [];
		await w.heard(await idOf(sure(voice)), /Paint the pier[\s\S]*does it/u);
		assert.deepEqual((await Promise.all(["Dan", "Eva"].map(told))).filter(Boolean), [true], "one of them is told");
		await noErrors(h);
	});
	it("spawn one into the cell one is in", async () => {
		await enters("Pair");
		await tap(text(`${HERE} button`, "Spawn one in it"));
		await opens("agent");
		await tap(`${sheet("agent")} ${field("name")}`);
		await h.over("Fay");
		await agrees("agent");
		const cell = (await w.settled("cells")).find(({ name }) => name === "Pair");
		await w.settled("agents", (all) => all.some((one) => one.name === "Fay" && one.cell === cell?.id));
		// One is on the map, where that is, and it is in the cell's page from now on.
		await h.gone("[data-kurowire-page]");
		await enters("Pair");
		await h.says(HERE, "Fay");
		await noErrors(h);
	});
	it("lead from a note of a group back to the list of them", async () => {
		await enters("Papers");
		const fares = text(`${HERE} button`, "Fares");
		await tap(fares);
		await h.says(`${HERE} [data-kurowire-trail]`, "Fares");
		await h.says(HERE, "Words of Fares.");
		await tap(`${HERE} [data-kurowire-trail]`);
		await h.gone(`${HERE} [data-kurowire-trail]`);
		await h.there(fares);
		await h.there(text(`${HERE} button`, "Tides"));
		await noErrors(h);
	});
	it("write to those one picked, each by itself, and make a cell of them", async () => {
		await h.gridKey("!", { shift: true });
		await nap(500);
		const picks = async () => {
			await more("Pick several");
			await h.there('[data-kurowire-picked="0"]');
			for (const name of ["Ann", "Cid"]) {
				await h.tap(await h.at(onMap(name)));
			}
			await h.there('[data-kurowire-picked="2"]');
		};
		await picks();
		await h.tap(await h.at('[data-kurowire-picked] button[aria-label="Write to them"]'));
		await h.says(sheet("write"), "Ann, Cid. Each gets it as your own message.");
		await writes(field("write"), "Mind the tide");
		await agrees("write");
		await w.heard(await idOf("Ann"), /Mind the tide[\s\S]*Ann does it/u);
		await w.heard(await idOf("Cid"), /Mind the tide[\s\S]*Cid does it/u);
		assert.doesNotMatch(await w.spoken(await idOf("Bob")), /tide/u);
		if (await h.has("[data-kurowire-picked]")) {
			await h.tap(await h.at('[data-kurowire-picked] button[aria-label="Stop picking"]'));
		}
		await h.gone("[data-kurowire-picked]");
		const old = (await w.settled("cells")).map(({ id }) => id);
		await picks();
		await h.tap(await h.at('[data-kurowire-picked] button[aria-label="Group them into a cell"]'));
		await h.gone("[data-kurowire-picked]");
		const made = (await w.settled("cells", (all) => all.length > old.length)).find(({ id }) => !old.includes(id));
		const members = (await w.agents()).filter(({ cell }) => cell === made?.id).map(({ name }) => name);
		assert.deepEqual(members.toSorted(), ["Ann", "Cid"]);
		await w.as(({ edit }, ctx) => edit.dissolveCell({ id: sure(made).id }, ctx));
		await noErrors(h);
	});
	it("find somebody in another sector by the name, and lead there", async () => {
		await tap(SECTOR);
		await tap('[data-kurowire-where="here"]');
		const zoe = `${sheet("where")} [data-kurowire-here="Zoe"]`;
		assert.equal(await h.has(zoe), false, "it is of this sector alone until one asks");
		await writes(`${sheet("where")} ${field("where")}`, "skipp");
		await h.says(zoe, "Day trips");
		await tap(zoe);
		await h.gone(SHEET);
		await h.says(`${WHO} strong`, "Zoe");
		await leaves();
		await h.says(SECTOR, "Day trips");
		await noErrors(h);
	});
	it("list all one can be linked with, those who are first, and a cell, a group and a sector away too", async () => {
		const [ann, zoe] = [await idOf("Ann"), await idOf("Zoe")];
		await w.as(({ edit }, ctx) => edit.link({ a: ann, b: zoe }, ctx));
		const uplinks = () =>
			h.js<[string, string][]>(
				`[...document.querySelectorAll('${sheet("uplinks")} [data-kurowire-uplink]')].map((each) => [each.dataset.kurowireUplink, each.ariaPressed])`,
			);
		const uplink = (name: string) => `${sheet("uplinks")} [data-kurowire-uplink="${name}"]`;
		await enters("Ann");
		await does("Uplinks…");
		await opens("uplinks");
		const all = await uplinks();
		assert.deepEqual(all[0], ["Zoe", "true"], "who is linked stands first, wherever that is");
		assert.ok(
			all.slice(1).every(([, is]) => is === "false"),
			JSON.stringify(all),
		);
		assert.deepEqual(all.map(([name]) => name).toSorted(), [
			"Bob",
			"Cid",
			"Dan",
			"Eva",
			"Fay",
			"Pair",
			"Papers",
			"Plan",
			"Zoe",
		]);
		await h.says(uplink("Zoe"), "Day trips");
		await h.says(uplink("Pair"), "Keep it green");
		await tap(uplink("Papers"));
		const group = sure((await w.settled("groups"))[0]).id;
		const isWith = (id: string) => (link: { readonly a: string; readonly b: string }) =>
			[link.a, link.b].includes(ann) && [link.a, link.b].includes(id);
		await w.settled("links", (links) => links.some(isWith(group)));
		await tap(uplink("Zoe"));
		await w.settled("links", (links) => !links.some(isWith(zoe)));
		await leaves();
		// A note tells no note anything.
		await enters("Plan");
		await does("Uplinks…");
		await opens("uplinks");
		const ofNote = (await uplinks()).map(([name]) => name);
		assert.ok(ofNote.includes("Ann") && ofNote.includes("Pair"), ofNote.join());
		assert.ok(!(ofNote.includes("Papers") || ofNote.includes("Plan")), ofNote.join());
		await noErrors(h);
	});
	it("change who the agent is that one is with, and lead to its session", async () => {
		await enters("Bob");
		await does("Role and name…");
		await opens("agent");
		await tap(`${sheet("agent")} ${field("name")}`);
		await h.over("Bert");
		await agrees("agent");
		await h.says(`${WHO} strong`, "Bert");
		const id = await idOf("Bert");
		await does("Go to its session");
		await h.see(`location.pathname.includes(${JSON.stringify(id)}) && !location.pathname.includes("${w.grid}")`);
		await h.page.open(addressOf(w));
		await h.there(onMap("Bert"));
		await nap(300);
	});
	it("show what an agent is at, and what it left running, from its card, its plan and what runs", async () => {
		const leaves301 = call("bash", { command: "nohup sleep 301 >/dev/null 2>&1 &" });
		const steps = ["Read the code", "Write it", "Test it"];
		const script = [leaves301, says({ steps }), says({ done: 1 }), call("bash", { command: "sleep 600" }), "Never."];
		const ida = await w.add("Ida", script, { x: 1040, y: 600 });
		await w.tell(ida, "Mend the clock");
		await w.settled("runs", (all) => all.some(({ state }) => state === "running"));
		await enters("Ida");
		await tap("[data-kurowire-about]");
		await h.says(row("card", "Plan"), "1 of 3");
		await h.says(row("card", "Plan"), "Write it");
		await tap(row("card", "Plan"));
		await h.says(sheet("plan"), "Mend the clock");
		await h.says(sheet("plan"), "In the background: sleep 301");
		await leaves();
		const working = async (): Promise<void> => {
			await tap('[aria-label="Everything else"]');
			await h.says(`${sheet("more")} [data-kurowire-working]`, "1 running, 1 in the background");
			await tap(`${sheet("more")} [data-kurowire-working]`);
			await opens("running");
		};
		await working();
		await h.says(row("running", "In the background"), "sleep 301");
		await tap(row("running", "In the background"));
		await h.says(sheet("runs"), "sleep 301");
		await leaves();
		await working();
		await tap(`${sheet("running")} [data-kurowire-here="Ida"]`);
		await h.gone(SHEET);
		await h.says(`${WHO} strong`, "Ida");
		const going = (await w.settled("runs")).filter(({ state }) => state === "running").map(({ id }) => id);
		await w.as(({ edit }, ctx) => edit.stopRuns({ ids: going }, ctx));
		await w.as(({ edit }, ctx) => edit.stop({ ids: [ida] }, ctx));
		await noErrors(h);
	});
	it("go round among those who have something for one, who asks before who is done", async () => {
		const at = { y: 2400 };
		const [una, udo] = [
			await w.add("Una", [ASKS, "I have asked.", "Amber it is."], { x: 0, ...at }),
			await w.add("Udo", ["It is painted."], { x: 520, ...at }),
		];
		for (const name of ["Dan", "Eva", "Ida", "Ann", "Cid"]) {
			// What they said is seen: they have nothing for anybody.
			await enters(name);
			await nap(800);
			await leaves();
		}
		await w.tell(udo, "Paint it");
		await w.heard(udo, /painted/u);
		await w.tell(una, "Draw it");
		await w.heard(una, /I have asked/u);
		await h.says("[data-kurowire-next]", "2 for you");
		await tap("[data-kurowire-next]");
		await h.says(`${WHO} strong`, "Una");
		await nap(500);
		assert.equal(await h.has(NEXT), false, "first what this one asks");
		await tap(`${HERE} [data-kurowire-choice="Amber"]`);
		await tap(`${HERE} [data-kurowire-send]`);
		await h.says(NEXT, "Next: Udo is done");
		await tap(NEXT);
		await h.says(`${WHO} strong`, "Udo");
		await h.says(HERE, "It is painted.");
		await noErrors(h);
	});
	it("show the tasks between the agents and all that went by, each with its words once it is pressed", async () => {
		const ned = await w.add("Ned", ["The rope holds."], { x: 1040, y: 2400 });
		const moe = await w.add(
			"Moe",
			[assign([{ to: "Ned", title: "Try the rope", details: "Pull twice." }]), "Asked.", "It holds."],
			{ x: 1560, y: 2400 },
		);
		await w.as(({ edit }, ctx) => edit.link({ a: moe, b: ned }, ctx));
		await w.tell(moe, "See to it");
		await w.tasks((all) => all.find(({ title, state }) => title === "Try the rope" && state === "done"));
		await more("Activity");
		const activity = sheet("activity");
		await h.says(activity, "Try the rope");
		assert.doesNotMatch(await h.words(activity), /Pull twice/u);
		await tap(text(`${activity} button`, "Try the rope"));
		await h.says(activity, "Pull twice.");
		await h.says(activity, "The rope holds.");
		await tap('[data-kurowire-activity-part="all"]');
		await h.says(activity, "Moe");
		assert.ok((await h.words(activity)).includes("Ned"), "who it went to");
		await noErrors(h);
	});
	it("lead from New to a sector of one's own and to the protocols", async () => {
		const other = async () => {
			await tap(NEW);
			await opens("new");
			await tap('[data-kurowire-new-part="other"]');
		};
		await other();
		await tap(row("new", "From a protocol"));
		await h.there(`${sheet("settings")} [data-kurowire-protocol]`);
		await leaves();
		await other();
		await tap(row("new", "Sector"));
		await opens("sector");
		await writes(`${sheet("sector")} input`, "Lights");
		await h.key("Enter");
		await w.settled("sectors", (all) => all.some(({ name }) => name === "Lights"));
		await noErrors(h);
	});
	it("start a daemon beside those there are, with a way back to them", async () => {
		const to = await idOf("Ann");
		const rule = { kind: "every", minutes: 600 } as const;
		await w.as(({ edit }, ctx) => edit.putDaemon({ name: "Morning", prompt: "Good morning.", to, rule }, ctx));
		await more("Daemons");
		const fresh = row("daemons", "New daemon");
		await tap(fresh);
		await h.says(sheet("daemons"), "What should it do?");
		await h.says(sheet("daemons"), "Name (it can wait)");
		assert.equal(await h.has(`${sheet("daemons")} [data-kurowire-daemon]`), false, "the sheet is for it alone");
		await tap('[aria-label="Back from New daemon"]');
		await h.there(`${sheet("daemons")} [data-kurowire-daemon="Morning"]`);
		await tap(fresh);
		await writes(`${sheet("daemons")} textarea`, "Count the boats.");
		const start = yes("daemons");
		await h.see(`document.querySelector('${start}')?.disabled === false`);
		await tap(start);
		await w.settled("daemons", (all) => all.length === 2 && all.some(({ prompt }) => prompt === "Count the boats."));
		await h.there(`${sheet("daemons")} [data-kurowire-daemon="Morning"]`);
		await h.thereAre(2, `${sheet("daemons")} [data-kurowire-daemon]`);
		await noErrors(h);
	});
});

describe("a cell on a phone's map", { skip: BROWSER_SKIP }, () => {
	let d: Desk;
	before(async () => {
		d = await desk({ phone: true });
	});
	after(() => d?.close());

	it("says in the row of who asks something what that is", async () => {
		const { h, w } = d;
		const una = await w.add("Una", [ASKS, "I have asked."]);
		const udo = await w.add("Udo", ["It is painted."]);
		await w.as(({ edit }, ctx) => edit.makeCell({ name: "Pair", members: [una, udo], x: 0, y: 0 }, ctx));
		await h.there(onMap("Pair"));
		await w.tell(una, "Draw it");
		await w.heard(una, /I have asked/u);
		await h.page.open(addressOf(w));
		const its = (name: string) => `${onMap("Pair")} [data-row][title="${name}"]`;
		await h.there(`${its("Una")}[data-tone="needs"]`);
		// As near as one reads it.
		await h.gridKey("0");
		await h.says(its("Una"), "How should it look?");
		assert.doesNotMatch(await h.words(its("Udo")), /look/u);
		await noErrors(h);
	});
});

describe("a note one is in on a phone", { skip: BROWSER_SKIP }, () => {
	let d: Desk;
	before(async () => {
		d = await desk({ phone: true });
	});
	after(() => d?.close());

	it("goes on while its card goes into a group behind it", async () => {
		const { h, w } = d;
		const { tap } = thumbOf(() => h);
		const adds = (name: string, y: number) =>
			w.as(({ edit }, ctx) => edit.addNote({ name, text: `Words of ${name}.`, x: 0, y }, ctx));
		const ropes = await adds("Ropes", 0);
		await h.page.open(addressOf(w));
		// Alone it is as wide as the screen, and its card shows the note itself.
		const body = `${onMap("Ropes")} [data-kurowire-note]`;
		await h.says(body, "Words of Ropes.");
		await tap(onMap("Ropes"));
		await h.says(HERE, "Words of Ropes.");
		await nap(500);
		const nets = await adds("Nets", 700);
		await w.as(({ edit }, ctx) => edit.groupNotes({ notes: [ropes.id, nets.id], name: "Gear" }, ctx));
		await h.there(onMap("Gear"));
		await nap(500);
		await h.says(HERE, "Words of Ropes.");
		await noErrors(h);
	});
});

describe("whoever stands right beside on a phone", { skip: BROWSER_SKIP }, () => {
	let d: Desk;
	before(async () => {
		d = await desk({ phone: true });
	});
	after(() => d?.close());

	it("is who one is with once one picked them in the list, there and back as often as one likes", async () => {
		const { h, w } = d;
		const { tap, enters } = thumbOf(() => h);
		// Only among long answers the browser stops what glides to the next page before it got away.
		const long = Array.from(
			{ length: 30 },
			(_, n) => `## ${n}\n\n${"The boat is tarred and dried. ".repeat(8)}`,
		).join("\n\n");
		const names = ["Ann", "Bob", "Cy", "Dot", "Eve"];
		for (const [n, name] of names.entries()) {
			const id = await w.add(name, [`${long}\n\nAll of it is done.`], { x: n * 520, y: 0 });
			await w.tell(id, "Do all of it");
			await w.heard(id, /All of it is done/u);
		}
		await h.page.open(addressOf(w));
		await enters("Ann");
		const on = names.slice(1);
		const back = names.toReversed().slice(1);
		for (const name of [...on, ...back, ...on, ...back]) {
			await nap(600);
			await tap("[data-kurowire-names]");
			await tap(`${sheet("where")} [data-kurowire-here="${name}"]`);
			await h.gone(SHEET);
			await nap(600);
			assert.match(await h.words(WHO), new RegExp(name, "u"));
		}
		await noErrors(h);
	});
});

describe("roles and protocols under a thumb", { skip: BROWSER_SKIP }, () => {
	let d: Desk;
	let h: Hands;
	let w: World;
	const { tap, agrees, cancels, leaves, more } = thumbOf(() => h);
	const { one, save } = rolesIn(() => w);
	const ROLES = ':is([data-kurowire-dialog="roles"], [data-kurowire-panel="roles"])';
	const chip = (name: string) => `${sheet("new")} [data-kurowire-role="${name}"]`;
	const plan = (name: string) => `${sheet("settings")} [data-kurowire-protocol="${name}"]`;
	const opensPlans = async () => {
		await more("Settings");
		await tap(`${sheet("settings")} [data-kurowire-section="protocols"]`);
		await h.there(`${sheet("settings")} [data-kurowire-protocol]`);
	};
	before(async () => {
		d = await desk({ phone: true });
		({ h, w } = d);
		await save({ name: "Skipper", brief: "Steer it." });
		await w.add("Ann", [], { x: 0, y: 0 });
		await h.there(onMap("Ann"));
	});
	afterEach(async () => {
		for (let tries = 0; (await h.has(SHEET)) && tries < 6; tries++) {
			await ((await h.has(sheet("leave"))) ? agrees("leave") : h.js("history.back()"));
			await nap(400);
		}
		await leaves();
	});
	after(() => d?.close());

	it("copy a role into one of its own, and leave the first as it is", async () => {
		await more("Settings");
		await tap(`${sheet("settings")} [data-kurowire-section="roles"]`);
		await tap(`${ROLES} [data-kurowire-role="Skipper"]`);
		await tap("[data-kurowire-copy-role]");
		await h.see(`document.querySelector('${ROLES} ${field("role-text")}')?.value === "Steer it."`);
		await tap(`${ROLES} ${field("role-name")}`);
		await h.over("Mate");
		await tap("[data-kurowire-save-role]");
		assert.equal((await one("Mate")).brief, "Steer it.");
		assert.equal((await one("Skipper")).brief, "Steer it.");
		await noErrors(h);
	});
	it("take a role away from a new agent again, and write one for it on the spot", async () => {
		await tap(NEW);
		await h.there(sheet("new"));
		await tap(chip("Skipper"));
		await h.there(`${chip("Skipper")}[data-on]`);
		await tap(chip("Skipper"));
		await h.gone(`${chip("Skipper")}[data-on]`);
		await tap(`${sheet("new")} [data-kurowire-new-role]`);
		await h.there(ROLES);
		await tap(`${ROLES} ${field("role-name")}`);
		await h.over("Lookout");
		await tap(`${ROLES} ${field("role-text")}`);
		await h.over("Watch the sea.");
		await tap("[data-kurowire-save-role]");
		await one("Lookout", {}, ({ brief }) => brief === "Watch the sea.");
		await h.there(`${chip("Lookout")}[data-on]`);
		await tap(yes("new"));
		await h.gone(SHEET);
		await w.settled("agents", (all) =>
			all.some(({ role, brief }) => role === "Lookout" && brief === "Watch the sea."),
		);
		await noErrors(h);
	});
	it("put the crew of a protocol in the sector by what opens at a press on it, and nothing before that", async () => {
		const crew = async () => (await w.agents()).length;
		const was = await crew();
		await opensPlans();
		await tap(plan("Bug hunt"));
		await h.there(sheet("protocol"));
		await nap(500);
		assert.equal(await crew(), was, "the press alone put it there");
		await tap(row("protocol", "Put it in this sector"));
		await h.gone(SHEET);
		await w.settled("agents", (all) => all.length > was);
		await noErrors(h);
	});
	it("rename, set back and delete the protocol that was pressed, each once one says so", async () => {
		const ways = async (name: string, way: string) => {
			await tap(plan(name));
			await h.there(sheet("protocol"));
			await tap(`${sheet("protocol")} [data-kurowire-protocol-way="${way}"]`);
		};
		await opensPlans();
		const names = () =>
			h.js<string[]>(
				`[...document.querySelectorAll('${sheet("settings")} [data-kurowire-protocol]')].map((each) => each.dataset.kurowireProtocol)`,
			);
		const was = await names();
		await ways("Bug hunt", "rename");
		await tap(field("protocol-name"));
		await h.over("Moth hunt");
		await agrees("rename-protocol");
		await h.there(plan("Moth hunt"));
		await ways("Moth hunt", "reset");
		await agrees("reset-protocol");
		await h.there(plan("Bug hunt"));
		await ways("Bug hunt", "delete");
		await cancels("delete");
		assert.deepEqual(await names(), was);
		await ways("Bug hunt", "delete");
		await agrees("delete");
		await h.gone(plan("Bug hunt"));
		assert.deepEqual(
			await names(),
			was.filter((name) => name !== "Bug hunt"),
		);
		await noErrors(h);
	});
});

describe("a phone of somebody who may only look", { skip: BROWSER_SKIP }, () => {
	let d: Desk;
	before(async () => {
		d = await desk({ phone: true, looksOnly: true });
	});
	after(() => d?.close());

	it("says so with a card, and offers nothing that would change it", async () => {
		const { h, w } = d;
		const { tap, enters, leaves } = thumbOf(() => h);
		const ann: SessionId = await w.add("Ann", [], { x: 0, y: 0 });
		await w.as(({ edit }, ctx) => edit.addNote({ name: "Plan", text: "# Plan", x: 520, y: 0 }, ctx));
		await h.there(onMap("Plan"));
		for (const name of ["Ann", "Plan"]) {
			await enters(name);
			await tap("[data-kurowire-about]");
			await h.says(sheet("card"), "You can look at this grid. To change it takes Editor in its project.");
			assert.deepEqual(
				await h.js(
					`[...document.querySelectorAll('${sheet("card")} button')].map((each) => each.textContent.trim()).filter((words) => words !== "Close")`,
				),
				[],
				name,
			);
			await leaves();
		}
		assert.equal((await w.agent("Ann")).id, ann);
		await noErrors(h);
	});
});

describe("a phone whose browser says nothing of its keyboard", { skip: BROWSER_SKIP }, () => {
	let d: Desk;
	before(async () => {
		d = await desk({ phone: true });
	});
	after(() => d?.close());

	it("has what one writes and what sends it in the upper half of the screen, until it does say so", async () => {
		const { h, w } = d;
		const { tap, leaves } = thumbOf(() => h);
		await w.add("Ann", [], { x: 0, y: 0 });
		// As in a page that stands in another one: Safari tells nothing there.
		const source = `Object.defineProperty(globalThis, "parent", { value: { postMessage() {} } })`;
		await h.page.browser.call("Page.addScriptToEvaluateOnNewDocument", { source });
		await h.page.open(addressOf(w));
		await h.there(onMap("Ann"));
		const [HIGH, OVER_KEYS] = [844, 508];
		const send = `${sheet("new")} [data-kurowire-foot] button`;
		const foot = async () => (await h.box(send)).bottom;
		const isOver = (edge: number) => `document.querySelector('${send}').getBoundingClientRect().bottom <= ${edge}`;
		await tap(NEW);
		await h.at(send);
		assert.ok((await foot()) > HIGH / 2, "nobody writes yet");
		await tap(`${sheet("new")} ${field("first")}`);
		await h.see(isOver(HIGH / 2));
		const { top, bottom } = await h.box(`${sheet("new")} ${field("first")}`);
		assert.ok(top >= 0 && bottom <= (await foot()), `what one writes is from ${top} to ${bottom}`);
		// From field to field it stays, and goes as one is through.
		await h.js(`document.querySelector('${sheet("new")} ${field("name")}').focus()`);
		await nap(500);
		assert.ok((await foot()) <= HIGH / 2, "the keyboard is still up");
		await h.js("document.activeElement.blur()");
		await h.see(`!(${isOver(HIGH / 2)})`);
		// Told after all, it goes by that from then on.
		await tap(`${sheet("new")} ${field("first")}`);
		await h.see(isOver(HIGH / 2));
		await h.page.browser.size({ width: 390, height: OVER_KEYS, phone: true });
		await h.see(`${isOver(OVER_KEYS)} && !(${isOver(OVER_KEYS / 2)})`);
		await h.page.browser.size({ width: 390, height: HIGH, phone: true });
		await leaves();
		await noErrors(h);
	});
});
