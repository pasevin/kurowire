// Daemons that look first, by hand: the command in the form, a try of it, the list, and a yes to one an agent wrote. Runs
// with the browser tests: PI_ROAM_BROWSER_TESTS=1 CHROMIUM_BIN=<chromium> npm test
import assert from "node:assert/strict";
import { rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import type { SessionId } from "@earendil-works/pi-roam/v1";
import { BROWSER_SKIP } from "@earendil-works/pi-roam/v1/testing";
import { type Desk, desk } from "./desk.ts";
import { dialog, found, submit, text } from "./elements.ts";
import { type Hands, noErrors } from "./hands.ts";
import type { World } from "./kit.ts";
import { stepsIn } from "./steps.ts";
import { row, sheet, thumbOf } from "./thumb.ts";

const LOOK = '[data-kurowire-field="look"]';
const TRIED = "[data-kurowire-tried]";
const RULE = { kind: "every", minutes: 600 } as const;
/** As long as somebody would write one, and as one that goes wrong may say it. */
const LONG =
	"gh issue list --repo pasevin/kurowire --search 'created:>2027-01-01 -author:pasevin' --json number,title,author " +
	"--jq '.[] | \"#\\(.number) \\(.title), by \\(.author.login)\"' | grep -v 'by dependabot' | sort -t'#' -k2 -n | head -40";

let d: Desk;
let h: Hands;
let w: World;
const { asAgent } = stepsIn(() => w);
/** Starts a daemon for `to` past the page: a person's, or operator `by`'s. */
const starts = (name: string, to: SessionId, look: string, by?: SessionId) => {
	const daemon = { name, prompt: "Read what is new and answer who asked.", to, rule: RULE, look };
	return by === undefined
		? w.as(({ edit }, ctx) => edit.putDaemon(daemon, ctx))
		: asAgent(by, (use, ctx) => use.putDaemon(daemon, ctx));
};
const one = (name: string) => `${dialog("daemons")} [data-kurowire-daemon="${name}"]`;
const daemons = async () => {
	await h.click("[data-kurowire-more]");
	await h.choose("Daemons");
	await h.there(dialog("daemons"));
};
const isOver = async () => {
	await h.key("Escape");
	await h.gone(dialog("daemons"));
};

describe("a daemon that looks first, by hand", { skip: BROWSER_SKIP }, () => {
	let boss: SessionId;
	let ann: SessionId;
	before(async () => {
		d = await desk();
		({ h, w } = d);
		boss = await w.add("Boss", ["ok"], { operator: true, x: 0, y: 0 });
		ann = await w.add("Ann", ["Seen.", "Seen again."], { x: 520, y: 0 });
	});
	after(() => d?.close());

	it("tries a command from the form, asks nobody by that, and starts with it", async () => {
		await daemons();
		await h.pick(`${dialog("daemons")} select`, ann);
		await h.click('[data-kurowire-field="daemon"]');
		await h.write("Read what is new");
		assert.equal(await h.has(text("button", "Try it")), false, "nothing is there to try");
		await h.says(dialog("daemons"), "Ann is asked only if it says something");
		await h.click(LOOK);
		await h.write("cat news.txt 2>/dev/null; true");
		await h.click(text("button", "Try it"));
		await h.says(TRIED, "It said nothing, so nobody would be asked.");
		await writeFile(join(w.folder, "news.txt"), "Issue 9 is new\n");
		await h.click(text("button", "Try it"));
		await h.says(TRIED, "It said this, so Ann would be asked:");
		await h.says(`${TRIED} pre`, "Issue 9 is new");
		await h.shot("look-form-tried");
		// What was tried is over once it reads another way.
		await h.click(LOOK);
		await h.write(" ; nonsuch");
		assert.equal(await h.words(TRIED), "");
		await h.click(text("button", "Try it"));
		await h.says(TRIED, "It went wrong, so nobody would be asked:");
		await h.says(TRIED, "not found");
		await h.fill(LOOK, "cat news.txt 2>/dev/null; true");
		assert.deepEqual([await w.said(ann), (await w.settled("daemons")).length], [[], 0]);
		await h.click(submit("daemons"));
		const [made] = await w.settled("daemons", (all) => all.length === 1);
		assert.deepEqual([made?.look?.command, made?.look?.allowed], ["cat news.txt 2>/dev/null; true", true]);
		await h.says(one("Read what is new"), "cat news.txt");
	});
	it("says in the list what came of it, asked for now", async () => {
		const its = one("Read what is new");
		const now = `${its} [aria-label^="Run now"]`;
		const small = `${its} small`;
		await h.click(now);
		await h.says(small, "and asked Ann");
		await w.heard(ann, /│ Issue 9 is new\n---\nSeen\./u);
		await h.click(now);
		await h.says(small, "nothing but what it said before");
		await rm(join(w.folder, "news.txt"));
		await h.click(now);
		await h.says(small, "nothing new");
		assert.match(await h.words(small), /looked at \d\d:\d\d/u);
		assert.equal((await w.said(ann)).length, 2);
		await isOver();
		await starts(
			"Broken",
			ann,
			`${LONG}; echo 'HTTP 401: Bad credentials, try again with another token' >&2; exit 4`,
		);
		await daemons();
		await h.click(`${one("Broken")} [aria-label^="Run now"]`);
		await h.says(`${one("Broken")} small`, "which went wrong");
		await h.says(`${one("Broken")} [data-kurowire-look-error]`, "HTTP 401: Bad credentials");
		const colour = (what: string) => h.js<string>(`getComputedStyle(${found(`${one("Broken")} ${what}`)}).color`);
		assert.notEqual(await colour("[data-kurowire-look-error]"), await colour("small"));
		await h.shot("look-list");
		await isOver();
	});
	it("waits for a person's yes to what an agent wrote, and is among what is for them", async () => {
		await starts("Desk", ann, LONG, boss);
		await h.says("[data-kurowire-next]", "1 for you");
		await h.click("[data-kurowire-next]");
		const its = one("Desk");
		await h.says(its, "Nobody has allowed this command for Ann yet.");
		await h.says(its, `it runs by itself in ${w.folder}`);
		await h.see(`${found(`${its} [aria-label^="Run now"]`)}.disabled`);
		await h.says(`${its} [data-kurowire-command]`, "head -40");
		// All of it is in sight: what is hidden isn't read.
		await h.see(
			`(({ scrollHeight, clientHeight }) => scrollHeight <= clientHeight + 1)(${found(`${its} [data-kurowire-command]`)})`,
		);
		await h.shot("look-allow");
		await h.click(`${its} [data-kurowire-allow]`);
		await w.settled("daemons", (all) => all.every(({ look }) => look?.allowed === true));
		await h.gone(`${its} [data-kurowire-allow]`);
		await isOver();
		await h.gone("[data-kurowire-next]");
		// Her work is somewhere else: a person's own command asks too, and says why.
		const side = await w.as(({ edit }, ctx) => edit.openSector({ name: "Side" }, ctx));
		await w.as(({ edit }, ctx) => edit.moveAgents({ ids: [ann], sector: side.id }, ctx));
		await h.says("[data-kurowire-next]", "3 for you");
		await h.click("[data-kurowire-next]");
		await h.says(one("Broken"), "Ann works somewhere else now, so this asks for your yes again.");
		await h.says(one("Broken"), `it runs by itself in ${side.workdir}`);
		await h.shot("look-moved");
		for (const name of ["Broken", "Desk", "Read what is new"]) {
			await h.click(`${one(name)} [data-kurowire-allow]`);
			await h.gone(`${one(name)} [data-kurowire-allow]`);
		}
		await isOver();
		await h.gone("[data-kurowire-next]");
	});
	it("is ended by the kill switch while no agent works", async () => {
		const { id } = await starts("Slow", ann, "sleep 50");
		const came = w.as(({ edit }, ctx) => edit.runDaemon({ id }, ctx));
		await h.click("[data-kurowire-kill]");
		await h.there(text("p", "Slow runs its command now, and that ends too."));
		await h.click(text("button", "Kill switch"));
		assert.equal((await came).came, "stopped");
		await h.gone("[data-kurowire-kill]");
		await daemons();
		await h.says(`${one("Slow")} small`, "and was ended before it was through");
		await isOver();
	});
	it("says in the form that its agent works nowhere", async () => {
		await w.workIn(ann, null);
		await daemons();
		await h.click(text(`${dialog("daemons")} button`, "New daemon"));
		await h.pick(`${dialog("daemons")} select`, ann);
		await h.says(dialog("daemons"), "Ann works in no folder, so there is nowhere to run a command.");
		await h.see(`${found(LOOK)}.disabled`);
		await isOver();
	});
	it("wrote no error to the page", () => noErrors(h));
});

describe("a daemon that looks first, on a phone", { skip: BROWSER_SKIP }, () => {
	const { tap } = thumbOf(() => h);
	let ann: SessionId;
	before(async () => {
		d = await desk({ phone: true });
		({ h, w } = d);
		const boss = await w.add("Boss", ["ok"], { operator: true, x: 0, y: 0 });
		ann = await w.add("Ann", ["Seen."], { x: 520, y: 0 });
		await starts("Desk", ann, LONG, boss);
	});
	after(() => d?.close());

	it("waits for a yes in its own sheet, its command whole", async () => {
		await h.says("[data-kurowire-next]", "1 for you");
		await tap("[data-kurowire-next]");
		const its = `${sheet("daemons")} [data-kurowire-daemon="Desk"]`;
		await h.says(its, "Waits for you to allow its command");
		await tap(its);
		await h.says(sheet("daemon"), "head -40");
		await h.see(`${row("daemon", "Run now").replace(/^js:/u, "")}.disabled`);
		await h.shot("look-phone-allow");
		await tap(`${sheet("daemon")} [data-kurowire-allow]`);
		await w.settled("daemons", ([first]) => first?.look?.allowed === true);
		await h.gone(`${sheet("daemon")} [data-kurowire-allow]`);
		await h.key("Escape");
		await h.gone(sheet("daemon"));
		await h.says(its, "Ann · Every 10 hours");
	});
	it("is written and tried in the sheet of a new one", async () => {
		await tap(row("daemons", "New daemon"));
		await h.says(sheet("daemons"), "Look first (it can be left out)");
		await h.pick(`${sheet("daemons")} select`, ann);
		await h.reach(LOOK);
		await h.tap(await h.at(LOOK));
		await h.write("echo 'Issue 9 is new'");
		await tap(text("button", "Try it"));
		await h.says(TRIED, "It said this, so Ann would be asked:");
		const { left, right } = await h.box(sheet("daemons"));
		const { right: edge } = await h.box(text("button", "Try it"));
		assert.ok(left >= 0 && edge <= right);
		await h.shot("look-phone-form");
		assert.deepEqual(await w.said(ann), []);
	});
	it("wrote no error to the page", () => noErrors(h));
});
