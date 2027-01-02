// How a grid does with 20, 100 and 300 agents: how it opens, moves and answers a press, what it takes of memory and what
// goes over the wire. As a desktop, as a phone, and in WebKit where that can be measured.
//
//   verify speed [agents…] [desktop | phone | webkit | webkit-phone …] [times | wire | drag | spending] [of <commit>]
//
// The times are worth something only while the machine does little else: the load is written down with them. What goes over
// the wire and what the page holds is the same on a busy one.
import { execFileSync } from "node:child_process";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { loadavg } from "node:os";
import { join } from "node:path";
import { setTimeout as nap } from "node:timers/promises";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { sure } from "../../../../sure.ts";
import { talksOn } from "../../../../test/kit.ts";
import { atWork, type Loaded, loaded, seeded } from "../../../../test/speed.ts";
import { job } from "../../../../test/speed-model.ts";
import { runNow } from "../../../../transcript.ts";
import { PI, PROOFS, REPO, version } from "./bench.ts";
import { type Act, acted, goIn, goOn, goTo, inSight, move, opened, press, pressed, spentBy } from "./speed/acts.ts";
import { draggedRows, dragsOf } from "./speed/drag.ts";
import { DESKTOP, type Device, PHONE, SAFARI, SAFARI_PHONE, Watching } from "./speed/page.ts";
import { profiled, type Spending } from "./speed/profile.ts";
import { type Holds, type Numbers, reportOf } from "./speed/report.ts";
import { type Went, Wire } from "./speed/wire.ts";

const [proof, ...words] = process.argv.slice(2) as [string, ...string[]];
/** The commit that is measured; `undefined`: what is here now. */
const of = words.includes("of") ? words[words.indexOf("of") + 1] : undefined;
const KEPT = join(PROOFS, "speed-seeds");

const swing = (n: number, by: number, half: number) => (n % (2 * half) < half ? by : -by);

async function memoryOf(watching: Watching): Promise<Holds> {
	for (let n = 0; n < 3; n++) {
		await watching.cdp.send("HeapProfiler.collectGarbage");
		await nap(150);
	}
	const { nodes, listeners, heap } = await spentBy(watching);
	return { nodes, listeners, heap, process: await processOf(watching) };
}

/** How much memory the page's process takes, as the system says it. */
async function processOf(watching: Watching): Promise<number> {
	const browser = await sure(watching.page.context().browser()).newBrowserCDPSession();
	const { processInfo } = await browser.send("SystemInfo.getProcessInfo");
	await browser.detach();
	const pages = processInfo.filter(({ type }) => type === "renderer").map(({ id }) => id);
	const sizes = pages.map(
		(id) => Number(execFileSync("ps", ["-o", "rss=", "-p", String(id)], { encoding: "utf8" })) / 1024,
	);
	return Math.max(...sizes);
}

/** Waits until those who are to be at work are. */
async function busy({ t, seed }: Loaded): Promise<void> {
	for (let tries = 0; tries < 300; tries++) {
		const runs = await Promise.all(seed.working.map((id) => t.host.root((root) => runNow(id, root), context)));
		if (runs.filter(({ state }) => state === "working").length >= seed.working.length * 0.8) {
			return;
		}
		await nap(100);
	}
}

/** How much of `ms` the page is busy while nobody touches it. */
async function restOf(watching: Watching, ms: number): Promise<number> {
	await watching.rest();
	await nap(300);
	const before = await spentBy(watching);
	await nap(ms);
	const after = await spentBy(watching);
	return (after.all - before.all) / ms;
}

