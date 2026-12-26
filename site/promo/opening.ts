// The start of "Opening day", a bar for each: the tests pass, it goes to production, it is live, and thanks.
// The same dots all along: each is a test, then a part of what goes out, then a seat of the hall.
import { clamp, dice, held, inOut, mix, out, part, soft, thousands } from "./easing.ts";
import { COLUMNS, DOT_OF, HALL, LINES, PAGE, SEATS, shop } from "./shop.ts";

interface Beats {
	readonly tests: number;
	/** When one of them fails, and when it passes, too. */
	readonly fails: number;
	readonly last: number;
	readonly deploy: number;
	readonly stages: readonly number[];
	readonly live: number;
	readonly thanks: number;
}
const CELL = 1920 / COLUMNS;
const GREEN = "#37f5a0";
const RED = "#ff3a1d";
const STAGES = ["Build", "Tests", "Staging", "Production"] as const;
/** The way it goes out: along the foot of the picture. */
const ROAD = { from: 116, to: 1790, y: 866 } as const;
const stageAt = (n: number) => mix(ROAD.from, ROAD.to, n / (STAGES.length - 1));
/** The shop's page on the red. */
const PAGE_AT = { x: 948, y: 146, em: 9 } as const;
/** The one test that fails first: where the words leave room for it. */
const STUBBORN = 7 * COLUMNS + 53;

