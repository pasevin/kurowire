// What the crew builds in "Opening day": the ticket shop of a concert hall that doesn't exist. Its hall has as many seats
// as the crew wrote tests, so that the film can turn the ones into the others.

export interface Spot {
	readonly x: number;
	readonly y: number;
}

/** The tests, as they fill the picture: a dot each 30 pixels of 1920 by 1080. */
export const COLUMNS = 64;
export const LINES = 36;
export const SEATS = COLUMNS * LINES;

/** The plan of the hall, in its own units: how wide and how high it is. */
export const PLAN = { w: 1000, h: 700 } as const;

/** Every seat: rows that curve round the stage up to the side walls, with two aisles down and one across. */
export const HALL: readonly (Spot & { readonly row: number })[] = (() => {
	const [middle, stage] = [PLAN.w / 2, -78];
	const rows = 33;
	const far = (row: number) => 188 + row * 16.8 + (row >= 13 ? 24 : 0);
	const wide = (row: number) => Math.min(54 * (Math.PI / 180), Math.asin(488 / Math.max(488, far(row))));
	const aisles = [-18, 18].map((degrees) => degrees * (Math.PI / 180));
	const plan = (gap: number) => {
		const seats: (Spot & { row: number })[] = [];
		for (let row = 0; row < rows; row++) {
			const [radius, reach] = [far(row), wide(row)];
			const step = gap / radius;
			const count = Math.floor(reach / step);
			for (let n = -count; n <= count; n++) {
				const turn = n * step;
				if (aisles.some((aisle) => Math.abs(turn - aisle) * radius < 12)) {
					continue;
				}
				seats.push({ x: middle + Math.sin(turn) * radius, y: stage + Math.cos(turn) * radius, row });
			}
		}
		return seats;
	};
	// As close to each other as makes the number come out; the few too many leave the last row's ends.
	let gap = 8;
	while (plan(gap + 0.01).length >= SEATS) {
		gap += 0.01;
	}
	const seats = plan(gap);
	const last = seats
		.filter(({ row }) => row === rows - 1)
		.sort((a, b) => Math.abs(b.x - middle) - Math.abs(a.x - middle));
	const spare = new Set(last.slice(0, seats.length - SEATS));
	return seats.filter((seat) => !spare.has(seat));
})();

/** The dot that becomes seat `n`: from about the same place, so none crosses the whole picture. */
export const DOT_OF: readonly number[] = (() => {
	const byX = HALL.map((_, n) => n).sort((a, b) => HALL[a]!.x - HALL[b]!.x);
	const dots = new Array<number>(SEATS);
	for (let column = 0; column < COLUMNS; column++) {
		const these = byX.slice(column * LINES, (column + 1) * LINES).sort((a, b) => HALL[a]!.y - HALL[b]!.y);
		for (const [line, seat] of these.entries()) {
			dots[seat] = line * COLUMNS + column;
		}
	}
	return dots;
})();

/** When each seat is sold, 0 to 1 of the sale: near the stage first, in twos and threes, never quite in order. */
const SOLD_AT: readonly number[] = (() => {
	const chance = (n: number) => {
		const x = Math.sin(n * 91.7 + 47.3) * 24_634.6345;
		return x - Math.floor(x);
	};
	return HALL.map(({ row, x }, n) => {
		const middle = Math.abs(x - PLAN.w / 2) / (PLAN.w / 2);
		return Math.min(1, Math.max(0, 0.05 + 0.4 * (row / 33) + 0.16 * middle + 0.42 * chance(Math.floor(n / 2.6))));
	});
})();
const IN_ORDER = [...SOLD_AT].sort((a, b) => a - b);
/** How many seats are sold at `k` of the sale. */
export const soldBy = (k: number) => {
	let [low, high] = [0, IN_ORDER.length];
	while (low < high) {
		const mid = (low + high) >> 1;
		if (IN_ORDER[mid]! <= k) {
			low = mid + 1;
		} else {
			high = mid;
		}
	}
	return low;
};

const thousands = (n: number) => n.toLocaleString("en-US");

export interface Shop {
	readonly el: HTMLElement;
	/** Where seat `n` is in the page, in parts of its width and height. */
	readonly spot: (n: number) => Spot;
	/** The page at `k` of the sale; `there`: how much of each seat has arrived, all of it when left out. */
	readonly draw: (k: number, there?: (n: number) => number) => void;
}

/** The page is 100 by 63 of its own `em`: `em` says how large it is. */
export const PAGE = { w: 100, h: 63 } as const;
/** Where the plan is on the page. */
const MAP = { x: 2.6, y: 8.4, w: 64, h: 44.8 } as const;

export function shop(em: number, sharp = 2): Shop {
	const el = document.createElement("div");
	el.className = "shop";
	el.style.fontSize = `${em}px`;
	el.innerHTML = `<header><i></i><i></i><i></i><span>kurohall.example</span><b><u class="dot"></u>Live</b></header>
<canvas></canvas>
<aside><small>Opening night</small><h3>Night<br>Concert</h3><p>Kuro Hall<br>3 September, 20:00</p>
<div class="pick"><span>Row 14, seats 11 and 12</span><b>2 tickets</b></div><button type="button">Buy now</button>
<div class="sold"><b></b> of ${thousands(SEATS)} sold<div><i></i></div></div></aside>`;
	const canvas = el.querySelector("canvas")!;
	const scale = (MAP.w * em * sharp) / PLAN.w;
	canvas.width = MAP.w * em * sharp;
	canvas.height = MAP.h * em * sharp;
	canvas.style.cssText = `left:${MAP.x}em;top:${MAP.y}em;width:${MAP.w}em;height:${MAP.h}em`;
	const pen = canvas.getContext("2d")!;
	const [count, bar] = [el.querySelector<HTMLElement>(".sold b")!, el.querySelector<HTMLElement>(".sold i")!];
	return {
		el,
		spot: (n) => ({
			x: (MAP.x + (HALL[n]!.x / PLAN.w) * MAP.w) / PAGE.w,
			y: (MAP.y + (HALL[n]!.y / PLAN.w) * MAP.w) / PAGE.h,
		}),
		draw(k, there) {
			pen.setTransform(scale, 0, 0, scale, 0, 0);
			pen.clearRect(0, 0, PLAN.w, PLAN.h);
			// The stage.
			pen.beginPath();
			pen.arc(PLAN.w / 2, -78, 158, Math.PI * 0.27, Math.PI * 0.73);
			pen.lineWidth = 5;
			pen.strokeStyle = "#6f63b8";
			pen.stroke();
			pen.fillStyle = "#9a8fd6";
			pen.font = "600 17px 'Mona Sans'";
			pen.textAlign = "center";
			pen.fillText("Stage", PLAN.w / 2, 52);
			for (const [n, seat] of HALL.entries()) {
				const here = there === undefined ? 1 : there(n);
				if (here <= 0) {
					continue;
				}
				const since = k - SOLD_AT[n]!;
				const fresh = since >= 0 ? Math.max(0, 1 - since / 0.045) : 0;
				pen.globalAlpha = here;
				pen.fillStyle = since < 0 ? "#3b3370" : fresh > 0.5 ? "#fff6dc" : "#ffc93d";
				pen.beginPath();
				pen.arc(seat.x, seat.y, 3.6 + fresh * 2.6, 0, Math.PI * 2);
				pen.fill();
			}
			pen.globalAlpha = 1;
			const sold = soldBy(k);
			count.textContent = thousands(sold);
			bar.style.transform = `scaleX(${sold / SEATS})`;
		},
	};
}
