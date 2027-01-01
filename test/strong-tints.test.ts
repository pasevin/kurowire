// A note's tint as strong as it gets, where one sees no more of the note than its surface and its name: in every theme and in Pi's own
// look that name can be read on it, and it is taken neither for plain paper nor for somebody who needs the person.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { it } from "node:test";
import { TINTS, type Tint } from "../shapes.ts";
import { sure } from "../sure.ts";
import { DRAFTS } from "../themes/drafts.ts";
import { THEMES } from "../themes/list.ts";
import { apart, contrast, type Light, light, over, overSeen, piColours } from "./colours.ts";
import "./proof.ts";

/** By the rule for the web (WCAG AA). */
const READABLE = 4.5;
/** Two colours so far apart are told at a glance, and a note seen from afar is at least so many times further from plain paper. */
const [APART, STRONGER] = [0.06, 2.5];

interface Look {
	readonly id: string;
	readonly strong: Light;
	readonly paper: Light;
	readonly calls: Light;
	readonly hurt: Light;
	readonly tints: Readonly<Record<Tint, Light>>;
	/** How much of its tint is in a note near, and from afar. */
	readonly near: string;
	readonly far: string;
}

const [css, faces] = await Promise.all(
	["kurowire.module.css", "kuro.module.css"].map((file) => readFile(file, "utf8")),
);
const said = (pattern: string, text: string | undefined): string =>
	sure(new RegExp(pattern, "u").exec(sure(text))?.groups?.said);
async function piLook(scheme: "dark" | "light"): Promise<Look> {
	const colour = await piColours(scheme);
	const [byDay, byNight] = [...sure(css).matchAll(/--kurowire-note-far, (?<far>\d+%)/gu)].map(
		({ groups }) => groups?.far,
	);
	return {
		id: `Pi's own, ${scheme}`,
		strong: colour("--semantic-color-text-primary"),
		paper: colour("--semantic-color-background-surface"),
		calls: light(said("--kurowire-calls[:,] (?<said>#[0-9a-f]{6})", faces)),
		hurt: light(said("--kurowire-hurt[:,] (?<said>#[0-9a-f]{6})", faces)),
		tints: Object.fromEntries(
			TINTS.map((tint) => [tint, colour(said(`--kurowire-tint-${tint}, var\\((?<said>[^)]+)`, css))]),
		) as Record<Tint, Light>,
		near: said("--kurowire-note-tint, (?<said>\\d+%)", css),
		far: sure(scheme === "light" ? byDay : byNight),
	};
}
const looks: readonly Look[] = [
	await piLook("light"),
	await piLook("dark"),
	...[...THEMES, ...DRAFTS]
		.flatMap((theme) => [theme, ...(theme.day === undefined ? [] : [theme.day])])
		.map(({ id, letters, grounds, kuro, tint, tints }) => ({
			id,
			strong: light(letters.strong),
			paper: light(grounds.paper),
			calls: light(kuro.calls),
			hurt: light(kuro.hurt),
			tints: Object.fromEntries(Object.entries(tints).map(([name, colour]) => [name, light(colour)])) as Record<
				Tint,
				Light
			>,
			near: tint.note,
			far: tint.far,
		})),
];

it("lets one read a note's name on its tint as strong as it gets, and take it for nothing else, in every look", () => {
	const wrong = looks.flatMap(({ id, strong, paper, calls, hurt, tints, near, far }) =>
		TINTS.flatMap((tint) => {
			const card = overSeen(tints[tint], far, paper);
			const times = apart(card, paper) / apart(over(tints[tint], near, paper), paper);
			return [
				[contrast(strong, card) >= READABLE, `its name: ${contrast(strong, card).toFixed(2)}`],
				[apart(card, calls) >= APART, `like one that asks: ${apart(card, calls).toFixed(3)}`],
				[apart(card, hurt) >= APART, `like one that failed: ${apart(card, hurt).toFixed(3)}`],
				[times >= STRONGER, `only ${times.toFixed(1)} times as far from plain paper as near`],
			].flatMap(([isRight, words]) => (isRight === true ? [] : [`${id}, ${tint}: ${words}`]));
		}),
	);
	assert.deepEqual(wrong, []);
});
