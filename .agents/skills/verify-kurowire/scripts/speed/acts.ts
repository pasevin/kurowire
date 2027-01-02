// What a person does on a large grid, at the pace of a hand: never slower because the page is.
import { setTimeout as nap } from "node:timers/promises";
import { sure } from "../../../../../sure.ts";
import type { Loaded } from "../../../../../test/speed.ts";
import type { Picture, Watched, Watching } from "./page.ts";

/** How long one picture may take at 60 a second. */
export const PICTURE = 1000 / 60;

/** How long the page is waited for after the last turn: one that is minutes behind is told by that already. */
const PATIENCE = 6000;

/** Does `each` at every picture's beat, whether what came before is done or not, as a hand does. */
async function beat(times: number, each: (n: number) => Promise<unknown>): Promise<void> {
	const from = performance.now();
	const going: Promise<unknown>[] = [];
	for (let n = 0; n < times; n++) {
		going.push(each(n));
		await nap(Math.max(0, from + (n + 1) * PICTURE - performance.now()));
	}
	await Promise.race([Promise.all(going), nap(PATIENCE)]);
}

/** The middle of the grid's view, on the page. */
const middleOf = ({ page }: Watching) =>
	page.evaluate(() => {
		const box = document.querySelector("[data-kurowire-stage]")?.getBoundingClientRect();
		return box === undefined ? { x: 0, y: 0 } : { x: box.x + box.width / 2, y: box.y + box.height / 2 };
	});

/** Where two fingers are, `apart` from each other. */
const fingers = (x: number, y: number, apart: number) => [
	{ x: x - apart / 2, y, id: 0 },
	{ x: x + apart / 2, y, id: 1 },
];

/** How far the view goes at each beat, to the right and down, and by what factor it zooms. */
export interface Way {
	readonly right?: number;
	readonly down?: number;
	readonly zoom?: number;
}

/** Moves the view as `way` says at each of `times` beats: with a trackpad, or with two fingers on a phone. */
export async function move(watching: Watching, times: number, way: (n: number) => Way): Promise<void> {
	const { device, page, hasTools } = watching;
	const { x, y } = await middleOf(watching);
	if (device.phone && hasTools) {
		let [dx, dy, apart] = [0, 0, 120];
		const touch = (type: "touchStart" | "touchMove" | "touchEnd", points: ReturnType<typeof fingers>) =>
			watching.cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points });
		await touch("touchStart", fingers(x, y, apart));
		await beat(times, (n) => {
			const { right = 0, down = 0, zoom = 1 } = way(n);
			[dx, dy, apart] = [dx - right, dy - down, apart * zoom];
			return touch("touchMove", fingers(x + dx, y + dy, apart));
		});
		await touch("touchEnd", []);
		return;
	}
	if (device.phone) {
		await byScript(watching, times, way);
		return;
	}
	await page.mouse.move(x, y);
	const turn = (deltaX: number, deltaY: number, isZoom: boolean) => {
		if (hasTools) {
			const type = "mouseWheel";
			return watching.cdp.send("Input.dispatchMouseEvent", {
				type,
				x,
				y,
				deltaX,
				deltaY,
				modifiers: isZoom ? 2 : 0,
			});
		}
		return page.mouse.wheel(deltaX, deltaY);
	};
	const isZooming = way(0).zoom !== undefined;
	if (isZooming && !hasTools) {
		await page.keyboard.down("Control");
	}
	await beat(times, (n) => {
		const { right = 0, down = 0, zoom } = way(n);
		// The grid takes a turn of the wheel for `exp(-turn / 100)`.
		return zoom === undefined ? turn(right, down, false) : turn(0, -Math.log(zoom) * 100, true);
	});
	if (isZooming && !hasTools) {
		await page.keyboard.up("Control");
	}
}

/** The same by events a script makes at each picture: WebKit takes no fingers from outside. */
const byScript = ({ page }: Watching, times: number, way: (n: number) => Way): Promise<void> =>
	page.evaluate(
		async ({ all, most }) => {
			const stage = document.querySelector("[data-kurowire-stage]");
			if (stage === null) {
				return;
			}
			const box = stage.getBoundingClientRect();
			const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
			let [dx, dy, apart] = [0, 0, 120];
			const say = (type: string) => {
				for (const [id, side] of [-1, 1].entries()) {
					stage.dispatchEvent(
						new PointerEvent(type, {
							bubbles: true,
							cancelable: true,
							pointerType: "touch",
							pointerId: 50 + id,
							isPrimary: id === 0,
							clientX: x + dx + (side * apart) / 2,
							clientY: y + dy,
						}),
					);
				}
			};
			say("pointerdown");
			const from = performance.now();
			for (const { right = 0, down = 0, zoom = 1 } of all) {
				await new Promise(requestAnimationFrame);
				if (performance.now() - from > most) {
					break;
				}
				[dx, dy, apart] = [dx - right, dy - down, apart * zoom];
				say("pointermove");
			}
			say("pointerup");
			// The grid hears no end of fingers a script made up: the next first one ends it.
		},
		{ all: Array.from({ length: times }, (_, n) => way(n)), most: PATIENCE },
	);

