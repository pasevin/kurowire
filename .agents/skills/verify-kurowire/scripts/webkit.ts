// The grid in WebKit, the engine of Pi's Mac app: the main things a person does, by mouse and keys, and pictures in
// light, dark and neon to look at. The suites themselves run in Chromium.
//
//   verify webkit
// biome-ignore-all lint/suspicious/noMisplacedAssertion: a step is a test here, and the next ones run though it failed
import assert from "node:assert/strict";
import { appendFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as nap } from "node:timers/promises";
import { webkit } from "playwright-core";
import { say as tells } from "../../../../deliver.ts";
import { sure } from "../../../../sure.ts";
import { desk, WINDOW } from "../../../../test/desk.ts";
import {
	card,
	collapsed,
	composer,
	dialog,
	field,
	head,
	LARGE,
	member,
	NOTE,
	READER,
	STAGE,
	sectorRow,
	submit,
	talk,
} from "../../../../test/elements.ts";
import { assign, call } from "../../../../test/kit.ts";
import { slug } from "../../../../test/proof.ts";

const [proof] = process.argv.slice(2) as [string];
mkdirSync(proof, { recursive: true });
const { h, w, close } = await desk();
const boss = await w.add("Boss", [assign([{ to: "Ann", title: "Look", details: "x" }]), "Asked.", "All good."], {
	x: 0,
	y: 0,
	operator: true,
	role: "Operator",
});
const { id: cell } = await w.as(({ edit }, ctx) =>
	edit.makeCell({ name: "Team", members: [], x: 1040, y: 0, goal: "Build", spawner: boss }, ctx),
);
const ann = await w.add("Ann", [call("bash", { command: "sleep 2" }), "Looked.", "ok"], {
	x: 520,
	y: 0,
	role: "Builder",
});
await w.add("Bob", ["ok"], { cell, role: "Tester" });
await w.add("Cy", ["ok"], { cell });
await w.as(({ edit }, ctx) => edit.addNote({ name: "Plan", text: "# Plan\n\nBuild it.", x: 1040, y: 420 }, ctx));
await w.as(({ edit }, ctx) => edit.link({ a: boss, b: ann }, ctx));

const browser = await webkit.launch();
const context = await browser.newContext({ viewport: WINDOW, deviceScaleFactor: 1.5 });
// Signed in as the page the suites drive.
const { url, kept } = await h.js<{ url: string; kept: Record<string, string> }>(
	"({ url: location.href, kept: { ...localStorage } })",
);
await context.addInitScript((all) => {
	for (const [key, value] of Object.entries(all)) {
		if (localStorage.getItem(key) === null) {
			localStorage.setItem(key, value);
		}
	}
}, kept);
const page = await context.newPage();
page.setDefaultTimeout(15_000);
const errors: string[] = [];
page.on("pageerror", (error) => errors.push(error.message));
// Playwright puts a stylesheet of its own on the page for each picture, which Pi's page refuses.
let picturing = false;
page.on("console", (said) => said.type() === "error" && !picturing && errors.push(said.text()));

/** Waits until the page has drawn what it was told before. */
const drawn = () =>
	page.evaluate(async () => {
		await new Promise(requestAnimationFrame);
		await new Promise(requestAnimationFrame);
	});
/** Waits until nothing is on its way any more: the view stands still, and no colour changes. */
const calm = () =>
	page.evaluate(async () => {
		const view = () => document.querySelector("[data-kurowire-stage] > div")?.getAttribute("style");
		// Those of what isn't drawn just now stay on the list when they are over.
		const isChanging = () =>
			document.getAnimations().some((each) => each instanceof CSSTransition && each.playState === "running");
		let [last, since] = [view(), performance.now()];
		while (performance.now() - since < 200) {
			await new Promise(requestAnimationFrame);
			if (isChanging() || view() !== last) {
				[last, since] = [view(), performance.now()];
			}
		}
	});
/** Presses a key with the focus on the grid. */
const press = async (key: string) => {
	await page.locator(STAGE).focus();
	// The keys are the grid's once the page has drawn that the field one wrote in was left.
	await drawn();
	await page.keyboard.press(key);
};
const until = async <T>(read: () => Promise<T>, done: (value: T) => boolean) => {
	for (let tries = 0; ; tries++) {
		const value = await read();
		if (done(value)) {
			return value;
		}
		assert.ok(tries < 100, `still ${JSON.stringify(value)}`);
		await nap(100);
	}
};

