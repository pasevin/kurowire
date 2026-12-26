// Why a grid, as the film tells it: a chat with a list of others beside it. As one scrolls it gets longer, and the list
// does, until one steps back and there are only columns of grey. Then they come apart, and each message goes to its place.
// Drawn on a canvas by how far the reader is; for whoever asked for less motion, only the end of it.
import { sure } from "../../sure.ts";
import { mix } from "./easing.ts";
import { inView } from "./inview.ts";
import { draw } from "./untie/picture.ts";
import { sheetOf } from "./untie/sheet.ts";

export function untie(still: boolean): void {
	const section = document.querySelector<HTMLElement>("[data-why]");
	const canvas = section?.querySelector("canvas");
	const pen = canvas?.getContext("2d");
	if (!(section && canvas && pen)) {
		return;
	}
	const steps = [...section.querySelectorAll<HTMLElement>("[data-step]")];
	const wanted = () => (still ? 1 : reached(steps));
	let sheet = sheetOf(canvas, pen, still);
	/** How far the picture is, whether it is in view, and the frame that is asked for. */
	let [now, seen, frame] = [wanted(), false, 0];

	const tick = (time: number) => {
		frame = 0;
		const to = wanted();
		now = Math.abs(to - now) < 0.0006 ? to : now + (to - now) * 0.2;
		// For whoever asked for less motion nothing on it moves, however one scrolls.
		draw(sheet, now, still ? 0 : time / 1000);
		// Once it stands there, its lines go on: there is work on them.
		if (!still && (now !== to || now > 0.95)) {
			go();
		}
	};
	const go = () => {
		if (frame === 0 && seen) {
			frame = requestAnimationFrame(tick);
		}
	};
	const lay = () => {
		sheet = sheetOf(canvas, pen, still);
	};
	inView(canvas, (isSeen) => {
		seen = isSeen;
		go();
	});
	addEventListener("scroll", go, { passive: true });
	new ResizeObserver(() => {
		lay();
		draw(sheet, now, 0);
		go();
	}).observe(canvas);
	void document.fonts.load("500 16px Saira").then(() => {
		lay();
		go();
	});
}

/** A step, how far below the middle of the window its own is (1: a whole window), and how far the picture is then. */
type Mark = readonly [step: number, below: number, p: number];
const MARKS: readonly Mark[] = [
	[0, 0.7, 0],
	[0, -0.1, 0.16],
	[1, 0.45, 0.2],
	[1, 0, 0.36],
	[1, -0.12, 0.38],
	[2, 0.45, 0.42],
	[2, 0, 0.6],
	[3, 0.55, 0.64],
	[3, 0.02, 0.97],
	[3, -0.12, 1],
];

/** How far the reader is: each step has its part of the picture as it is in the middle of the window. */
function reached(steps: readonly HTMLElement[]): number {
	const middles = steps.map((step) => {
		const { top, height } = step.getBoundingClientRect();
		return (top + height / 2 - innerHeight / 2) / innerHeight;
	});
	/** How far the page still has to go to a mark; below 0: how far it is past it. */
	const left = ([step, below]: Mark) => sure(middles[step]) - below;
	const next = MARKS.findIndex((mark) => left(mark) > 0);
	if (next < 0) {
		return 1;
	}
	if (next === 0) {
		return 0;
	}
	// Between two marks, by how much of the way from the one to the other is done.
	const [last, to] = [sure(MARKS[next - 1]), sure(MARKS[next])];
	const gone = -left(last);
	return mix(last[2], to[2], gone / Math.max(0.001, gone + left(to)));
}