async function acts(
	watching: Watching,
	agents: number,
): Promise<Required<Pick<Numbers, "acts" | "times" | "rest" | "holds">>> {
	const { hasTools, device } = watching;
	const all: Act[] = [];
	const times: Record<string, number> = {};
	const rest: Record<string, number> = {};
	const holds: Record<string, Holds> = {};
	const act = async (name: string, run: () => Promise<void>) => {
		const done = await acted(watching, name, run);
		all.push(done);
		console.log(
			`  ${name}: ${Math.round(done.half)} / ${Math.round(done.most)} / ${Math.round(done.longest)} ms, ${Math.round(done.perSecond)} a second, longest without ${Math.round(done.stood)} ms`,
		);
	};
	const pan = (by: number) => () =>
		move(watching, 120, (n) => ({ right: swing(n, by, 30), down: swing(n, by / 3, 30) }));
	const zoom = (by: number) => () => move(watching, 120, (n) => ({ zoom: swing(n, by, 30) > 0 ? by : 1 / by }));

	// From afar, all of the sector or as much of it as goes.
	await press(watching, "Shift+!");
	await nap(1500);
	await act("pan, from afar", pan(16));
	await act("zoom, from afar", zoom(1.012));
	await press(watching, "Shift+!");
	await nap(800);
	const [one] = await inSight(watching);
	if (one !== undefined) {
		times["select, from afar"] = await pressed(
			watching,
			one,
			`document.querySelector('[data-kurowire-name="${one.name}"][data-selected]') !== null`,
		);
		await press(watching, "Escape");
	}
	if (hasTools) {
		rest["from afar"] = await restOf(watching, 5000);
	}
	await act("zoom, afar to near", () => move(watching, 110, () => ({ zoom: 1.021 })));
	await act("zoom, near to afar", () => move(watching, 110, () => ({ zoom: 1 / 1.021 })));

	// Near, where conversations are read.
	const middle = Math.floor(agents / 2) - 5;
	await goTo(watching, middle);
	await nap(500);
	await press(watching, "0");
	await nap(3000);
	await act("pan, near and slow", pan(4));
	await act("pan, near and fast", pan(40));
	await act("zoom, near", zoom(1.008));
	// As far as conversations are still drawn, and so many of them.
	await press(watching, "0");
	await press(watching, "-");
	await press(watching, "-");
	await press(watching, "-");
	await nap(6000);
	await act("pan, at half size", pan(12));
	if (hasTools) {
		rest["at half size"] = await restOf(watching, 5000);
		holds["at half size"] = await memoryOf(watching);
	}
	await press(watching, "0");
	await nap(2000);
	const near = (await inSight(watching)).slice(0, 2);
	const [first, second] = near;
	if (first !== undefined) {
		times["select, near"] = await pressed(
			watching,
			second ?? first,
			`document.querySelector('[data-kurowire-name="${(second ?? first).name}"][data-selected]') !== null`,
		);
		await nap(400);
		times["open large"] = await pressed(
			watching,
			first,
			"document.querySelector('[data-kurowire-large] [data-transcript-scroller] [data-row-key]') !== null",
			2,
		);
		await nap(1500);
		await press(watching, "Escape");
		await nap(800);
	}
	if (hasTools) {
		// The one at work nearest to the middle of all.
		await goTo(watching, Math.floor(middle / 10) * 10 + 3);
		await nap(3500);
		rest["one at work in view"] = await restOf(watching, 5000);
		holds.near = await memoryOf(watching);
	}
	if (!device.phone && first !== undefined) {
		await watching.start();
		await goTo(watching, middle);
		await nap(1500);
		const [at] = await inSight(watching);
		if (at !== undefined) {
			const { mouse } = watching.page;
			await act("drag a card", async () => {
				await mouse.move(at.x, at.y);
				await mouse.down();
				for (let n = 0; n < 60; n++) {
					await mouse.move(at.x + swing(n, 1, 30) * (n % 30) * 6, at.y + (n % 30) * 3);
				}
				await mouse.move(at.x, at.y);
				await mouse.up();
			});
		}
	}
	return { acts: all, times, rest, holds };
}

/** Goes to 50 places far from each other; how long each took until it could be read, and what was held after it. */
async function places(
	watching: Watching,
	{ seed }: Loaded,
	agents: number,
): Promise<{ readonly took: readonly number[] }> {
	const { device, page } = watching;
	await watching.start(true);
	if (device.phone) {
		await goIn(watching);
	}
	const go = device.phone ? goOn : goTo;
	const took: number[] = [];
	for (let n = 0; n < 50; n++) {
		// One with a card of its own: neither an operator nor in a cell.
		const crew = (n * 7) % Math.max(1, Math.floor(agents / 12));
		// To the page right beside, a phone glides: that is no place far off.
		const at = crew * 12 + 1 + ((device.phone ? n * 3 : n) % 7);
		const from = performance.now();
		await go(watching, at);
		// Its card at a desk; on a phone its page, and not one that waits beside another.
		await page
			.locator(
				`[data-kurowire-card="${seed.agents[at]}"]:not([inert]) [data-shows="shown"] :is([data-row-key], [data-kurowire-rows] > *)`,
			)
			.first()
			.waitFor({ timeout: 60_000 });
		took.push(performance.now() - from);
		await nap(250);
	}
	return { took };
}

