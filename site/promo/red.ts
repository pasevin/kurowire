// The end: the site's red, the character for black, and a wire that runs into its four strokes. What was asked goes out
// along it, each stroke answers on its beat, and the answers come home. It is Kuro, who wakes up as the first of it arrives.

import { sure } from "../../sure.ts";
import brand from "../brand.json" with { type: "json" };
import { BEATS, type Run } from "./beats.ts";
import { out, part } from "./easing.ts";
import { appears, find, findAll } from "./page.ts";
import { KURO, putBody, putEyes } from "./red/kuro.ts";
import { flickers, putWires, WIRES } from "./red/wires.ts";

/** The name, letter by letter; the first is there twice, as light comes out of it at the end. */
const LETTERS = Array.from(brand.name, (letter) => `<text class="letter" y="152">${letter}</text>`).join("");
const NAME = `<g font-family="Dela Gothic One" font-size="130" fill="#0a0a0c">${LETTERS}</g>
	<text class="k" x="98" y="152" font-family="Dela Gothic One" font-size="130" fill="#fff4ef">${brand.name[0]}</text>`;
/** Its two lines, what it is a plugin for, and where to get it. */
const WORDS = `<g font-family="Saira" font-weight="600" fill="#0a0a0c"><text class="rise" x="104" y="212" font-size="42" font-weight="700">Break out of threads.</text><text class="rise" x="104" y="258" font-size="42" font-weight="700">Create your own workflow.</text>
	<g class="rise" id="plug"><path id="tag" d="M104 284H392V334H104Z"/><image href="../assets/pi/pi-logo-on-dark.svg" x="115" y="295" width="28" height="28"/><text x="153" y="317" font-size="25" fill="#fff" id="tagged">A plugin for Pi Roam</text></g>
	<text class="rise" x="104" y="456" font-size="38" font-weight="700">${brand.url.replace(/^https:\/\/|\/$/gu, "")}</text></g>`;
/** When each of these comes, after the first blow. */
const COMES = [1, 1.5, 2.25, 3.5] as const;

function comeUp({ style }: SVGElement, k: number, from: number): void {
	style.opacity = `${k}`;
	style.transform = `translateY(${(1 - k) * from}px)`;
}
/** The words come up from below, one after the other. */
function putWords(into: HTMLElement): Run {
	const letters = findAll<SVGTextElement>(".letter", into);
	let x = 98;
	for (const letter of letters) {
		letter.setAttribute("x", `${x}`);
		x += letter.getComputedTextLength() - 3.9;
	}
	const tagged = find<SVGTextElement>("#tagged", into).getComputedTextLength();
	find("#tag", into).setAttribute("d", `M104 284H${153 + tagged + 17}V334H104Z`);
	const [light, rises] = [find<SVGTextElement>(".k", into), findAll<SVGElement>(".rise", into)];
	return (t) => {
		for (const [n, letter] of letters.entries()) {
			const at = BEATS.end + 0.2 + n * 0.035;
			comeUp(letter, out(part(t, at, at + 0.55)), 60);
		}
		for (const [n, rise] of rises.entries()) {
			const at = BEATS.end + sure(COMES[n]);
			comeUp(rise, out(part(t, at, at + 0.6)), 18);
		}
		// The answers are home.
		light.style.opacity = flickers(t, BEATS.home, BEATS.home + 0.9) ? "1" : "0";
	};
}

export function red(): Run {
	const into = find("#end");
	into.innerHTML = `<svg viewBox="0 0 1280 720" width="1920" height="1080"><g transform="translate(0 128)">
	${KURO}
	${WIRES}
	${NAME}
	${WORDS}
	</g></svg>`;
	const parts = [putBody(into), putEyes(into), putWords(into), putWires(into)];
	return (t) => {
		appears(into, t >= BEATS.end);
		if (t >= BEATS.end) {
			for (const draw of parts) {
				draw(t);
			}
		}
	};
}
