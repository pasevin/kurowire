// What a phone's parts lay their letters on is mixed of the theme's colours: on each such ground they can be read, in every theme
// and in Pi's own look. How much of a colour is in it is read from the stylesheet that says so.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { describe, it } from "node:test";
import { TINTS, type Tint } from "../shapes.ts";
import { sure } from "../sure.ts";
import { DRAFTS } from "../themes/drafts.ts";
import { THEMES } from "../themes/list.ts";
import type { Theme } from "../themes/theme.ts";
import { contrast, type Light, light, over, overSeen, piColours } from "./colours.ts";
import "./proof.ts";

/** Words, and what is said by its shape: a tick, an icon. */
const [WORDS, SIGNS] = [4.5, 3];
/** An agent's eyes: what they say stands beside its face as a sign, and in words. */
const SEEN = 2.4;

const TONES = ["accent", "good", "warn", "bad"] as const;
const EYES = ["awake", "asleep", "eyes", "calls", "hurt", "glad"] as const;
/** What the parts mix, in one look. */
interface Look
	extends Readonly<Record<"ground" | "paper" | "strong" | "quiet" | "note" | "fill" | "onFill", Light>>,
		Readonly<Record<(typeof TONES)[number], Light>> {
	readonly tints: Readonly<Record<Tint, Light>>;
	readonly kuro: Readonly<Record<"face" | (typeof EYES)[number], Light>>;
	readonly scheme: Theme["scheme"];
	/** How much of its tint is in a note, where the look says it. */
	readonly noteTint?: string;
}

const lookOf = ({ scheme, grounds, letters, accent, good, warn, bad, hues, tints, kuro, tint }: Theme): Look => {
	const each = <K extends string>(of: Readonly<Record<K, string>>) =>
		Object.fromEntries(Object.entries<string>(of).map(([name, colour]) => [name, light(colour)])) as Record<K, Light>;
	return {
		...each({ ground: grounds.ground, paper: grounds.paper, strong: letters.strong, quiet: letters.quiet }),
		...each({ accent: accent.letters, good: good.letters, warn: warn.letters, bad: bad.letters }),
		...each({ note: hues[5], fill: accent.fill[0], onFill: letters.onFill }),
		scheme,
		tints: each(tints),
		kuro: each(kuro),
		noteTint: tint.note,
	};
};

const TINT = /--kurowire-tint-(?<tint>\w+), var\((?<token>[^)]+)\)/gu;
/** Pi's own look: the same, of its tokens and of what the stylesheets have where there is no theme. */
async function piLook(scheme: "dark" | "light"): Promise<Look> {
	const colour = await piColours(scheme);
	const [css, faces] = await Promise.all(
		["kurowire.module.css", "kuro.module.css"].map((file) => readFile(file, "utf8")),
	);
	const named = [...sure(css).matchAll(TINT)].map(({ groups }) => [groups?.tint, colour(groups?.token ?? "")]);
	const eyes = EYES.map((name) => {
		const said = new RegExp(`--kurowire-${name}[:,] (?<hex>#[0-9a-f]{6})`, "u").exec(sure(faces))?.groups?.hex;
		return [name, light(said ?? "")];
	});
	const [strong, paper] = [colour("--semantic-color-text-primary"), colour("--semantic-color-background-surface")];
	return {
		scheme,
		strong,
		paper,
		ground: colour("--semantic-color-background-canvas"),
		quiet: colour("--semantic-color-text-secondary"),
		accent: colour("--semantic-color-text-information"),
		good: colour("--semantic-color-text-positive"),
		warn: colour("--semantic-color-text-warning"),
		bad: colour("--semantic-color-text-negative"),
		note: colour("--semantic-color-text-message-sender-6"),
		fill: colour("--semantic-color-background-fill-primary"),
		onFill: colour("--semantic-color-text-on-primary-fill"),
		tints: Object.fromEntries(named) as Record<Tint, Light>,
		kuro: {
			face: over(strong, scheme === "dark" ? "30%" : "90%", paper),
			...Object.fromEntries(eyes),
		} as Look["kuro"],
	};
}