/** What one agent sets off that is told something and answers, while all else rests. */
async function oneChange({ t, seed }: Loaded, wire: Wire, watching: Watching) {
	await nap(4000);
	const idle = sure(seed.agents[7]);
	const { tell } = talksOn(t, seed.owner);
	const { answeredAt } = await t.host.root((root) => runNow(idle, root), context);
	const [before, cpu, queries] = [await spentBy(watching), process.cpuUsage(), t.count("chord.query.runs")];
	wire.begin();
	await tell(idle, job(7, 50));
	for (let tries = 0; tries < 400; tries++) {
		const run = await t.host.root((root) => runNow(idle, root), context);
		if (run.state !== "working" && run.answeredAt > answeredAt) {
			break;
		}
		await nap(100);
	}
	await nap(1500);
	const spent = process.cpuUsage(cpu);
	return {
		went: wire.went(),
		page: (await spentBy(watching)).all - before.all,
		server: (spent.user + spent.system) / 1000,
		queries: t.count("chord.query.runs") - queries,
	};
}

/** What goes over the wire: as the grid opens, while it is looked at, and as one changes. */
async function wired(folder: string, agents: number, device: Device) {
	const here = await loaded(folder, { recorded: true, of });
	const wire: Record<string, Went> = {};
	const held: Record<string, Readonly<Record<string, number>>> = {};
	const watching = await Watching.open(device, here);
	const line = await Wire.on(watching);
	line.begin();
	await opened(watching, here);
	wire["opening, from afar"] = line.went();
	held["from afar"] = line.held();
	const change = await oneChange(here, line, watching);
	wire["one agent told something, and its answer"] = change.went;
	const stop = atWork(here);
	await busy(here);
	await nap(3000);
	line.begin();
	await nap(10_000);
	wire["10 s from afar, a tenth at work"] = line.went();
	line.begin();
	await goTo(watching, Math.floor(agents / 2) - 5);
	await nap(500);
	await press(watching, "0");
	await nap(6000);
	wire["going near"] = line.went();
	held.near = line.held();
	line.begin();
	await nap(10_000);
	wire["10 s near, a tenth at work"] = line.went();
	stop();
	await watching.close();
	await here.close();
	return {
		wire,
		held,
		change: {
			"the page works, ms": change.page,
			"Pi works, ms": change.server,
			"its queries run": change.queries,
		},
	};
}

/** How the grid with `agents` opens, moves and answers on `device`: this has to have the machine for itself. */
async function timed(folder: string, agents: number, device: Device) {
	const here = await loaded(folder, { of });
	const stop = atWork(here);
	await busy(here);
	const watching = await Watching.open(device, here);
	const say = (what: string) =>
		console.log(`${new Date().toTimeString().slice(0, 8)} ${agents} agents, ${device.name}: ${what}`);
	const far = await opened(watching, here);
	say(`opened, usable after ${Math.round(far.usable)} ms`);
	const holds: Record<string, Holds> = watching.hasTools ? { opened: await memoryOf(watching) } : {};
	const done = await acts(watching, agents);
	say(`${done.acts.length} acts`);
	await nap(500);
	const near = await opened(watching, here, true);
	say(`opened anew where one read, usable after ${Math.round(near.usable)} ms`);
	if (watching.hasTools) {
		holds["before 50 places"] = await memoryOf(watching);
	}
	const { took } = words.includes("short") ? { took: [] } : await places(watching, here, agents);
	const sorted = took.toSorted((a, b) => a - b);
	say(`been to ${took.length} places`);
	if (watching.hasTools) {
		await nap(1500);
		holds["after 50 places"] = await memoryOf(watching);
	}
	await watching.page.screenshot({ path: join(proof, `${agents}-${device.name.replaceAll(/[ ,]+/gu, "-")}.png`) });
	stop();
	await watching.close();
	const errors = [...watching.errors, ...here.t.errors.map((each) => JSON.stringify(each)).slice(0, 5)];
	await here.close();
	const times = {
		...done.times,
		"a place far off, until it can be read": sorted[25] ?? Number.NaN,
		"the slowest of 50 such": sorted.at(-1) ?? Number.NaN,
	};
	return { far, near, acts: done.acts, times, rest: done.rest, holds: { ...holds, ...done.holds }, errors };
}

async function measure(agents: number, device: Device): Promise<Numbers> {
	const folder = await seeded(KEPT, agents, version(join(REPO, PI)));
	const load = sure(loadavg()[0]);
	const times = isAsked("times") ? await timed(folder, agents, device) : undefined;
	const wire = isAsked("wire") && device.engine === "chromium" ? await wired(folder, agents, device) : undefined;
	return { agents, device: device.name, of: of ?? "as it is here", load, ...times, ...wire };
}