export function opening(into: HTMLElement, beats: Beats): (t: number) => void {
	into.innerHTML = `<div class="road"><div></div>${STAGES.map(
		(name, n) =>
			`<span style="left:${stageAt(n)}px"><i></i><b${n === STAGES.length - 1 ? ' class="far"' : ""}>${name}</b></span>`,
	).join("")}</div><div class="page"></div><canvas></canvas>
<b class="count"></b><p class="passed-words">tests passed.</p>
<h2 class="deployed">Deployed to<br>production.</h2>
<h2 class="launched">We’re<br>live.</h2><p class="thanks">${["Thank", "you,", "everyone!"].map((word) => `<span><i>${word}</i></span>`).join(" ")}</p>`;
	const $ = <T extends HTMLElement>(selector: string) => into.querySelector<T>(selector)!;
	const [road, done] = [$(".road"), $(".road > div")];
	const marks = [...into.querySelectorAll<HTMLElement>(".road span")];
	const [count, passed, deployed, live, thanks] = [
		$(".count"),
		$(".passed-words"),
		$(".deployed"),
		$(".launched"),
		$(".thanks"),
	];
	const words = [...thanks.querySelectorAll<HTMLElement>("i")];
	const page = shop(PAGE_AT.em, 2 * window.devicePixelRatio);
	const frame = $(".page");
	frame.append(page.el);
	frame.style.cssText = `left:${PAGE_AT.x}px;top:${PAGE_AT.y}px;width:${PAGE.w * PAGE_AT.em}px;height:${PAGE.h * PAGE_AT.em}px`;
	const canvas = $<HTMLCanvasElement>(":scope > canvas");
	const sharp = window.devicePixelRatio;
	canvas.width = 1920 * sharp;
	canvas.height = 1080 * sharp;
	const pen = canvas.getContext("2d")!;

	const dots = Array.from({ length: SEATS }, (_, n) => {
		const [column, line] = [n % COLUMNS, Math.floor(n / COLUMNS)];
		const wave = (column / COLUMNS) * 0.74 + (line / LINES) * 0.26;
		return {
			x: (column + 0.5) * CELL,
			y: (line + 0.5) * CELL,
			passes: n === STUBBORN ? beats.fails : beats.tests - 0.07 + 1.27 * (wave * 0.86 + 0.14 * dice(n)),
			// Where it rides in the swarm that goes out.
			back: dice(n + 5000) ** 1.7,
			off: (dice(n + 9000) + dice(n + 12_000) + dice(n + 15_000)) / 1.5 - 1,
			settled: 0.42 + 0.4 * dice(n + 20_000),
		};
	});
	const order = dots.map(({ passes }) => passes).sort((a, b) => a - b);
	const seatOf = new Array<number>(SEATS);
	for (const [seat, dot] of DOT_OF.entries()) {
		seatOf[dot] = seat;
	}
	/** How far it has gone out: a stretch for each stage, a breath at each. */
	const head = (t: number) => {
		const [, tests, staging, production] = beats.stages as [number, number, number, number];
		const k =
			t < tests
				? inOut(part(t, beats.deploy, tests)) / 3
				: t < staging
					? (1 + inOut(part(t, tests, staging))) / 3
					: (2 + inOut(part(t, staging, production))) / 3;
		return mix(ROAD.from, ROAD.to, k);
	};
	/** How fast it goes just then, 0 to 1: it is long on its way, and gathers at every stage. */
	const rush = (t: number) => clamp((head(t + 0.02) - head(t - 0.02)) / 0.04 / 4200);
	/** Beneath the words they are faint. */
	const shade = (x: number, y: number) => {
		const inside = Math.min(part(x, 20, 130), 1 - part(x, 1500, 1760), part(y, 170, 290), 1 - part(y, 800, 900));
		return 1 - 0.86 * soft(clamp(inside));
	};
	const spots = HALL.map((_, n) => {
		const { x, y } = page.spot(n);
		return { x: PAGE_AT.x + x * PAGE.w * PAGE_AT.em, y: PAGE_AT.y + y * PAGE.h * PAGE_AT.em };
	});
	/** When seat `n` is there: those far from production last. */
	const lands = spots.map(({ x, y }, n) => {
		const far = Math.hypot(ROAD.to - x, ROAD.y - y) / 1100;
		return beats.live + 0.2 + 0.26 * far + 0.1 * dice(n + 30_000);
	});

	return (t) => {
		const [testing, going, open] = [t < beats.deploy, t >= beats.deploy && t < beats.live, t >= beats.live];
		into.style.background = open ? RED : "#04070b";
		road.style.display = deployed.style.display = going ? "block" : "none";
		count.style.display = passed.style.display = testing ? "block" : "none";
		frame.style.display = live.style.display = open ? "block" : "none";
		thanks.style.display = t >= beats.thanks ? "block" : "none";
		pen.setTransform(sharp, 0, 0, sharp, 0, 0);
		pen.clearRect(0, 0, 1920, 1080);

		if (testing) {
			const now = held(t);
			let [low, high] = [0, order.length];
			while (low < high) {
				const mid = (low + high) >> 1;
				if (order[mid]! <= now) {
					low = mid + 1;
				} else {
					high = mid;
				}
			}
			const all = t >= beats.last;
			count.textContent = thousands(all ? SEATS : Math.min(low, SEATS - 1));
			const shake = Math.exp(-(t - beats.tests) * 7) * Math.sin((t - beats.tests) * 58);
			const bump = all ? 0.045 * (1 - out(part(t, beats.last, beats.last + 0.25))) : 0;
			count.style.transform = `translateY(${shake * 14}px) scale(${1 + bump})`;
			passed.style.opacity = t >= beats.tests + 0.12 ? "1" : "0";
		}
		if (going) {
			const [k, at] = [out(part(t, beats.deploy, beats.deploy + 0.3)), head(t)];
			deployed.style.transform = `scale(${1.07 - 0.07 * k + 0.012 * part(t, beats.deploy, beats.live)})`;
			done.style.transform = `scaleX(${(at - ROAD.from) / (ROAD.to - ROAD.from)})`;
			for (const [n, mark] of marks.entries()) {
				const on = t >= beats.stages[n]!;
				mark.classList.toggle("on", on);
				const pop = on ? 1 + 0.7 * (1 - out(part(t, beats.stages[n]!, beats.stages[n]! + 0.3))) : 1;
				mark.querySelector<HTMLElement>("i")!.style.transform = `translate(-50%, -50%) scale(${pop})`;
			}
		}
		if (open) {
			const since = t - beats.live;
			const shake = Math.exp(-since * 7) * Math.sin(since * 58);
			// Never quite still: it comes nearer as long as one looks.
			const near = 0.02 * part(since, 0, 4);
			live.style.transform = `translateY(${shake * 15}px) scale(${1 + 0.07 * (1 - out(part(since, 0, 0.3))) + near * 0.5})`;
			const comes = out(part(since, 0, 0.55));
			frame.style.transform = `translate(${70 * (1 - comes)}px, ${shake * 7}px) rotate(${1.6 * (1 - comes)}deg) scale(${1.05 - 0.05 * comes + near})`;
			page.draw(0.97 * part(since, 0.7, 4) ** 1.1, (n) => part(t, lands[n]! - 0.02, lands[n]! + 0.04));
			for (const [n, word] of words.entries()) {
				const k = out(part(t, beats.thanks + n * 0.055, beats.thanks + n * 0.055 + 0.42));
				word.style.transform = `translateY(${(1 - k) * 118}%)`;
			}
		}

		pen.globalCompositeOperation = open ? "source-over" : "lighter";
		const fast = going ? rush(t) : 0;
		for (const [n, dot] of dots.entries()) {
			let [x, y, size, colour, alpha] = [dot.x, dot.y, 4.4, GREEN, 0];
			if (testing) {
				const wrong = n === STUBBORN && t >= dot.passes && t < beats.last;
				const since = t - (n === STUBBORN && t >= beats.last ? beats.last : dot.passes);
				const k = part(since, 0, 0.32);
				colour = wrong ? RED : t < dot.passes ? "#33506c" : GREEN;
				alpha = (t < dot.passes ? 0.7 : wrong ? 1 : mix(1, dot.settled, k)) * (n === STUBBORN ? 1 : shade(x, y));
				size =
					t < dot.passes ? 3.6 : wrong ? 9 + 3 * Math.abs(Math.sin((t - dot.passes) * 14)) : mix(8.5, 4.6, out(k));
				if (n === STUBBORN && t >= dot.passes) {
					// It is looked at: a ring, and one more as it passes.
					const from = t >= beats.last ? beats.last : dot.passes;
					const wide = part(t, from, from + 0.5);
					pen.globalAlpha = 1 - wide;
					pen.strokeStyle = colour;
					pen.lineWidth = 5 * (1 - wide) + 1;
					pen.beginPath();
					pen.arc(x, y, 14 + 120 * out(wide), 0, Math.PI * 2);
					pen.stroke();
				}
			} else if (going) {
				const at = head(t);
				const falls = inOut(part(t, beats.deploy - 0.02 + 0.1 * dot.back, beats.deploy + 0.3 + 0.12 * dot.back));
				// It falls onto the road, and what comes by takes it along.
				const own = clamp(dot.x, ROAD.from, ROAD.to);
				x = mix(dot.x, at > own ? at - dot.back * mix(120, 330, fast) : own, falls);
				y = mix(dot.y, ROAD.y + dot.off * mix(44, 24, fast) * (1 - 0.5 * dot.back), falls);
				size = mix(4.4, 3.4, falls);
				alpha = mix(dot.settled * shade(dot.x, dot.y), at > own ? 0.75 : 0.3, falls);
			} else {
				const seat = seatOf[n]!;
				const [to, lands_] = [spots[seat]!, lands[seat]!];
				if (t >= lands_ + 0.05) {
					continue;
				}
				const starts = beats.live + 0.12 * dot.back;
				const k = soft(part(t, starts, lands_));
				const from = { x: ROAD.to - dot.back * 120, y: ROAD.y + dot.off * 44 };
				// Out in a curve, as a flock turns.
				const over = Math.sin(k * Math.PI);
				x = mix(from.x, to.x, k) + over * (60 + 170 * dot.off);
				y = mix(from.y, to.y, k) - over * (120 + 90 * dot.back);
				colour = "#fff4ef";
				size = mix(4.6, 3.3, k);
				alpha = 1;
			}
			if (alpha <= 0.01) {
				continue;
			}
			pen.globalAlpha = alpha;
			pen.fillStyle = colour;
			pen.beginPath();
			pen.arc(x, y, size, 0, Math.PI * 2);
			pen.fill();
		}
		pen.globalAlpha = 1;
		if (going) {
			// The light it goes out with.
			const at = head(t);
			const arrived = part(t, beats.stages.at(-1)!, beats.live);
			const wide = 420 + 260 * soft(arrived);
			const light = pen.createRadialGradient(at - 40, ROAD.y, 0, at - 40, ROAD.y, wide);
			light.addColorStop(0, `rgb(55 245 160 / ${55 + 30 * arrived}%)`);
			light.addColorStop(0.5, "rgb(55 245 160 / 15%)");
			light.addColorStop(1, "rgb(55 245 160 / 0%)");
			pen.fillStyle = light;
			pen.fillRect(at - 40 - wide, ROAD.y - wide, wide * 2, wide * 2);
			// A ring at every stage, as it gets there.
			for (const [n, when] of beats.stages.entries()) {
				const k = part(t, when, when + 0.5);
				if (t < when || k >= 1) {
					continue;
				}
				pen.globalAlpha = (1 - k) ** 1.5;
				pen.strokeStyle = GREEN;
				pen.lineWidth = 7 * (1 - k) + 1;
				pen.beginPath();
				pen.arc(stageAt(n), ROAD.y, 21 + 110 * out(k), 0, Math.PI * 2);
				pen.stroke();
			}
			pen.globalAlpha = 1;
		}
	};
}
