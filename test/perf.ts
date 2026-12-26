// How smooth a large grid is, by hand: a crew with long conversations, zoomed, panned and selected as a person does.
// Prints what the page spent; compare two versions on one machine.
//
//   PI_ROAM_BROWSER_TESTS=1 CHROMIUM_BIN=<chromium> node --import @earendil-works/pi-roam/v1/testing/register test/perf.ts [agents] [collapsed]
import { setTimeout as nap } from "node:timers/promises";
import type { SessionId } from "@earendil-works/pi-roam/v1";
import { sure } from "../sure.ts";
import { desk } from "./desk.ts";
import { card, STAGE } from "./elements.ts";

const [count = "30", collapsed] = process.argv.slice(2);
const many = Number(count);
const { h, w, close } = await desk();

const LONG = Array.from(
	{ length: 14 },
	(_, n) =>
		`## Step ${n + 1}\n\nRead \`src/part-${n}.ts\` and **changed** how it counts. See the list:\n\n- one thing\n- another\n\n\`\`\`ts\nexport const part${n} = (value: number) => value * ${n};\n\`\`\`\n`,
).join("\n");
const across = Math.ceil(Math.sqrt(many * 1.4));
const ids: SessionId[] = [];
for (let n = 0; n < many; n++) {
	ids.push(await w.add(`Agent ${n + 1}`, [LONG, LONG], { x: (n % across) * 520, y: Math.floor(n / across) * 620 }));
}
await Promise.all(ids.map((id) => w.tell(id, "Go")));
await nap(9000);
if (collapsed !== undefined) {
	await h.gridKey("c", { shift: true });
	await h.thereAre(many, "[data-collapsed]");
}

/** What the browser has spent so far, by name; times in seconds. */
const metrics = async () => {
	const { metrics: all } = (await h.page.browser.call("Performance.getMetrics", {})) as {
		metrics: { name: string; value: number }[];
	};
	return Object.fromEntries(all.map(({ name, value }) => [name, value]));
};
await h.page.browser.call("Performance.enable", {});
await h.js(`(() => {
	window.frames = [];
	let last = performance.now();
	const tick = (now) => { window.frames.push(now - last); last = now; requestAnimationFrame(tick); };
	requestAnimationFrame(tick);
})()`);
/** Prints what the page spent on `act`, and how long its frames took. */
const measured = async (name: string, act: () => Promise<void>) => {
	await nap(900);
	const before = await metrics();
	await h.js("window.frames.length = 0");
	await act();
	await nap(2000);
	const after = await metrics();
	const frames = (await h.js<number[]>("window.frames")).toSorted((a, b) => a - b);
	const spent = (key: string) => {
		const ms = Math.round((sure(after[key]) - sure(before[key])) * 1000);
		return `${String(ms).padStart(5)} ms`;
	};
	const at = (part: number) => Math.round(frames[Math.min(frames.length - 1, Math.floor(frames.length * part))] ?? 0);
	console.log(
		[
			`${name.padEnd(26)} script ${spent("ScriptDuration")}`,
			`style ${spent("RecalcStyleDuration")}`,
			`layout ${spent("LayoutDuration")}`,
			`frames p50 ${at(0.5)} p95 ${at(0.95)} worst ${at(1)} ms`,
		].join("   "),
	);
};

const TURNS = 40;
/** Turns the wheel in the middle of the grid, each time as `turn` says; with Ctrl held it zooms. */
const wheel = async (turn: (n: number) => { right?: number; down?: number }, ctrl: boolean) => {
	for (let n = 0; n < TURNS; n++) {
		await h.wheel({ x: 980, y: 500 }, turn(n), { ctrl });
	}
};
/** Ten turns one way, ten back. */
const sway = (n: number, by: number) => (n % 20 < 10 ? by : -by);

await h.gridKey("!", { shift: true });
await nap(1500);
await measured("zoom, far all along", () => wheel((n) => ({ down: sway(n, 3) }), true));
await h.gridKey("0");
await nap(1500);
await measured("zoom, near all along", () => wheel((n) => ({ down: sway(n, 3) }), true));
await h.gridKey("!", { shift: true });
await nap(1500);
await measured("zoom in, far to near", () => wheel(() => ({ down: -6 }), true));
await measured("zoom out, near to far", () => wheel(() => ({ down: 6 }), true));
await h.gridKey("!", { shift: true });
await measured("pan", () => wheel((n) => ({ right: sway(n, 30) }), false));
await measured("marquee over all", async () => {
	const { left, top, right, bottom } = await h.box(STAGE);
	const [from, to] = [
		{ x: left + 6, y: top + 90 },
		{ x: right - 6, y: bottom - 6 },
	];
	await h.drag(from, [{ x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }, to]);
});
await measured("a card dragged", async () => {
	await h.gridKey("Escape");
	const at = await h.at(card("Agent 1"));
	await h.drag(at, [
		{ x: at.x + 60, y: at.y + 40 },
		{ x: at.x - 30, y: at.y + 70 },
		{ x: at.x, y: at.y },
	]);
});
const { Nodes, JSHeapUsedSize } = await metrics();
console.log(`nodes ${Nodes}   heap ${Math.round(sure(JSHeapUsedSize) / 1e6)} MB`);
await h.gridKey("!", { shift: true });
await nap(500);
await h.shot(`perf-${collapsed ?? "open"}`);
await close();
process.exit(0);