/** A step that hangs is a failure like any other. */
const aMinute = async () => {
	await nap(60_000);
	throw new Error("not within a minute");
};
const failed: string[] = [];
/** Does `run`, and takes a picture of the page once that is at rest again. */
const step = async (name: string, run: () => Promise<void>) => {
	const toRest = async () => {
		await run();
		await calm();
	};
	let line = `pass ${name}`;
	try {
		await Promise.race([toRest(), aMinute()]);
	} catch (error) {
		failed.push(name);
		line = `FAIL ${name}: ${error instanceof Error ? error.message.split("\n").slice(0, 6).join(" ") : error}`;
	}
	console.log(line);
	appendFileSync(join(proof, "tests.txt"), `${line}\n`);
	picturing = true;
	await page.screenshot({ caret: "initial", path: join(proof, `${slug(name)}.png`) });
	// What the page said of the picture is here once it answers again.
	await drawn();
	picturing = false;
};

await step("opens the grid", async () => {
	await page.goto(url);
	await page.locator(`${card("Ann")} [data-composer-field]`).waitFor();
	await page.locator(member("Bob")).waitFor();
	await press("Shift+!");
});
await step("writes to an operator, and its task goes round", async () => {
	await page.locator(composer("Boss")).click();
	await page.keyboard.type("Have it looked at");
	await page.keyboard.press("Enter");
	await page.locator(card("Boss")).getByText("All good.").waitFor();
	await page.locator(card("Ann")).getByText("Looked.").first().waitFor();
});
await step("moves a card by its head, and undoes it", async () => {
	const { x } = await w.agent("Ann");
	const box = sure(await page.locator(head("Ann")).boundingBox());
	await page.mouse.move(box.x + 5, box.y + 5);
	await page.mouse.down();
	await page.mouse.move(box.x + 5, box.y + 160, { steps: 12 });
	await page.mouse.up();
	await until(
		() => w.agent("Ann"),
		(now) => now.y > 50,
	);
	await press("Meta+z");
	await until(
		() => w.agent("Ann"),
		(now) => now.x === x && now.y === 0,
	);
});
await step("opens an agent large by a double click, and closes it", async () => {
	await page.locator(head("Ann")).dblclick();
	await page.locator(`${LARGE} [data-composer-field]`).waitFor();
	await press("Escape");
	await page.locator(LARGE).waitFor({ state: "detached" });
});
await step("wears neon in one opened large, its letters softer", async () => {
	const colour = (at: string) =>
		page
			.locator(at)
			.first()
			.evaluate((element) => getComputedStyle(element).color);
	await press("Shift+N");
	await page.locator(head("Ann")).dblclick();
	await page.locator(`${LARGE} [data-composer-field]`).waitFor();
	await calm();
	assert.equal(await colour(`${LARGE} > *`), "rgb(188, 202, 215)");
	assert.equal(await colour("[data-kurowire-look]"), "rgb(220, 236, 247)");
});
await press("Escape");
await page.locator(LARGE).waitFor({ state: "detached" });
await press("Shift+N");
await step("opens the grid's settings by the gear", async () => {
	await page.locator("[data-kurowire-settings]").click();
	await page.locator('[data-kurowire-dialog="settings"]').waitFor();
	await calm();
});
await press("Escape");
await page.locator('[data-kurowire-dialog="settings"]').waitFor({ state: "detached" });
const [WORKED, MEANWHILE] = [/Line 39/u, /Meanwhile/u];
await step("answers what an agent asks, at the end of what scrolls", async () => {
	const matter = {
		about: "Colours",
		questions: ["Walls", "Doors", "Floor", "Roof", "Stairs"].map((name) => ({
			question: `${name}: which colour?`,
			because: "It can be painted over.",
			choices: ["Red", "Blue"],
			suggested: ["Blue"],
		})),
	};
	const long = Array.from({ length: 40 }, (_, n) => `Line ${n}.`).join("\n\n");
	const gil = await w.add("Gil", [long, call("ask_person", matter), "Asked.", "Meanwhile.", "Blue it is."], {
		x: 0,
		y: 640,
	});
	await w.tell(gil, "Work");
	await w.heard(gil, WORKED);
	await w.tell(gil, "Go");
	// Before that nobody needs one, and the key goes nowhere. "1 for you" alone may still be what it answered before.
	const form = page.locator(`${card("Gil")} [data-kurowire-questions]`);
	await form.waitFor();
	await page.locator(`${card("Gil")}[data-tone="needs"]`).waitFor();
	await press(".");
	await form.locator("input:focus").waitFor();
	// Its last words as still text, or its own conversation: whichever of the two is in front.
	const scroller = page.locator(talk("Gil"));
	const topOf = async (what: ReturnType<typeof page.locator>) =>
		sure(await what.boundingBox()).y - sure(await scroller.boundingBox()).y;
	const dock = page.locator(`${card("Gil")} [data-kurowire-dock]`);
	await until(
		() => topOf(dock),
		(top) => top > 0 && top < 80,
	);
	await page.keyboard.press("2");
	await calm();
	// On a zoomed card too, its buttons are at the lower edge of what scrolls.
	for (const zoom of ["0", "-", "-", "0"]) {
		await press(zoom);
		await calm();
		const [foot, all] = [sure(await form.locator("footer").boundingBox()), sure(await scroller.boundingBox())];
		assert.ok(Math.abs(foot.y + foot.height - all.y - all.height) < 3, `${zoom}: ${JSON.stringify([foot, all])}`);
	}
	picturing = true;
	await page.screenshot({ path: join(proof, "a-question.png") });
	await drawn();
	picturing = false;
	await form.locator("p").first().hover();
	await page.mouse.wheel(0, -700);
	const pill = page.locator(`${card("Gil")} [data-kurowire-to-question]`);
	await pill.waitFor();
	await calm();
	const before = await topOf(dock);
	await w.tell(gil, "How is it?");
	await w.heard(gil, MEANWHILE);
	await nap(1000);
	// What came stands before the form: it is further down by that, and what one reads stays.
	assert.ok((await topOf(dock)) >= before, `it went from ${before} to ${await topOf(dock)}`);
	assert.ok(await pill.isVisible());
	await pill.click();
	await pill.waitFor({ state: "detached" });
	await form.locator("[data-kurowire-suggested]").click();
	await form.locator("[data-kurowire-send]").click();
	await page.locator(card("Gil")).getByText("Blue it is.").waitFor();
	await w.as(({ edit }, ctx) => edit.remove({ ids: [gil], archive: true }, ctx));
	await page.locator(card("Gil")).waitFor({ state: "detached" });
	await press("Shift+!");
});
await step("reads one of a cell beside the others", async () => {
	await page
		.locator(`${member("Bob")} button`)
		.first()
		.click();
	await page.locator(`${READER} [data-composer-field]`).waitFor();
	await page.locator("[data-kurowire-reader-close]").click();
});
await step("offers the card's menu on a right click, and collapses", async () => {
	await page.locator(head("Ann")).click({ button: "right" });
	await page.getByRole("menuitem", { name: "Collapse" }).click();
	await page.locator(collapsed("Ann")).waitFor();
	await press("c");
	await page.locator(collapsed("Ann")).waitFor({ state: "detached" });
});
await step("spawns an agent by its form", async () => {
	await press("a");
	await page.locator(`${dialog("agent")} ${field("name")}`).fill("Dee");
	await page.locator(submit("agent")).click();
	await page.locator(card("Dee")).waitFor();
});
await step("puts a session on the grid, the button in view though the window is low", async () => {
	const fay = await w.makeSession("Fay");
	// A menu closes as the conversation of a new card arrives.
	await page.locator(composer("Dee")).waitFor();
	await calm();
	await page.locator("[data-kurowire-more]").click();
	await page.getByRole("menuitem", { name: "Add something already here" }).click();
	await page.locator(dialog("existing")).getByText("Fay").click();
	await page.locator(submit("put-on")).waitFor();
	await page.setViewportSize({ width: 1680, height: 560 });
	await calm();
	const box = sure(await page.locator(submit("put-on")).boundingBox());
	assert.ok(box.y > 0 && box.y + box.height <= 560, `it is at ${box.y}`);
	picturing = true;
	await page.screenshot({ path: join(proof, "put-on-low.png") });
	await drawn();
	picturing = false;
	await page.locator(submit("put-on")).click();
	await page.locator(card("Fay")).waitFor();
	await page.setViewportSize(WINDOW);
	// With one more card the note after this is too small to write in.
	await w.as(({ edit }, ctx) => edit.remove({ ids: [fay], archive: true }, ctx));
});
await step("writes in a note, and goes on while agents arrive", async () => {
	const note = page.locator(NOTE);
	await press("Shift+!");
	await calm();
	await note.getByRole("button", { name: "Edit" }).click();
	const words = note.locator("[contenteditable]").first();
	await words.click();
	await page.keyboard.press("Meta+ArrowDown");
	let said = "Build it.";
	for (let n = 0; n < 4; n++) {
		await w.as(({ edit }, ctx) => edit.addAgent({ name: `Eve ${n}`, x: 0, y: 640 + n * 380 }, ctx));
		// Without a pause: a card takes the caret for some milliseconds only.
		for (let word = 0; word < 40; word++) {
			await page.keyboard.insertText(` ${n}.${word}`);
			said += ` ${n}.${word}`;
			await nap(8);
		}
	}
	await until(
		() => words.innerText(),
		(text) => text.includes(said),
	);
	assert.equal(await page.locator("[data-kurowire-dialog]").count(), 0);
});
await step("zooms and goes far", async () => {
	await press("Shift+!");
	await calm();
	for (let n = 0; n < 4; n++) {
		await press("-");
	}
});
await step("zooms by a trackpad's pinch, about where it is, over a card too, and the page itself never", async () => {
	await press("Shift+!");
	await calm();
	const box = sure(await page.locator(card("Ann")).boundingBox());
	const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
	/** Tells the page of a pinch as WebKit does; what it left undone of it, and where the grid is then. */
	const pinch = (...scales: readonly number[]) =>
		page.evaluate(
			([{ x, y }, all]) => {
				const on = document.elementFromPoint(x, y);
				const world = document.querySelector("[data-kurowire-stage] > div");
				if (on === null || world === null) {
					throw new Error("the grid isn't there");
				}
				// No script can make one of WebKit's own here: these have what is read of those.
				const say = (type: string, scale: number) =>
					!on.dispatchEvent(
						Object.assign(new Event(type, { bubbles: true, cancelable: true }), {
							scale,
							clientX: x,
							clientY: y,
						}),
					);
				const heard = [
					say("gesturestart", 1),
					...all.map((scale) => say("gesturechange", scale)),
					say("gestureend", all.at(-1) ?? 1),
				];
				// What rolls on after it.
				on.dispatchEvent(
					new WheelEvent("wheel", { bubbles: true, cancelable: true, clientX: x, clientY: y, deltaY: 40 }),
				);
				const { a: zoom, e, f } = new DOMMatrix(getComputedStyle(world).transform);
				return { heard: heard.every(Boolean), zoom, x: (x - e) / zoom, y: (y - f) / zoom };
			},
			[at, scales] as const,
		);
	const was = await pinch(1);
	const near = await pinch(1.2, 1.5);
	assert.ok(was.heard && near.heard, "the page may zoom too");
	assert.ok(Math.abs(near.zoom / was.zoom - 1.5) < 0.01, JSON.stringify([was, near]));
	// The stage begins further in than the page: by that much less, the nearer it is.
	const stage = sure(await page.locator(STAGE).boundingBox());
	const there = ({ x, y, zoom }: typeof was) => [x - stage.x / zoom, y - stage.y / zoom] as const;
	assert.ok(
		there(was).every((one, way) => Math.abs(one - sure(there(near)[way])) < 1),
		JSON.stringify([was, near]),
	);
	const far = await pinch(0.8, 0.5);
	assert.ok(Math.abs(far.zoom / near.zoom - 0.5) < 0.01, JSON.stringify([near, far]));
});
const isNeon = () => page.evaluate(() => document.documentElement.dataset.kurowireTheme === "neon");
await step("wears neon", async () => {
	await press("Shift+!");
	await press("Shift+N");
	await until(isNeon, Boolean);
	await calm();
	assert.ok(await isNeon());
});
await step("reads in the dark", async () => {
	await press("Shift+N");
	await until(isNeon, (neon) => !neon);
	await page.emulateMedia({ colorScheme: "dark" });
	await calm();
	assert.ok(!(await isNeon()));
});
const { id: side } = await w.as(({ edit }, ctx) => edit.openSector({ name: "Side", kind: "shared" }, ctx));
const { id: pair } = await w.as(({ edit }, ctx) =>
	edit.makeCell({ name: "Pair", sector: side, members: [], x: 0, y: 0 }, ctx),
);
const gil = await w.add(
	"Gil",
	[call("report_status", { steps: ["Read", "Write", "Test"], done: 1 } as never), "It is in `a.txt`."],
	{ cell: pair, sector: side },
);
for (const [at, name] of ["Draft", "Log"].entries()) {
	await w.as(({ edit }, ctx) =>
		edit.addNote({ name, text: `# ${name}`, sector: side, x: 900 + at * 480, y: 0, w: 380, h: 340 }, ctx),
	);
}
await step("groups a note with another by a drag, moves the grid over it by a swipe, and takes it back", async () => {
	await page.locator(sectorRow("Side")).click();
	await page.locator(card("Log")).waitFor();
	await press("Shift+!");
	await calm();
	const [from, to] = [
		sure(await page.locator(head("Log")).boundingBox()),
		sure(await page.locator(card("Draft")).boundingBox()),
	];
	await page.mouse.move(from.x + 5, from.y + 5);
	await page.mouse.down();
	await page.mouse.move(to.x + to.width / 2, to.y + to.height * 0.6, { steps: 12 });
	await page.getByText("Group with Draft").waitFor();
	await page.mouse.up();
	const group = page.locator("[data-kurowire-group]");
	await group.waitFor();
	await page.locator("[data-kurowire-joins]").waitFor({ state: "detached" });
	await calm();
	const was = sure(await group.boundingBox());
	await page.mouse.move(was.x + was.width / 2, was.y + was.height + 12);
	for (let turn = 0; turn < 6; turn++) {
		await page.mouse.wheel(0, -20);
	}
	await until(
		async () => sure(await group.boundingBox()).y - was.y,
		(moved) => Math.abs(moved - 120) < 2,
	);
});
await step("shows an agent's plan in its cell, all its steps in line, and a file it names", async () => {
	await w.tell(gil, "Go");
	await press("Shift+!");
	await page.locator(`${member("Gil")} [data-kurowire-plan]`).waitFor();
	await page
		.locator(`${member("Gil")} button`)
		.first()
		.click();
	const plan = page.locator(`${READER} [data-kurowire-plan]`);
	await plan.getByRole("button").click();
	const [line, first] = [sure(await plan.boundingBox()), sure(await plan.locator("li").first().boundingBox())];
	assert.ok(first.x - line.x > line.width * 0.02, `its steps are at the edge: ${first.x - line.x}`);
	await page
		.locator(`${READER} [data-way]:not([data-behind]) :is([data-mention-open], [data-kurowire-onward="file"])`)
		.click();
	await page.locator(`${dialog("shown")} [data-files-pane-file]`).waitFor();
	picturing = true;
	await page.screenshot({ path: join(proof, "file-from-a-cell.png") });
	await drawn();
	picturing = false;
	await page.keyboard.press("Escape");
	await page.locator(dialog("shown")).waitFor({ state: "detached" });
	assert.equal(await plan.locator("li").count(), 3);
});
const { id: heard } = await w.as(({ edit }, ctx) => edit.openSector({ name: "Heard", kind: "shared" }, ctx));
const hal = await w.add("Hal", ["Heard one.", "Heard two."], { sector: heard, x: 0, y: 0, h: 560 });
const POINTS = Array.from({ length: 60 }, (_, n) => `- Point ${n} of **all** there is to say about it`).join("\n");
for (const [at, text] of [
	`[Task a1b2c3d4] The long one\n\n${POINTS}`,
	"The **short** one.\n\n- one\n- two",
].entries()) {
	await w.asServer((ctx) =>
		tells(
			{
				to: hal,
				text,
				author: { kind: "agent", session: ann, name: "Ann" },
				requestId: `hal:${at}`,
				whenBusy: "steer",
			},
			ctx,
		),
	);
	await w.heard(hal, at === 0 ? /Heard one/u : /Heard two/u);
}
await step("opens what another agent said where its line stands, asleep and awake", async () => {
	await page.locator(sectorRow("Heard")).click();
	await page.locator(card("Hal")).waitFor();
	await press("Shift+!");
	await calm();
	const line = (words: string) =>
		page.locator(`${card("Hal")} [data-way]:not([data-behind]) [data-kurowire-line]`, { hasText: words });
	const whole = (words: string) =>
		page.locator(`${card("Hal")} [data-way]:not([data-behind]) article li`, { hasText: words });
	for (const [words, last] of [
		["The short one", "two"],
		["The long one", "Point 59 of"],
	] as const) {
		const was = sure(await line(words).boundingBox()).y;
		await line(words).click();
		await whole(last).waitFor();
		await nap(600);
		const is = sure(await line(words).boundingBox()).y;
		assert.ok(Math.abs(is - was) < 2, `${words} went from ${was} to ${is}`);
		await line(words).click();
		await whole(last).waitFor({ state: "detached" });
		await nap(300);
	}
});
await step("wrote no error to the page", async () => assert.ok(errors.length === 0, errors.join(" | ")));
await browser.close();
await close();
process.exit(failed.length === 0 ? 0 : 1);
