// Brings Kuro (character.ts) to life on the page. The one at the top wakes up once the wire is plugged in. It looks where
// the pointer is, blinks, likes to be stroked, and falls asleep when nobody comes by.
import { sure } from "../../sure.ts";

/** How long nobody moves before it sleeps, how long it looks after a pointer that rests, and when it wakes on its own. */
const [TIRED, RESTS, WAKES] = [24_000, 3500, 1250];
/** To the side, and up or down: each -1 to 1. */
type Way = readonly [x: number, y: number];
/** Where it looks when it looks about, and while it thinks. */
const ABOUT: readonly Way[] = [
	[0, 0],
	[-1, 0.15],
	[0.95, 0.25],
	[-0.5, 0.8],
	[0.35, -0.75],
	[0, 0.4],
];
const THINKS: readonly Way[] = [
	[-0.75, -0.9],
	[0.15, -1],
	[0.85, -0.8],
	[0, -0.55],
];
const between = (from: number, to: number) => from + Math.random() * (to - from);
const one = (of: readonly Way[]): Way => sure(of[Math.floor(Math.random() * of.length)]);

export interface Kuro {
	readonly glad: (ms?: number) => void;
}

export function kuro(svg: SVGSVGElement, still: boolean): Kuro {
	const thinks = svg.dataset.kuro === "thinks";
	const look = (x: number, y: number) => {
		svg.style.setProperty("--x", x.toFixed(3));
		svg.style.setProperty("--y", y.toFixed(3));
	};
	const is = (mood: "awake" | "glad" | "") => {
		if (mood === "") {
			delete svg.dataset.mood;
		} else {
			svg.dataset.mood = mood;
		}
	};
	if (still) {
		is("awake");
		if (thinks) {
			look(...sure(THINKS[0]));
		}
		return { glad: () => undefined };
	}
	let [seen, stroked, moved] = [false, false, 0];
	let timers: ReturnType<typeof setTimeout>[] = [];
	const later = (run: () => void, ms: number) => timers.push(setTimeout(run, ms));

	const blinks = () => {
		svg.classList.add("blinks");
		later(() => svg.classList.remove("blinks"), 110);
		// Now and then twice.
		later(blinks, Math.random() < 0.2 ? 260 : between(2200, 6400));
	};
	const looks = () => {
		if (thinks) {
			look(...one(THINKS));
		} else if (performance.now() - moved > RESTS) {
			look(...one(ABOUT));
		}
		later(looks, thinks ? between(1400, 3200) : between(1800, 4200));
	};
	const sleeps = () => {
		const rest = TIRED - (performance.now() - moved);
		if (rest > 0) {
			return void later(sleeps, rest);
		}
		stop();
		is("");
	};
	const stop = () => {
		for (const each of timers) {
			clearTimeout(each);
		}
		timers = [];
		svg.classList.remove("blinks");
	};
	const wakes = () => {
		stop();
		moved = performance.now();
		is(stroked ? "glad" : "awake");
		later(blinks, 900);
		later(looks, 1600);
		if (!thinks) {
			later(sleeps, TIRED);
		}
	};
	/** Somebody is there. */
	const stir = () => {
		if (!seen) {
			return;
		}
		if (svg.dataset.mood === undefined && timers.length === 0) {
			wakes();
		}
		moved = performance.now();
	};

	new IntersectionObserver(
		([entry]) => {
			seen = entry?.isIntersecting === true;
			stop();
			if (!seen) {
				return;
			}
			if (svg.dataset.mood === undefined) {
				later(wakes, thinks ? 300 : WAKES);
			} else {
				wakes();
			}
		},
		{ threshold: 0.2 },
	).observe(svg);
	if (thinks) {
		return { glad: () => undefined };
	}

	addEventListener("scroll", stir, { passive: true });
	addEventListener("keydown", stir);
	addEventListener(
		"pointermove",
		({ clientX, clientY, pointerType }) => {
			stir();
			if (!seen || pointerType !== "mouse") {
				return;
			}
			const box = svg.getBoundingClientRect();
			const [x, y] = [clientX - box.x - box.width / 2, clientY - box.y - box.height * 0.22];
			// The further away, the further to the side it looks, up to the edge of its eyes.
			const far = Math.max(box.width * 0.45, Math.hypot(x, y));
			look(x / far, y / far);
		},
		{ passive: true },
	);
	const hops = () => {
		svg.classList.remove("hops");
		// It starts again where it still hopped.
		void svg.getBoundingClientRect();
		svg.classList.add("hops");
	};
	let back: ReturnType<typeof setTimeout> | undefined;
	const glad = (ms = 1700) => {
		clearTimeout(back);
		stir();
		is("glad");
		hops();
		back = setTimeout(() => !stroked && is("awake"), ms);
	};
	svg.addEventListener("pointerenter", ({ pointerType }) => {
		if (pointerType !== "mouse") {
			return;
		}
		stroked = true;
		is("glad");
	});
	svg.addEventListener("pointerleave", () => {
		stroked = false;
		is("awake");
	});
	svg.addEventListener("click", () => glad());
	return { glad };
}
