// How smooth a large grid is, by hand: a crew with long conversations, zoomed, panned and selected as a person does.
// Prints what the page spent; compare two versions on one machine.
//
//   PI_ROAM_BROWSER_TESTS=1 CHROMIUM_BIN=<chromium> node --import @earendil-works/pi-roam/v1/testing/register test/perf.ts [agents] [collapsed]
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { SessionControl } from "@earendil-works/pi-roam/v1/sessions";
import { desk } from "./hands.ts";

const [count = "30", collapsed] = process.argv.slice(2);
const N = Number(count);
const d = await desk();
const { h, w } = d;
const LONG = Array.from(
	{ length: 14 },
	(_, n) =>
		`## Step ${n + 1}\n\nRead \`src/part-${n}.ts\` and **changed** how it counts. See the list:\n\n- one thing\n- another\n\n\`\`\`ts\nexport const part${n} = (value: number) => value * ${n};\n\`\`\`\n`,
).join("\n");
const across = Math.ceil(Math.sqrt(N * 1.4));
const ids: Awaited<ReturnType<typeof w.add>>[] = [];
for (let n = 0; n < N; n++) {
	ids.push(await w.add(`Agent ${n + 1}`, [LONG, LONG], { x: (n % across) * 520, y: Math.floor(n / across) * 620 }));
}
await Promise.all(
	ids.map((session) =>
		w.asServer(async (root) =>
			(await root.get(SessionControl, { session })).send(
				{ text: "Go", author: { kind: "person", person: w.owner.person, name: "Ghost" }, requestId: "go" },
				root,
			),
		),
	),
);
await h.nap(9000);
if (collapsed !== undefined) {
	await h.gridKey("c", { shift: true });
	await h.see(`document.querySelectorAll("[data-collapsed]").length === ${N}`);
}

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
const middle = { x: 980, y: 500 };
const wheel = (more: object) =>
	h.page.browser.call("Input.dispatchMouseEvent", { type: "mouseWheel", ...middle, deltaX: 0, deltaY: 0, ...more });
const measured = async (name: string, act: () => Promise<void>) => {
	await h.nap(900);
	const before = await metrics();
	await h.js("window.frames.length = 0");
	await act();
	await h.nap(2000);
	const after = await metrics();
	const frames = (await h.js<number[]>("window.frames")).sort((a, b) => a - b);
	const spent = (key: string) => Math.round((after[key]! - before[key]!) * 1000);
	const at = (part: number) => Math.round(frames[Math.min(frames.length - 1, Math.floor(frames.length * part))] ?? 0);
	console.log(
		`${name.padEnd(26)} script ${String(spent("ScriptDuration")).padStart(5)} ms   style ${String(spent("RecalcStyleDuration")).padStart(5)} ms   layout ${String(spent("LayoutDuration")).padStart(5)} ms   frames p50 ${at(0.5)} p95 ${at(0.95)} worst ${at(1)} ms`,
	);
};

await h.gridKey("!", { shift: true });
await h.nap(1500);
await measured("zoom, far all along", async () => {
	for (let n = 0; n < 40; n++) {
		await wheel({ deltaY: n % 20 < 10 ? 3 : -3, modifiers: 2 });
	}
});
await h.gridKey("0");
await h.nap(1500);
await measured("zoom, near all along", async () => {
	for (let n = 0; n < 40; n++) {
		await wheel({ deltaY: n % 20 < 10 ? 3 : -3, modifiers: 2 });
	}
});
await h.gridKey("!", { shift: true });
await h.nap(1500);
await measured("zoom in, far to near", async () => {
	for (let n = 0; n < 40; n++) {
		await wheel({ deltaY: -6, modifiers: 2 });
	}
});
await measured("zoom out, near to far", async () => {
	for (let n = 0; n < 40; n++) {
		await wheel({ deltaY: 6, modifiers: 2 });
	}
});
await h.gridKey("!", { shift: true });
await measured("pan", async () => {
	for (let n = 0; n < 40; n++) {
		await wheel({ deltaX: n % 20 < 10 ? 30 : -30 });
	}
});
await measured("marquee over all", async () => {
	const box = await h.js<{ x: number; y: number; r: number; b: number }>(
		`(() => { const { left, top, right, bottom } = document.querySelector("[data-kurowire-stage]").getBoundingClientRect(); return { x: left + 6, y: top + 90, r: right - 6, b: bottom - 6 }; })()`,
	);
	await h.drag({ x: box.x, y: box.y }, [
		{ x: (box.x + box.r) / 2, y: (box.y + box.b) / 2 },
		{ x: box.r, y: box.b },
	]);
});
await measured("a card dragged", async () => {
	await h.gridKey("Escape");
	const at = await h.at(`js:document.querySelector('[data-kurowire-name="Agent 1"]')`);
	await h.drag(at, [
		{ x: at.x + 60, y: at.y + 40 },
		{ x: at.x - 30, y: at.y + 70 },
		{ x: at.x, y: at.y },
	]);
});
const { Nodes, JSHeapUsedSize } = await metrics();
console.log(`nodes ${Nodes}   heap ${Math.round(JSHeapUsedSize! / 1e6)} MB`);
await h.gridKey("!", { shift: true });
await h.nap(500);
await h.shot(`perf-${collapsed ?? "open"}`);
void context;
await d.close();
process.exit(0);
