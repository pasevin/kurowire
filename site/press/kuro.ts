// Draws Kuro for the press folder (kuro/: each pose in ink and in neon), and its seven faces as the cards of the app have
// them for the guide (../../docs/kuro.svg).
//
//   node site/press/kuro.ts
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { type Mood, SMALL_BODY, SMALL_EYES } from "../../kuro.ts";
import { sure } from "../../sure.ts";
import { box, EYE, EYES, FEET, HEAD, TRUNK, WAVES } from "../src/character.ts";

const write = (path: string, svg: string) => writeFileSync(fileURLToPath(new URL(path, import.meta.url)), svg);

// ---- The press folder

interface Pose {
	/** The outline of an eye, and where it looks if it is open. */
	readonly eye: string;
	readonly look?: readonly [x: number, y: number];
	/** How far each foot is off the ground, and how high all of it hops. */
	readonly feet?: readonly [number, number, number, number];
	readonly hop?: number;
	/** How far it leans over, in degrees. */
	readonly lean?: number;
	readonly waves?: boolean;
	/** Whether light runs along its arms. */
	readonly lit?: boolean;
}
/** An eye that looks down. */
const LOW = box(-61.5, -12, 123, 69.5);
const POSES = {
	asleep: { eye: EYE.strokes },
	awake: { eye: EYE.open, look: [0, 0] },
	working: { eye: LOW, look: [4, 24], feet: [-24, 0, -24, 0], lit: true },
	waiting: { eye: LOW, look: [28, 18], feet: [0, 0, 0, -20] },
	"needs-you": { eye: EYE.wide, look: [0, -4], waves: true },
	done: { eye: EYE.glad, hop: 58, feet: [-14, -20, -20, -14] },
	failed: { eye: EYE.hurt, lean: 5 },
} as const satisfies Record<string, Pose>;
/** The colour each has in neon. */
const LIT: Readonly<Record<keyof typeof POSES, string>> = {
	asleep: "#8ba0b3",
	awake: "#c3d3e0",
	working: "#35dcff",
	waiting: "#35dcff",
	"needs-you": "#ffb62e",
	done: "#37f5a0",
	failed: "#ff6680",
};
/** Where an arm that waves was is a gap: neck, one arm and shoulders. */
const ONE_ARM = "M397 330V357H80V439H397V456H38V564H964V456H605V330Z";
/** Around which point each foot turns as it is lifted. */
const TURNS = [
	[190, 584],
	[390, 584],
	[580, 584],
	[790, 575],
] as const;

/** `shape` around the middle of each eye. */
const both = (shape: string) => EYES.map(([x, y]) => `<g transform="translate(${x} ${y})">${shape}</g>`).join("");

interface Colours {
	readonly body?: string;
	/** What is seen in its eyes. Without it they are holes: what is behind it is seen there. */
	readonly eyes?: string;
	/** A line around it, for a dark ground. */
	readonly rim?: string;
}
function posed(pose: Pose, { body = "#0a0a0c", eyes, rim }: Colours = {}): string {
	const { eye, feet = [0, 0, 0, 0], hop = 0, lean = 0, waves = false } = pose;
	const holes = `<mask id="m"><path fill="#fff" d="${box(-200, -200, 1500, 1200)}"/>${both(`<path d="${eye}"/>`)}</mask>`;
	const line =
		rim === undefined ? "" : ` stroke="${rim}" stroke-width="15" stroke-linejoin="round" paint-order="stroke"`;
	const legs = FEET.map((d, n) => foot(d, n, sure(feet[n]), hop)).join("");
	const arms = waves
		? `<path d="${ONE_ARM}"/><path transform="translate(1016 0) rotate(9 0 364)" d="${WAVES}"/>`
		: `<path d="${TRUNK}"/>`;
	const head = `<path d="${HEAD}"${eyes === undefined ? ' mask="url(#m)"' : ""}/>`;
	const looks = eyes === undefined ? "" : both(`<path fill="${eyes}" stroke="none" d="${eye}"/>`);
	return `${holes}<g fill="${body}"${line}>${legs}<g transform="translate(0 ${-hop}) rotate(${lean} 501 564)">${arms}${light(pose, rim)}${head}${looks}${pupils(pose)}</g></g>`;
}

/** Foot `n`, `up` from the ground. While all of it hops, the feet hang back. */
function foot(d: string, n: number, up: number, hop: number): string {
	const turn = up === 0 ? "" : ` rotate(${n < 2 ? 7 : -7} ${sure(TURNS[n]).join(" ")})`;
	return `<path transform="translate(0 ${up - hop * 0.55})${turn}" d="${d}"/>`;
}

