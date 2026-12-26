// The wire out of the K, down, along the foot of the picture, and up into each of Kuro's strokes. What was asked goes out
// along it and reaches each stroke on its beat; the answers come home together.

import { sure } from "../../../sure.ts";
import { BEATS, type Run } from "../beats.ts";
import { inOut, mix, part } from "../easing.ts";
import { findAll } from "../page.ts";
import { placeOf } from "./kuro.ts";

/** Where it arrives in the character, stroke by stroke. */
const FEET = [placeOf(136, 24), placeOf(404, 14), placeOf(634, 14), placeOf(872, 34)];
const ROUTES = FEET.map(([x, y]) => `M116 103H62Q50 103 50 115V376Q50 388 62 388H${x - 12}Q${x} 388 ${x} 376V${y}`);
const path = (className: string, d: string, colour: string, width: number) =>
	`<path class="${className}" d="${d}" fill="none" stroke="${colour}" stroke-width="${width}"/>`;
export const WIRES = `${ROUTES.map((d) => path("wire", d, "#0a0a0c", 13)).join("")}
	${ROUTES.map((d) => path("go", d, "#ff3a1d", 5) + path("back", d, "#fff4ef", 5)).join("")}`;

/** When what was asked leaves, and when the answers do. */
const ASKED = BEATS.wire[1] - 0.9;
const ANSWERED = BEATS.end + 2.75;
/** On from `from` to `to`, but for a moment soon after it came on. */
export const flickers = (t: number, from: number, to: number) =>
	t >= from && t < to && !(t >= from + 0.06 && t < from + 0.12);

/** How long what runs along it is. */
const TAIL = 44;
/** Shows it with its head `head` along the wire. */
function run({ style }: SVGElement, shown: boolean, head: number): void {
	style.opacity = shown ? "1" : "0";
	style.strokeDasharray = `${TAIL} 9999`;
	style.strokeDashoffset = `${-(head - TAIL)}`;
}
export function putWires(into: HTMLElement): Run {
	const [goes, backs, lit] = [
		findAll<SVGPathElement>(".go", into),
		findAll<SVGPathElement>(".back", into),
		findAll<SVGPathElement>(".lit", into),
	];
	const wires = findAll<SVGPathElement>(".wire", into).map((wire, n) => ({
		wire,
		long: wire.getTotalLength(),
		go: sure(goes[n]),
		back: sure(backs[n]),
		stroke: sure(lit[n]),
		arrives: sure(BEATS.strokes[n]),
	}));
	const longest = Math.max(...wires.map(({ long }) => long));
	return (t) => {
		// They are drawn all at once, as one, until each has reached its stroke.
		const drawn = longest * inOut(part(t, BEATS.wire[0], BEATS.wire[0] + 0.9));
		for (const { wire, long, go, back, stroke, arrives } of wires) {
			wire.style.strokeDasharray = `${long} ${long}`;
			wire.style.strokeDashoffset = `${long - Math.min(long, drawn)}`;
			run(go, t > ASKED && t < arrives + 0.05, mix(0, long, part(t, ASKED, arrives)));
			run(back, t > ANSWERED && t < BEATS.home, mix(long + TAIL, 0, part(t, ANSWERED, BEATS.home)));
			stroke.style.opacity = flickers(t, arrives, ANSWERED) ? "1" : "0";
		}
	};
}