const MIX =
	/color-mix\(\s*in (?<way>srgb|oklab),\s*var\([^;]*?\)\s+(?:(?<plain>[\d.]+)%|(?:calc\()?var\(--kurowire-note-tint, (?<own>[\d.]+)%\)(?: \* (?<part>[\d.]+)\))?),/u;
type Mixes = (selector: string, property: string) => (colour: Light, ground: Light, look: Look) => Light;
/** How the stylesheet `file` mixes what it says as `property` of `selector`. */
async function mixesOf(file: string): Promise<Mixes> {
	const css = await readFile(file, "utf8");
	return (selector, property) => {
		const from = css.indexOf(`\n${selector} {`);
		assert.notEqual(from, -1, `${file}: ${selector}`);
		const block = css.slice(from, css.indexOf("\n}", from));
		const said = MIX.exec(block.slice(block.indexOf(`\t${property}: `)))?.groups;
		assert.ok(said !== undefined, `${file}: ${selector} mixes no ${property}`);
		const { way, plain, own, part = "1" } = said;
		return (colour, ground, { noteTint = `${own}%` }) => {
			const percent = plain === undefined ? `${Number.parseFloat(noteTint) * Number(part)}%` : `${plain}%`;
			return (way === "oklab" ? overSeen : over)(colour, percent, ground);
		};
	};
}

type Pair = readonly [what: string, letters: Light, ground: Light, least: number];

const [line, map, inside, row, chips, questions, plan, notes] = await Promise.all([
	mixesOf("phone/line.module.css"),
	mixesOf("phone/map.module.css"),
	mixesOf("phone/inside.module.css"),
	mixesOf("sheets/row.module.css"),
	mixesOf("roles/chips.module.css"),
	mixesOf("questions/questions.module.css"),
	mixesOf("sheets/plan.module.css"),
	mixesOf("kurowire.module.css"),
]);
const NOTE = '.card:is([data-kind="pin"], [data-kind="group"])';
const mixes = {
	forYou: line(".forYou", "background"),
	next: line(".next", "background"),
	asks: map('.card[data-tone="needs"]', "--beneath"),
	note: map(NOTE, "--paper"),
	tinted: map(`${NOTE}[data-tint]`, "--note-gentle"),
	page: inside(".note", "--paper"),
	icon: { light: notes("[data-tint]", "--note-icon"), dark: notes("[data-tint]", "--note") },
	here: row(".row[aria-current]", "background"),
	pressed: row(".row:active", "background"),
	chip: chips(".chip[data-on]", "background"),
	answer: questions(".form[data-phone] .choice:has(:checked)", "background"),
	done: plan('.steps > [data-step="done"] > i', "background"),
};

/** What is written on notes: on the map in short, on their page all there can be in one. */
function* onNotes(look: Look): Generator<Pair> {
	const { strong, quiet, accent, good, warn, bad, ground, paper, note, scheme } = look;
	const tinted = TINTS.map((tint) => {
		const colour = look.tints[tint];
		return { tint, colour, card: mixes.tinted(colour, paper, look), icon: mixes.icon[scheme](colour, strong, look) };
	});
	for (const { tint, colour, card, icon } of [
		{ tint: "no", colour: note, card: mixes.note(note, paper, look), icon: note },
		...tinted,
	]) {
		yield [`letters on a card with ${tint} tint`, strong, card, WORDS];
		yield [`quiet ones on a card with ${tint} tint`, quiet, card, WORDS];
		yield [`its icon on a card with ${tint} tint`, icon, card, SIGNS];
		const page = mixes.page(colour, ground, look);
		for (const [what, letters] of Object.entries({ strong, quiet, accent, good, warn, bad })) {
			yield [`${what} on a page with ${tint} tint`, letters, page, WORDS];
		}
	}
}
/** What is written on rows, answers and buttons. */
function* onRows(look: Look): Generator<Pair> {
	const { strong, quiet, ground, paper, accent, good, warn, bad } = look;
	yield ["2 for you", strong, mixes.forYou(warn, paper, look), WORDS];
	yield ["who is next", strong, mixes.next(warn, ground, look), WORDS];
	for (const [what, letters] of Object.entries({ strong, quiet, warn })) {
		yield [`${what} on a card that asks`, letters, mixes.asks(warn, paper, look), WORDS];
		yield [`${what} on a picked answer`, letters, mixes.answer(accent, paper, look), WORDS];
	}
	for (const [where, mixed] of Object.entries({ "where one is": mixes.here, pressed: mixes.pressed })) {
		for (const [what, letters] of Object.entries({ strong, quiet, warn, bad })) {
			yield [`${what} on a row, ${where}`, letters, mixed(accent, ground, look), WORDS];
		}
	}
	yield ["a picked chip", accent, mixes.chip(accent, ground, look), WORDS];
	yield ["the tick of a picked answer", look.onFill, look.fill, SIGNS];
	yield ["the tick of a step that is done", good, mixes.done(good, ground, look), SIGNS];
}

const themes = [...THEMES, ...DRAFTS].flatMap((theme) => [theme, ...(theme.day === undefined ? [] : [theme.day])]);
const looks: readonly (readonly [string, Look])[] = [
	["Pi's own by day", await piLook("light")],
	["Pi's own by night", await piLook("dark")],
	...themes.map((theme) => [theme.id, lookOf(theme)] as const),
];

describe("the colours of a phone's parts", () => {
	for (const [id, look] of looks) {
		it(`let one read what stands on them: ${id}`, () => {
			const { face, ...eyes } = look.kuro;
			const pairs: readonly Pair[] = [
				...onNotes(look),
				...onRows(look),
				...Object.entries(eyes).map(([eye, colour]) => [`eyes: ${eye}`, colour, face, SEEN] as const),
			];
			const weak = pairs
				.map(([what, letters, on, least]) => [what, contrast(letters, on), least] as const)
				.filter(([, by, least]) => by < least)
				.map(([what, by, least]) => `${what}: ${by.toFixed(2)} of ${least}`);
			assert.deepEqual(weak, []);
		});
	}
});
