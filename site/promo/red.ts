// The end: the site's red, the character for black, and a wire that runs into its four strokes. What was asked goes out
// along it, each stroke answers on its beat, and the answers come home. It is Kuro, who wakes up as the first of it arrives.
import { EYE, EYES } from "../src/character.ts";
import { inOut, mix, out, part, soft } from "./easing.ts";
import { $, type Run } from "./stage.ts";

interface Beats {
	readonly end: number;
	readonly wire: readonly number[];
	readonly strokes: readonly number[];
	readonly home: number;
}
const brand: { name: string; url: string } = await (await fetch("../brand.json")).json();
const KURO =
	"M856 196 896 146Q946 85 982 35Q886 22 777 -4Q757 38 734 82Q712 127 686 170Q786 184 844 196H38V304H397V321H80V403H397V420H68V743H934V420H605V403H922V321H605V304H964V196ZM397 641H274V622H397ZM605 622H728V641H605ZM274 545V526H397V545ZM605 526H728V545H605ZM656 185Q676 152 698 104Q719 55 733 6Q644 7 535 -5Q526 41 513 94Q500 147 491 172Q600 178 656 185ZM108 182Q167 177 255 177Q266 176 287 176Q283 118 275 78Q267 39 251 -7Q129 11 14 21Q54 63 73 98Q92 133 108 182ZM467 180 478 128Q495 56 503 6Q404 6 302 -5Q308 121 307 173Q359 172 467 180Z";
const STROKES = [
	"M108 182Q167 177 255 177Q266 176 287 176Q283 118 275 78Q267 39 251 -7Q129 11 14 21Q54 63 73 98Q92 133 108 182Z",
	"M467 180 478 128Q495 56 503 6Q404 6 302 -5Q308 121 307 173Q359 172 467 180Z",
	"M656 185Q676 152 698 104Q719 55 733 6Q644 7 535 -5Q526 41 513 94Q500 147 491 172Q600 178 656 185Z",
	"M686 170Q786 184 844 196H856L896 146Q946 85 982 35Q886 22 777 -4Q757 38 734 82Q712 127 686 170Z",
];
// As in the picture at the top of the README (press/header.py), whose numbers these are.
const FEET = [
	[136, 24],
	[404, 14],
	[634, 14],
	[872, 34],
] as const;
const [KX, KY, KS] = [814, 34, 0.42];
const feet = FEET.map(([x, y]) => [KX + (x - 14) * KS, KY + (743 - y) * KS] as const);
const routes = feet.map(([x, y]) => `M116 103H62Q50 103 50 115V376Q50 388 62 388H${x - 12}Q${x} 388 ${x} 376V${y}`);

/** Kuro's eyes: around the middle of each, over the strokes that are there while it sleeps. */
const OPEN = EYES.map(
	([x, y]) =>
		`<g transform="translate(${KX + (x - 14) * KS} ${KY + (y - 17) * KS}) scale(${KS})"><path fill="#ff3a1d" d="${EYE.open}"/><g class="look"><path fill="#0a0a0c" d="${EYE.pupil}"/><path fill="#ff3a1d" d="${EYE.glint}"/></g><path class="lid" fill="#0a0a0c" d="${EYE.lid}"/><g class="smile"><path fill="#0a0a0c" d="M-63 -59h126v118h-126Z"/><path fill="#ff3a1d" d="${EYE.glad}"/></g></g>`,
).join("");

/** When each line of it comes, after the first blow: its two lines, what it is a plugin for, and where to get it. */
const COMES = [1, 1.5, 2.25, 3.5] as const;