const light = ({ lit = false }: Pose, rim: string | undefined) =>
	lit && rim !== undefined
		? `<path fill="none" stroke="${rim}" stroke-width="17" stroke-dasharray="70 36" d="M80 348.500H397M605 348.500H922M38 447.500H397M605 447.500H964"/>`
		: "";

function pupils({ eye, look }: Pose): string {
	if (look === undefined) {
		return "";
	}
	const pupil = `<path fill-rule="evenodd" transform="translate(${look.join(" ")})" d="${EYE.pupil}${EYE.glint}"/>`;
	return `<clipPath id="c"><path d="${eye}"/></clipPath>${both(`<g clip-path="url(#c)" stroke="none">${pupil}</g>`)}`;
}

/** `title`: what it is, for who can't see it. */
function draw(name: string, title: string, inside: string, view = "-150 -90 1300 880"): void {
	const [w, h] = view.split(" ").slice(2);
	write(
		`kuro/${name}.svg`,
		`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}" width="${w}" height="${h}"><title>${title}</title>${inside}</svg>\n`,
	);
}

mkdirSync(fileURLToPath(new URL("kuro", import.meta.url)), { recursive: true });
for (const [name, pose] of Object.entries(POSES)) {
	const colour = LIT[name as keyof typeof POSES];
	const does = name.replace("-", " ");
	draw(`kuro-${name}`, `Kuro, ${does}`, posed(pose));
	draw(`kuro-${name}-neon`, `Kuro in neon, ${does}`, posed(pose, { body: "#0b1520", eyes: colour, rim: colour }));
}
// As a picture of itself: black on the red of the site.
const red = `<path fill="#ff3a1d" d="${box(-250, -360, 1500, 1500)}"/>`;
draw("kuro-on-red", "Kuro on red", `${red}${posed(POSES.awake)}`, "-250 -360 1500 1500");

// ---- The guide's picture. Its words are in the reader's own font: a picture on GitHub loads none.

const FACES: readonly { readonly mood: Mood; readonly colour: string; readonly words: readonly string[] }[] = [
	{ mood: "awake", colour: LIT.awake, words: ["Ready"] },
	{ mood: "works", colour: LIT.working, words: ["At work"] },
	{ mood: "waits", colour: LIT.waiting, words: ["Waits for", "another agent"] },
	{ mood: "calls", colour: LIT["needs-you"], words: ["Needs you"] },
	{ mood: "glad", colour: LIT.done, words: ["Has an answer", "you haven’t seen"] },
	{ mood: "asleep", colour: LIT.asleep, words: ["Done or", "stopped"] },
	{ mood: "hurt", colour: LIT.failed, words: ["Failed"] },
];
const [W, H, WIDE] = [1280, 236, 104];
const MOVES = `@media (prefers-reduced-motion:no-preference){.e{transform-box:view-box}.works{animation:r 2.6s ease-in-out infinite}.awake,.waits{transform-origin:0 8px;animation:b 5.4s infinite}.waits{animation-delay:-2.1s}.calls{animation:h 2.4s infinite}}
@keyframes r{0%,100%{transform:translateX(-1.4px)}78%{transform:translateX(1.7px)}}
@keyframes b{0%,95%,100%{transform:none}97.5%{transform:scaleY(.1)}}
@keyframes h{0%,24%,48%,100%{transform:none}12%{transform:translateY(-4px)}36%{transform:translateY(-2.300px)}}`;

/** A face as on a card: its eyes move by themselves. Only one that needs somebody hops, all of it. */
function face(mood: Mood, colour: string): string {
	const hops = mood === "calls";
	const eyes = `<g class="e${hops ? "" : ` ${mood}`}"><path fill="${colour}" d="${SMALL_EYES[mood]}"/></g>`;
	const all = `<path fill="#40566d" d="${SMALL_BODY}"/>${eyes}`;
	return hops ? `<g class="e calls">${all}</g>` : all;
}
const faces = FACES.map(({ mood, colour, words }, n) => {
	const x = (W / FACES.length) * (n + 0.5);
	const at = `translate(${(x - WIDE / 2).toFixed(1)} 42) scale(${(WIDE / 34).toFixed(4)})`;
	const lines = words.map((line, m) => `<text x="${x.toFixed(1)}" y="${174 + m * 26}">${line}</text>`);
	return `<g transform="${at}">${face(mood, colour)}</g>${lines.join("")}`;
});
write(
	"../../docs/kuro.svg",
	`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Kuro’s seven faces">
<style>text{font:600 21px system-ui,-apple-system,"Segoe UI",sans-serif;fill:#dcecf7;text-anchor:middle}${MOVES}</style>
<rect width="${W}" height="${H}" rx="8" fill="#0a0f17"/>
${faces.join("\n")}
</svg>
`,
);
console.log("press/kuro, docs/kuro.svg");
