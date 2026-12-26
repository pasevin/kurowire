// Draws Kuro for the press folder (kuro/: each pose in ink and in neon), and its seven faces as the cards of the app have
// them for the guide (../../docs/kuro.svg).
//
//   node site/press/kuro.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { SMALL_BODY, SMALL_EYES } from "../../kuro.ts";
import { EYE, EYES, FEET, HEAD, TRUNK, WAVES } from "../src/character.ts";

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const box = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}Z`;
const LOW = box(-61.5, -12, 123, 69.5);
/** What each does with its eyes, where it looks, which feet are off the ground, how high it hops, and if it waves. */
const POSES = {
	asleep: { eye: EYE.strokes },
	awake: { eye: EYE.open, look: [0, 0] },
	working: { eye: LOW, look: [4, 24], feet: [-24, 0, -24, 0], lit: true },
	waiting: { eye: LOW, look: [28, 18], feet: [0, 0, 0, -20] },
	"needs-you": { eye: EYE.wide, look: [0, -4], waves: true },
	done: { eye: EYE.glad, hop: 58, feet: [-14, -20, -20, -14] },
	failed: { eye: EYE.hurt, lean: 5 },
};
/** Where an arm that waves was is a gap: neck, one arm and shoulders. */
const ONE_ARM = "M397 330V357H80V439H397V456H38V564H964V456H605V330Z";
const TURNS = [[190, 584], [390, 584], [580, 584], [790, 575]];
export const LIT = { asleep: "#8ba0b3", awake: "#c3d3e0", working: "#35dcff", waiting: "#35dcff", "needs-you": "#ffb62e", done: "#37f5a0", failed: "#ff6680" };

/** Kuro in `pose`: `body` its colour, `eyes` that of what is seen through it, `rim` a line around it for a dark ground. */
export function posed(pose, { body = "#0a0a0c", eyes, rim } = {}) {
	const { eye, look, feet = [0, 0, 0, 0], hop = 0, lean = 0, waves = false, lit = false } = POSES[pose];
	const line = rim === undefined ? "" : ` stroke="${rim}" stroke-width="15" stroke-linejoin="round" paint-order="stroke"`;
	const each = (draw) => EYES.map(([x, y], n) => `<g transform="translate(${x} ${y})">${draw(n)}</g>`).join("");
	// Without a colour of their own its eyes are holes: what is behind it is seen in them.
	const holes = `<mask id="m"><path fill="#fff" d="${box(-200, -200, 1500, 1200)}"/>${each(() => `<path d="${eye}"/>`)}</mask>`;
	const pupils =
		look === undefined
			? ""
			: `<clipPath id="c"><path d="${eye}"/></clipPath>${each(() => `<g clip-path="url(#c)" stroke="none"><path fill-rule="evenodd" transform="translate(${look[0]} ${look[1]})" d="${EYE.pupil}${EYE.glint}"/></g>`)}`;
	const arm = waves ? `<path transform="translate(1016 0) rotate(9 0 364)" d="${WAVES}"/>` : "";
	const light = lit && rim !== undefined ? `<path fill="none" stroke="${rim}" stroke-width="17" stroke-dasharray="70 36" d="M80 348.500H397M605 348.500H922M38 447.500H397M605 447.500H964"/>` : "";
	return `${holes}<g fill="${body}"${line}>${FEET.map((d, n) => `<path transform="translate(0 ${feet[n] - hop * 0.55})${feet[n] === 0 ? "" : ` rotate(${n < 2 ? 7 : -7} ${TURNS[n].join(" ")})`}" d="${d}"/>`).join("")}<g transform="translate(0 ${-hop}) rotate(${lean} 501 564)"><path d="${waves ? ONE_ARM : TRUNK}"/>${arm}${light}<path d="${HEAD}"${eyes === undefined ? ' mask="url(#m)"' : ""}/>${eyes === undefined ? "" : each(() => `<path fill="${eyes}" stroke="none" d="${eye}"/>`)}${pupils}</g></g>`;
}

mkdirSync(here("kuro"), { recursive: true });
const file = (name, inside, view = "-150 -90 1300 880") => {
	const [w, h] = view.split(" ").slice(2);
	writeFileSync(here(`kuro/${name}.svg`), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}" width="${w}" height="${h}">${inside}</svg>\n`);
};
for (const pose of Object.keys(POSES)) {
	file(`kuro-${pose}`, posed(pose));
	file(`kuro-${pose}-neon`, posed(pose, { body: "#0b1520", eyes: LIT[pose], rim: LIT[pose] }));
}
// As a picture of itself: black on the red of the site.
file("kuro-on-red", `<path fill="#ff3a1d" d="${box(-250, -360, 1500, 1500)}"/>${posed("awake")}`, "-250 -360 1500 1500");

// The guide's picture. Its words are in the reader's own font: a picture on GitHub loads none.
const SHINES = { asleep: LIT.asleep, awake: LIT.awake, works: LIT.working, waits: LIT.waiting, calls: LIT["needs-you"], glad: LIT.done, hurt: LIT.failed };
const FACES = [
	["awake", "Ready"],
	["works", "At work"],
	["waits", "Waits for", "another agent"],
	["calls", "Needs you"],
	["glad", "Has an answer", "you haven’t seen"],
	["asleep", "Done or", "stopped"],
	["hurt", "Failed"],
];
const [W, H, WIDE] = [1280, 236, 104];
const step = W / FACES.length;
const MOVES = `@media (prefers-reduced-motion:no-preference){.e{transform-box:view-box}.works{animation:r 2.6s ease-in-out infinite}.awake,.waits{transform-origin:0 8px;animation:b 5.4s infinite}.waits{animation-delay:-2.1s}.calls{animation:h 2.4s infinite}}
@keyframes r{0%,100%{transform:translateX(-1.4px)}78%{transform:translateX(1.7px)}}
@keyframes b{0%,95%,100%{transform:none}97.5%{transform:scaleY(.1)}}
@keyframes h{0%,24%,48%,100%{transform:none}12%{transform:translateY(-4px)}36%{transform:translateY(-2.300px)}}`;
writeFileSync(
	here("../../docs/kuro.svg"),
	`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Kuro’s seven faces">
<style>text{font:600 21px system-ui,-apple-system,"Segoe UI",sans-serif;fill:#dcecf7;text-anchor:middle}${MOVES}</style>
<rect width="${W}" height="${H}" rx="8" fill="#0a0f17"/>
${FACES.map(([mood, ...words], n) => {
	const x = step * (n + 0.5);
	const k = WIDE / 34;
	const face = `<path fill="#40566d" d="${SMALL_BODY}"/><g class="e${mood === "calls" ? "" : ` ${mood}`}"><path fill="${SHINES[mood]}" d="${SMALL_EYES[mood]}"/></g>`;
	return `<g transform="translate(${(x - WIDE / 2).toFixed(1)} 42) scale(${k.toFixed(4)})">${mood === "calls" ? `<g class="e calls">${face}</g>` : face}</g>${words.map((line, m) => `<text x="${x.toFixed(1)}" y="${174 + m * 26}">${line}</text>`).join("")}`;
}).join("\n")}
</svg>
`,
);
console.log("press/kuro, docs/kuro.svg");