/** What pictures came to. */
export interface Smooth {
	readonly pictures: number;
	/** How long the page worked on one, in milliseconds: half of them less, 95 of 100 less, and the longest. */
	readonly half: number;
	readonly most: number;
	readonly longest: number;
	/** What share of them took less than there is time for at 60 a second. */
	readonly inTime: number;
	/** How many a second came. */
	readonly perSecond: number;
	/** The longest time without a new one. */
	readonly stood: number;
}

const at = (sorted: readonly number[], part: number): number =>
	sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * part))] ?? 0;

export function smoothOf(pictures: readonly Picture[]): Smooth {
	const all = pictures.slice(1);
	const works = all.map(({ work }) => work).toSorted((a, b) => a - b);
	const gaps = all.map(({ gap }) => gap);
	const lasted = gaps.reduce((sum, gap) => sum + gap, 0);
	return {
		pictures: all.length,
		half: at(works, 0.5),
		most: at(works, 0.95),
		longest: Math.max(...works),
		inTime: works.filter((work) => work <= PICTURE).length / works.length,
		perSecond: (all.length / lasted) * 1000,
		stood: Math.max(...gaps),
	};
}

/** What the browser spent, by its own count, in milliseconds; and what the page holds. */
export type Spent = Readonly<Record<"script" | "style" | "layout" | "all" | "nodes" | "listeners" | "heap", number>>;
export async function spentBy({ cdp }: Watching): Promise<Spent> {
	const { metrics } = await cdp.send("Performance.getMetrics");
	const of = (name: string) => sure(metrics.find((each) => each.name === name)).value;
	return {
		script: of("ScriptDuration") * 1000,
		style: of("RecalcStyleDuration") * 1000,
		layout: of("LayoutDuration") * 1000,
		all: of("TaskDuration") * 1000,
		nodes: of("Nodes"),
		listeners: of("JSEventListeners"),
		heap: of("JSHeapUsedSize") / 1e6,
	};
}

/** What an act came to: its pictures, and what the browser spent on it for each picture. */
export interface Act extends Smooth {
	readonly name: string;
	readonly script: number;
	readonly style: number;
	readonly layout: number;
}

/** Does `act` and tells how its pictures came. */
export async function acted(watching: Watching, name: string, act: () => Promise<void>): Promise<Act> {
	await nap(600);
	const before = watching.hasTools ? await spentBy(watching) : undefined;
	await watching.start();
	await act();
	const { pictures } = await watching.kept();
	const after = watching.hasTools ? await spentBy(watching) : undefined;
	const each = (key: "script" | "style" | "layout") =>
		before === undefined || after === undefined ? Number.NaN : (after[key] - before[key]) / pictures.length;
	return { name, ...smoothOf(pictures), script: each("script"), style: each("style"), layout: each("layout") };
}

/** Goes to agent number `n` as one who looks for it does at a desk. On a phone its card comes into sight, and no more. */
export async function goTo({ page }: Watching, n: number): Promise<void> {
	await page.locator("[data-kurowire-stage]").focus();
	await nap(60);
	await page.keyboard.press("/");
	const field = page.locator('[data-kurowire-dialog="find"] input');
	await field.waitFor();
	// A phone gives no field the keys by itself.
	await field.focus();
	await page.keyboard.insertText(`Agent ${n + 1}`);
	await page.keyboard.press("Enter");
	await field.waitFor({ state: "detached" });
}

/** Into the page of the first agent, wherever the map stands: on a phone there is nothing to read from outside. */
export async function goIn(watching: Watching): Promise<void> {
	await goTo(watching, 0);
	await watching.page.locator('[data-kurowire-stage] [data-kurowire-name="Agent 1"]').tap();
	await watching.page.locator(NAME_ABOVE).waitFor();
}