export function red(into: HTMLElement, beats: Beats): Run {
	const on = `transform="translate(${KX - 14 * KS} ${KY + 743 * KS}) scale(${KS} ${-KS})"`;
	into.innerHTML = `<svg viewBox="0 0 1280 720" width="1920" height="1080"><g transform="translate(0 128)">
	<g id="kuro"><path ${on} fill="#0a0a0c" d="${KURO}"/>${STROKES.map((d) => `<path class="lit" ${on} fill="#fff4ef" d="${d}"/>`).join("")}${OPEN}</g>
	${routes.map((d) => `<path class="wire" d="${d}" fill="none" stroke="#0a0a0c" stroke-width="13"/>`).join("")}
	${routes.map((d) => `<path class="go" d="${d}" fill="none" stroke="#ff3a1d" stroke-width="5"/><path class="back" d="${d}" fill="none" stroke="#fff4ef" stroke-width="5"/>`).join("")}
	<g font-family="Dela Gothic One" font-size="130" fill="#0a0a0c">${[...brand.name].map((letter) => `<text class="letter">${letter}</text>`).join("")}</g>
	<text class="letter k" font-family="Dela Gothic One" font-size="130" fill="#fff4ef">${brand.name[0]}</text>
	<g font-family="Saira" font-weight="600" fill="#0a0a0c"><text class="rise" x="104" y="212" font-size="42" font-weight="700">Break out of threads.</text><text class="rise" x="104" y="258" font-size="42" font-weight="700">Create your own workflow.</text>
	<g class="rise" id="plug"><path id="tag" d="M104 284H392V334H104Z"/><image href="../assets/pi/pi-logo-on-dark.svg" x="115" y="295" width="28" height="28"/><text x="153" y="317" font-size="25" fill="#fff" id="tagged">A plugin for Pi Roam</text></g>
	<text class="rise" x="104" y="456" font-size="38" font-weight="700">${brand.url.replace(/^https:\/\/|\/$/g, "")}</text></g>
	</g></svg>`;
	const letters = [...into.querySelectorAll<SVGTextElement>("g .letter")];
	{
		let x = 98;
		for (const letter of letters.slice(0, brand.name.length)) {
			letter.setAttribute("x", `${x}`);
			letter.setAttribute("y", "152");
			x += letter.getComputedTextLength() - 3.9;
		}
		const tagged = $<SVGTextElement>("#tagged", into);
		$("#tag", into).setAttribute("d", `M104 284H${153 + tagged.getComputedTextLength() + 17}V334H104Z`);
		const k = $<SVGTextElement>(".k", into);
		k.setAttribute("x", "98");
		k.setAttribute("y", "152");
	}
	const wires = [...into.querySelectorAll<SVGPathElement>(".wire")];
	const goes = [...into.querySelectorAll<SVGPathElement>(".go")];
	const backs = [...into.querySelectorAll<SVGPathElement>(".back")];
	const lit = [...into.querySelectorAll<SVGPathElement>(".lit")];
	const rises = [...into.querySelectorAll<SVGElement>(".rise")];
	const longs = wires.map((wire) => wire.getTotalLength());
	const parts = (name: string) => [...into.querySelectorAll<SVGElement>(`.${name}`)];
	const [lids, eyes, smiles] = [parts("lid"), parts("look"), parts("smile")];
	/** Where it looks, from when on: at what comes in, after the answers as they leave, and then at whoever is watching. */
	const wakes = beats.strokes[0]! + 0.06;
	const LOOKS: readonly (readonly [at: number, x: number, y: number])[] = [
		[0, 0, 0],
		[wakes + 0.1, -8, 22],
		[beats.strokes[3]! + 0.12, 8, 23],
		[beats.end + 2.6, 0, 2],
		[beats.end + 2.85, -26, 22],
		[beats.home - 0.3, -28, 2],
		[beats.home + 1.02, 0, 0],
	];
	const shuts = [beats.end + 2.62, beats.home + 1.75];
	const looks = (t: number) => {
		const now = LOOKS.findLastIndex(([at]) => t >= at);
		const [at, x, y] = LOOKS[Math.max(0, now)]!;
		const [, px, py] = LOOKS[Math.max(0, now - 1)]!;
		const k = soft(part(t, at, at + 0.16));
		// It blinks now and then: quickly down, and up again.
		const down = Math.max(
			1 - out(part(t, wakes, wakes + 0.14)),
			...shuts.map((when) => Math.max(0, 1 - Math.abs(t - when) / 0.08)),
		);
		const glad = t >= beats.home + 0.04 && t < beats.home + 0.98;
		for (const n of EYES.keys()) {
			eyes[n]!.setAttribute("transform", `translate(${mix(px, x, k)} ${mix(py, y, k)})`);
			// From its upper edge.
			lids[n]!.setAttribute("transform", `translate(0 ${-38.5 * (1 - down)}) scale(1 ${down})`);
			smiles[n]!.style.opacity = glad ? "1" : "0";
		}
		return glad ? part(t, beats.home + 0.04, beats.home + 0.4) : 1;
	};
	return (t) => {
		into.style.display = t >= beats.end ? "block" : "none";
		if (t < beats.end) {
			return;
		}
		const since = t - beats.end;
		const shake = Math.exp(-since * 7) * Math.sin(since * 58);
		const kuro = $<SVGGElement>("#kuro", into);
		kuro.style.transformOrigin = "1017px 190px";
		// A hop as the answers are home.
		const hop = Math.sin(Math.PI * looks(t)) * -9;
		kuro.style.transform = `translateY(${shake * 9 + hop}px) scale(${1 + 0.3 * (1 - out(part(since, 0, 0.22)))})`;
		for (const [n, letter] of letters.entries()) {
			const m = n === letters.length - 1 ? 0 : n;
			const k = out(part(t, beats.end + 0.2 + m * 0.035, beats.end + 0.75 + m * 0.035));
			letter.style.transform = `translateY(${(1 - k) * 60}px)`;
			letter.style.opacity = `${k}`;
		}
		const [a, b] = beats.wire as [number, number];
		const most = Math.max(...longs);
		for (const [n, wire] of wires.entries()) {
			const long = longs[n]!;
			const drawn = Math.min(long, most * inOut(part(t, a, a + 0.9)));
			wire.style.strokeDasharray = `${long} ${long}`;
			wire.style.strokeDashoffset = `${long - drawn}`;
			// The goal goes out and reaches each stroke on its beat; the answers come home together.
			const arrives = beats.strokes[n]!;
			const start = b - 0.9;
			const at = mix(0, long, part(t, start, arrives));
			const run = (path: SVGPathElement, head: number, shown: boolean, tail: number) => {
				path.style.opacity = shown ? "1" : "0";
				path.style.strokeDasharray = `${tail} 9999`;
				path.style.strokeDashoffset = `${-(head - tail)}`;
			};
			run(goes[n]!, at, t > start && t < arrives + 0.05, 44);
			const leaves = beats.end + 2.75;
			run(backs[n]!, mix(long + 44, 0, part(t, leaves, beats.home)), t > leaves && t < beats.home, 44);
			const flash = t >= arrives && t < leaves ? (t < arrives + 0.06 || t >= arrives + 0.12 ? 1 : 0) : 0;
			lit[n]!.style.opacity = `${flash}`;
		}
		const home =
			t >= beats.home && t < beats.home + 0.9 ? (t < beats.home + 0.06 || t >= beats.home + 0.12 ? 1 : 0) : 0;
		letters.at(-1)!.style.opacity = `${home}`;
		for (const [n, rise] of rises.entries()) {
			const at = beats.end + COMES[n]!;
			const k = out(part(t, at, at + 0.6));
			rise.style.opacity = `${k}`;
			rise.style.transform = `translateY(${(1 - k) * 18}px)`;
		}
	};
}