/** Where the time goes on `device`, act by act. */
async function spending(folder: string, agents: number, device: Device): Promise<void> {
	const here = await loaded(folder, { of });
	const stop = atWork(here);
	await busy(here);
	const watching = await Watching.open(device, here);
	const file = join(proof, `spending-${agents}-${device.name}.json`);
	const all: Record<string, Spending> = {};
	const look = async (name: string, act: () => Promise<void>) => {
		await nap(500);
		all[name] = await profiled(watching, act);
		writeFileSync(file, JSON.stringify(all, null, "\t"));
		console.log(`${agents} agents, ${device.name}: looked at ${name}`);
	};
	const { origin } = new URL(here.address);
	// From a page of the same place: another one's process would begin with it.
	await watching.page.goto(`${origin}/_pi-roam/signed-in`);
	await look("opening, all in view", async () => {
		await watching.page.goto(here.address, { waitUntil: "commit" });
		await watching.stands(1000);
	});
	const pan = (by: number, times = 90) =>
		move(watching, times, (n) => ({ right: swing(n, by, 15), down: swing(n, by / 3, 15) }));
	await look("pan, from afar", () => pan(16));
	await look("untouched, from afar, 3 s", () => nap(3000));
	await look("zoom, afar to near and back", async () => {
		await move(watching, 100, () => ({ zoom: 1.023 }));
		await nap(1200);
		await move(watching, 100, () => ({ zoom: 1 / 1.023 }));
		await nap(1200);
	});
	const middle = Math.floor(agents / 2) - 5;
	await goTo(watching, middle);
	await nap(400);
	await press(watching, "0");
	await nap(4000);
	await look("pan, near", () => pan(12));
	await look("untouched, near, 3 s", () => nap(3000));
	await look("a place far off, and back", async () => {
		await goTo(watching, 1);
		await nap(2500);
		await goTo(watching, middle);
		await nap(2500);
	});
	stop();
	await watching.close();
	await here.close();
}

/** How well what is dragged sticks to the pointer, near and from afar. */
async function drags(folder: string, agents: number, device: Device): Promise<void> {
	const load = sure(loadavg()[0]);
	const here = await loaded(folder, { of });
	const stop = atWork(here);
	await busy(here);
	const watching = await Watching.open(device, here);
	await opened(watching, here);
	await goTo(watching, 2);
	await nap(500);
	for (const key of ["0", "-", "-"]) {
		await press(watching, key);
	}
	await nap(2500);
	const near = await dragsOf(watching, "at 64%");
	await watching.page.screenshot({
		path: join(proof, `drag-${agents}-${device.name.replaceAll(/[ ,]+/gu, "-")}.png`),
	});
	stop();
	await watching.close();
	await here.close();
	const rows = draggedRows(near);
	const what = `${agents} agents, ${device.name}, ${of ?? "as it is here"}, load ${load.toFixed(1)}`;
	console.log(what);
	console.table(rows);
	appendFileSync(
		join(proof, "drags.json"),
		`${JSON.stringify({ agents, device: device.name, of: of ?? "here", load, rows })}\n`,
	);
}

const DEVICES: Readonly<Record<string, Device>> = {
	desktop: DESKTOP,
	phone: PHONE,
	webkit: SAFARI,
	"webkit-phone": SAFARI_PHONE,
};
/** Whether `part` of it is to be measured: all of it, unless some are named. */
function isAsked(part: "times" | "wire"): boolean {
	return words.includes(part) || !["times", "wire"].some((each) => words.includes(each));
}
const counts = words
	.filter((word) => word !== of)
	.map(Number)
	.filter(Number.isFinite);
const devices = words.flatMap((word) => DEVICES[word] ?? []);
mkdirSync(proof, { recursive: true });
mkdirSync(KEPT, { recursive: true });
const all: Numbers[] = [];
for (const agents of counts.length === 0 ? [20, 100, 300] : counts) {
	for (const device of devices.length === 0 ? [DESKTOP, PHONE] : devices) {
		if (words.includes("drag")) {
			await drags(await seeded(KEPT, agents, version(join(REPO, PI))), agents, device);
			continue;
		}
		if (words.includes("spending")) {
			await spending(await seeded(KEPT, agents, version(join(REPO, PI))), agents, device);
			continue;
		}
		all.push(await measure(agents, device));
		writeFileSync(join(proof, "numbers.json"), JSON.stringify(all, null, "\t"));
		writeFileSync(join(proof, "numbers.md"), reportOf(all));
	}
}
process.exit(0);
