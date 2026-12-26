// What the crew builds in "Opening day": the ticket shop of a concert hall that doesn't exist (hall.ts).

import { sure } from "../../sure.ts";
import { GOLD } from "./colours.ts";
import { thousands, upTo } from "./easing.ts";
import { HALL, PLAN, SEATS, SOLD_AT, STAGE } from "./hall.ts";
import { find } from "./page.ts";
import { circle, type Pen, type Point } from "./pen.ts";

const IN_ORDER = [...SOLD_AT].sort((a, b) => a - b);

export interface Shop {
	readonly el: HTMLElement;
	/** The page at `k` of the sale; `there`: how much of each seat has arrived, all of it when left out. */
	readonly draw: (k: number, there?: (n: number) => number) => void;
}
/** The page is 100 by 63 of its own `em`: `em` says how large it is. */
export const PAGE = { w: 100, h: 63 } as const;
/** Where the plan is on the page. */
const MAP = { x: 2.6, y: 8.4, w: 64, h: 44.8 } as const;
/** Where seat `n` is on the page, in its `em`s. */
export function spotOf(n: number): Point {
	const { x, y } = sure(HALL[n]);
	return { x: MAP.x + (x / PLAN.w) * MAP.w, y: MAP.y + (y / PLAN.w) * MAP.w };
}

function drawStage(pen: Pen): void {
	pen.beginPath();
	pen.arc(STAGE.x, STAGE.y, 158, Math.PI * 0.27, Math.PI * 0.73);
	pen.lineWidth = 5;
	pen.strokeStyle = "#6f63b8";
	pen.stroke();
	pen.fillStyle = "#9a8fd6";
	pen.font = "600 17px 'Mona Sans'";
	pen.textAlign = "center";
	pen.fillText("Stage", STAGE.x, 52);
}
/** `since`: for how much of the sale it is sold; below 0 it isn't yet. */
function drawSeat(pen: Pen, { x, y }: Point, since: number): void {
	if (since < 0) {
		pen.fillStyle = "#3b3370";
		circle(pen, x, y, 3.6);
	} else {
		const fresh = Math.max(0, 1 - since / 0.045);
		pen.fillStyle = fresh > 0.5 ? "#fff6dc" : GOLD;
		circle(pen, x, y, 3.6 + fresh * 2.6);
	}
	pen.fill();
}
/** `sharp`: how many dots of the screen a pixel is wide, or more where the page is enlarged. */
export function shop(em: number, sharp: number): Shop {
	const el = document.createElement("div");
	el.className = "shop";
	el.style.fontSize = `${em}px`;
	el.innerHTML = `<header><i></i><i></i><i></i><span>kurohall.example</span><b><u class="dot"></u>Live</b></header>
<canvas></canvas>
<aside><small>Opening night</small><h3>Night<br>Concert</h3><p>Kuro Hall<br>3 September, 20:00</p>
<div class="pick"><span>Row 14, seats 11 and 12</span><b>2 tickets</b></div><button type="button">Buy now</button>
<div class="sold"><b></b> of ${thousands(SEATS)} sold<div><i></i></div></div></aside>`;
	const canvas = find<HTMLCanvasElement>("canvas", el);
	canvas.width = MAP.w * em * sharp;
	canvas.height = MAP.h * em * sharp;
	canvas.style.cssText = `left:${MAP.x}em;top:${MAP.y}em;width:${MAP.w}em;height:${MAP.h}em`;
	const pen = sure(canvas.getContext("2d"));
	const scale = (MAP.w * em * sharp) / PLAN.w;
	const [count, bar] = [find(".sold b", el), find(".sold i", el)];
	return {
		el,
		draw(k, there = () => 1) {
			pen.setTransform(scale, 0, 0, scale, 0, 0);
			pen.clearRect(0, 0, PLAN.w, PLAN.h);
			drawStage(pen);
			for (const [n, seat] of HALL.entries()) {
				const here = there(n);
				if (here > 0) {
					pen.globalAlpha = here;
					drawSeat(pen, seat, k - sure(SOLD_AT[n]));
				}
			}
			pen.globalAlpha = 1;
			const sold = upTo(IN_ORDER, k);
			count.textContent = thousands(sold);
			bar.style.transform = `scaleX(${sold / SEATS})`;
		},
	};
}