/** From there to the page of agent number `n`, as one who looks for it does on a phone: in the list behind the name above. */
export async function goOn({ page }: Watching, n: number): Promise<void> {
	await page.locator(NAME_ABOVE).tap();
	const field = page.locator('[data-kurowire-dialog="where"] [data-kurowire-field="where"]');
	await field.tap();
	await page.keyboard.insertText(`Agent ${n + 1}`);
	await page.locator(`[data-kurowire-dialog="where"] [data-kurowire-here="Agent ${n + 1}"]`).tap();
	await field.waitFor({ state: "detached" });
}
const NAME_ABOVE = "[data-kurowire-names]";

/** Presses a key of the grid's. */
export async function press({ page }: Watching, key: string): Promise<void> {
	await page.locator("[data-kurowire-stage]").focus();
	await nap(80);
	await page.keyboard.press(key);
}

/** The agents whose cards can be pressed by their heads now, the one nearest to the middle first. */
export const inSight = ({
	page,
}: Watching): Promise<readonly { readonly name: string; readonly x: number; readonly y: number }[]> =>
	page.evaluate(() => {
		const stage = document.querySelector("[data-kurowire-stage]")?.getBoundingClientRect();
		if (stage === undefined) {
			return [];
		}
		const middle = { x: stage.x + stage.width / 2, y: stage.y + stage.height / 2 };
		return [...document.querySelectorAll<HTMLElement>('[data-kurowire-card][data-kind="agent"]')]
			.flatMap((card) => {
				const isFar = card.dataset.far !== undefined;
				const box = (isFar ? card : card.querySelector("header strong"))?.getBoundingClientRect();
				if (box === undefined) {
					return [];
				}
				const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
				const top = document.elementFromPoint(x, y);
				return top !== null && card.contains(top) ? [{ name: card.dataset.kurowireName ?? "", x, y }] : [];
			})
			.toSorted((a, b) => Math.hypot(a.x - middle.x, a.y - middle.y) - Math.hypot(b.x - middle.x, b.y - middle.y));
	});

/** What didn't show by then doesn't any more, in milliseconds. */
const NEVER = 20_000;

/** Presses `agent`, `times`; how long it takes until the page shows that `is`. */
export async function pressed(
	watching: Watching,
	agent: { readonly x: number; readonly y: number },
	is: string,
	times = 1,
): Promise<number> {
	const { page, device } = watching;
	const answer = page.evaluate((holds) => (globalThis as Watched).speed.since(holds), is);
	await nap(50);
	if (device.phone) {
		for (let n = 0; n < times; n++) {
			await page.touchscreen.tap(agent.x, agent.y);
		}
	} else {
		await page.mouse.click(agent.x, agent.y, { clickCount: times });
	}
	return Promise.race([answer, nap(NEVER, Number.NaN)]);
}

/** How the grid opened, in milliseconds from when its address was asked for. */
export interface Opened {
	/** Pi's page itself is there. */
	readonly page: number;
	/** The first card of the grid, all of them, and every conversation that is in view. */
	readonly first: number;
	readonly cards: number;
	readonly shown: number;
	/** From then on nothing held the page up for more than 50 ms, for half a second. */
	readonly usable: number;
	/** How long it was held up until then, all that is over 50 ms at a time. */
	readonly blocked: number;
	readonly count: number;
	readonly conversations: number;
}

const HELD_UP = 50;
const CALM = 500;

/** Opens the grid at `address`, or anew where it is open already. */
export async function opened(watching: Watching, { address }: Pick<Loaded, "address">, again = false): Promise<Opened> {
	const { page } = watching;
	await (again ? page.reload({ waitUntil: "commit" }) : page.goto(address, { waitUntil: "commit" }));
	await watching.stands();
	await nap(1000);
	const { pictures, stood } = await watching.kept();
	const last = sure(stood.at(-1));
	const cards = sure(stood.find((each) => each.cards >= last.cards)).at;
	const shown = sure(stood.find((each) => each.cards >= last.cards && each.shown >= last.shown)).at;
	// A long one ends as the next picture begins.
	const held = pictures.filter(({ gap }) => gap > HELD_UP).map(({ at: end, gap }) => ({ from: end - gap, end, gap }));
	const usable = [cards, ...held.map(({ end }) => end)]
		.filter((time) => time >= cards)
		.toSorted((a, b) => a - b)
		.find((time) => held.every(({ from, end }) => end <= time || from >= time + CALM));
	const paint = await page.evaluate(() => performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0);
	const until = usable ?? sure(pictures.at(-1)).at;
	return {
		page: paint,
		first: sure(stood.find((each) => each.cards > 0)).at,
		cards,
		shown,
		usable: usable ?? Number.POSITIVE_INFINITY,
		blocked: held.filter(({ end }) => end <= until).reduce((sum, { gap }) => sum + gap - HELD_UP, 0),
		count: last.cards,
		conversations: last.shown,
	};
}
