// Kuro on the red, as large as the character is drawn. It sleeps until the first of what was asked arrives in its strokes;
// then its eyes open, it looks at what comes in and what leaves, and is glad as the answers are home.

import { sure } from "../../../sure.ts";
import { EYE, EYES } from "../../src/character.ts";
import { BEATS, type Run } from "../beats.ts";
import { mix, out, part, shake, soft } from "../easing.ts";
import { find, findAll } from "../page.ts";

// As in the picture at the top of the README (press/header.py), whose numbers these are.
const BODY =
	"M856 196 896 146Q946 85 982 35Q886 22 777 -4Q757 38 734 82Q712 127 686 170Q786 184 844 196H38V304H397V321H80V403H397V420H68V743H934V420H605V403H922V321H605V304H964V196ZM397 641H274V622H397ZM605 622H728V641H605ZM274 545V526H397V545ZM605 526H728V545H605ZM656 185Q676 152 698 104Q719 55 733 6Q644 7 535 -5Q526 41 513 94Q500 147 491 172Q600 178 656 185ZM108 182Q167 177 255 177Q266 176 287 176Q283 118 275 78Q267 39 251 -7Q129 11 14 21Q54 63 73 98Q92 133 108 182ZM467 180 478 128Q495 56 503 6Q404 6 302 -5Q308 121 307 173Q359 172 467 180Z";
/** The four strokes it stands on. */
const STROKES = [
	"M108 182Q167 177 255 177Q266 176 287 176Q283 118 275 78Q267 39 251 -7Q129 11 14 21Q54 63 73 98Q92 133 108 182Z",
	"M467 180 478 128Q495 56 503 6Q404 6 302 -5Q308 121 307 173Q359 172 467 180Z",
	"M656 185Q676 152 698 104Q719 55 733 6Q644 7 535 -5Q526 41 513 94Q500 147 491 172Q600 178 656 185Z",
	"M686 170Q786 184 844 196H856L896 146Q946 85 982 35Q886 22 777 -4Q757 38 734 82Q712 127 686 170Z",
];
/** Where a place in the character is in the picture. */
const [LEFT, TOP, SIZE] = [814, 34, 0.42];
export const placeOf = (x: number, y: number) => [LEFT + (x - 14) * SIZE, TOP + (743 - y) * SIZE] as const;
const PLACED = `transform="translate(${LEFT - 14 * SIZE} ${TOP + 743 * SIZE}) scale(${SIZE} ${-SIZE})"`;

/** Its eyes, around the middle of each, over the strokes that are there while it sleeps. */
const OPEN = EYES.map(
	([x, y]) =>
		`<g transform="translate(${LEFT + (x - 14) * SIZE} ${TOP + (y - 17) * SIZE}) scale(${SIZE})"><path fill="#ff3a1d" d="${EYE.open}"/><g class="look"><path fill="#0a0a0c" d="${EYE.pupil}"/><path fill="#ff3a1d" d="${EYE.glint}"/></g><path class="lid" fill="#0a0a0c" d="${EYE.lid}"/><g class="smile"><path fill="#0a0a0c" d="M-63 -59h126v118h-126Z"/><path fill="#ff3a1d" d="${EYE.glad}"/></g></g>`,
).join("");
const LIT = STROKES.map((d) => `<path class="lit" ${PLACED} fill="#fff4ef" d="${d}"/>`).join("");
export const KURO = `<g id="kuro"><path ${PLACED} fill="#0a0a0c" d="${BODY}"/>${LIT}${OPEN}</g>`;

/** When it wakes up. */
const WAKES = BEATS.strokes[0] + 0.06;
/** Where it looks, from when on: at what comes in, after the answers as they leave, and then at whoever is watching. */
const LOOKS: readonly (readonly [at: number, x: number, y: number])[] = [
	[0, 0, 0],
	[WAKES + 0.1, -8, 22],
	[BEATS.strokes[3] + 0.12, 8, 23],
	[BEATS.end + 2.6, 0, 2],
	[BEATS.end + 2.85, -26, 22],
	[BEATS.home - 0.3, -28, 2],
	[BEATS.home + 1.02, 0, 0],
];
/** It blinks now and then: quickly down, and up again. */
const BLINKS = [BEATS.end + 2.62, BEATS.home + 1.75];
const isGlad = (t: number) => t >= BEATS.home + 0.04 && t < BEATS.home + 0.98;

/** Moves its eyes. */
export function putEyes(into: HTMLElement): Run {
	const [eyes, lids, smiles] = [
		findAll<SVGElement>(".look", into),
		findAll<SVGElement>(".lid", into),
		findAll<SVGElement>(".smile", into),
	];
	return (t) => {
		const now = LOOKS.findLastIndex(([from]) => t >= from);
		const [[at, x, y], [, px, py]] = [sure(LOOKS[now]), sure(LOOKS[Math.max(0, now - 1)])];
		const k = soft(part(t, at, at + 0.16));
		const down = Math.max(
			1 - out(part(t, WAKES, WAKES + 0.14)),
			...BLINKS.map((when) => Math.max(0, 1 - Math.abs(t - when) / 0.08)),
		);
		for (const eye of eyes) {
			eye.setAttribute("transform", `translate(${mix(px, x, k)} ${mix(py, y, k)})`);
		}
		for (const lid of lids) {
			// From its upper edge.
			lid.setAttribute("transform", `translate(0 ${-38.5 * (1 - down)}) scale(1 ${down})`);
		}
		for (const smile of smiles) {
			smile.style.opacity = isGlad(t) ? "1" : "0";
		}
	};
}
/** It comes with a blow, and hops as the answers are home. */
export function putBody(into: HTMLElement): Run {
	const kuro = find<SVGElement>("#kuro", into);
	kuro.style.transformOrigin = "1017px 190px";
	return (t) => {
		const since = t - BEATS.end;
		const hop = isGlad(t) ? -9 * Math.sin(Math.PI * part(t, BEATS.home + 0.04, BEATS.home + 0.4)) : 0;
		const large = 1 + 0.3 * (1 - out(part(since, 0, 0.22)));
		kuro.style.transform = `translateY(${shake(since) * 9 + hop}px) scale(${large})`;
	};
}
