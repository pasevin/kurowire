// A theme as the page wears it: Pi's own tokens, which what the grid hosts reads too, what Kurowire's parts read, and the
// stylesheet made of both.

import { type Colour, type States, some, type Theme, type Tone } from "./theme.ts";

/** How much of a colour shows where only some of it does, in percent. */
const SHOWS = { activity: 5, edge: 14, halo: 30, backdrop: 40, scrim: 50 } as const;
/** The same for what is pointed at, and pressed. */
const PRESSES = { plain: [9, 16], accent: [10, 18], tone: [12, 20] } as const;

type Named = Readonly<Record<string, string>>;
const named = (prefix: string, values: Named): Named =>
	Object.fromEntries(Object.entries(values).map(([name, value]) => [`${prefix}${name}`, value]));

/** The three states of a colour, under the names Pi has for them. */
const states = (name: string, [rest, hover, pressed]: States): Named => ({
	[name]: rest,
	[`${name}-hover`]: hover,
	[`${name}-active`]: pressed,
});
/** What has no ground of its own until it is pointed at. */
const ghost = (name: string, colour: Colour, [hover, pressed]: readonly [number, number]): Named => ({
	[name]: "transparent",
	[`${name}-hover`]: some(colour, hover),
	[`${name}-active`]: some(colour, pressed),
});

function grounds({ grounds: g, letters, lines: l, accent, bad, good, warn, switch: s }: Theme): Named {
	const tones = { information: accent, negative: bad, positive: good, warning: warn };
	const each = (make: (name: string, tone: Tone) => Named) =>
		Object.assign({}, ...Object.entries(tones).map(([name, tone]) => make(name, tone))) as Named;
	return {
		canvas: g.ground,
		surface: g.paper,
		activity: some(accent.letters, SHOWS.activity),
		skeleton: g.skeleton,
		media: "#000000",
		backdrop: some("#000000", SHOWS.backdrop),
		scrim: some("#000000", SHOWS.scrim),
		"scrim-hover": some("#000000", SHOWS.backdrop),
		...states("fill-primary", accent.fill),
		...states("fill-secondary", g.soft),
		...ghost("fill-ghost", accent.letters, PRESSES.accent),
		...ghost("fill-ghost-neutral", letters.strong, PRESSES.plain),
		...each((name, { fill, soft, letters: colour }) => ({
			...states(`fill-primary-${name}`, fill),
			...states(`fill-secondary-${name}`, soft),
			...ghost(`fill-ghost-${name}`, colour, PRESSES.tone),
		})),
		...states("fill-primary-neutral", [letters.quiet, letters.strong, letters.quiet]),
		...states("fill-selected", accent.fill),
		...states("fill-inverse", g.inverse),
		switch: s.track,
		"switch-knob": s.knob,
		"switch-selected": accent.fill[0],
		...ghost("checkbox", letters.strong, PRESSES.plain),
		"checkbox-selected": accent.fill[0],
		...ghost("radio", letters.strong, PRESSES.plain),
		...states("radio-selected", accent.fill),
		...states("slider-progress", accent.fill),
		...states("slider-track", g.soft),
		"slider-track-endstop": l.strong,
	};
}

/** Letters and icons go by the same names. */
const onGrounds = ({ letters, accent, bad, good, warn }: Theme): Named => ({
	primary: letters.strong,
	secondary: letters.quiet,
	information: accent.letters,
	link: accent.letters,
	negative: bad.letters,
	positive: good.letters,
	warning: warn.letters,
	"on-inverse-fill": letters.onInverse,
	"on-primary-fill": letters.onFill,
	"on-secondary-fill": letters.onSoft,
	"on-secondary-fill-information": accent.onSoft,
	"on-secondary-fill-negative": bad.onSoft,
	"on-secondary-fill-positive": good.onSoft,
	"on-secondary-fill-warning": warn.onSoft,
});

/** Pi's own tokens, each named: those made from others were worked out at the page's root already. */
export function tokensOf(theme: Theme): Named {
	const { letters, lines: l, accent, bad, good, warn, hues, code, corners, light } = theme;
	const { text, ...spelled } = code;
	const [small, medium, large] = corners.pi;
	return {
		...named("--semantic-color-background-", grounds(theme)),
		...named("--semantic-color-border-", {
			primary: l.strong,
			secondary: l.quiet,
			edge: some(letters.strong, SHOWS.edge),
			information: accent.letters,
			negative: bad.letters,
			positive: good.letters,
			warning: warn.letters,
		}),
		...named("--semantic-color-focus-", {
			ring: accent.letters,
			"ring-negative": bad.letters,
			"ring-positive": good.letters,
			"ring-warning": warn.letters,
			halo: some(accent.letters, SHOWS.halo),
			"halo-negative": some(bad.letters, SHOWS.halo),
		}),
		...named("--semantic-color-text-", {
			...onGrounds(theme),
			"on-media": "#ffffff",
			code: text,
			...named("code-", spelled),
			...Object.fromEntries(hues.map((hue, at) => [`message-sender-${at + 1}`, hue])),
		}),
		...named("--semantic-color-icon-", {
			...onGrounds(theme),
			"on-selected-fill": letters.onFill,
			"checkbox-indicator": letters.onFill,
			"radio-indicator": letters.onFill,
		}),
		...named("--semantic-dimension-radius-", { small, default: medium, medium, large }),
		"--semantic-shadow-popup": `0 0 0 1px ${l.bar}, ${light.liftHigh}`,
		"--semantic-shadow-sticky": light.lift,
	};
}

/** What Kurowire's own parts read, each with Pi's look as its value without a theme. */
export const partsOf = (theme: Theme): Named =>
	named("--kurowire-", {
		operator: theme.operator,
		"operator-tint": theme.tint.operator,
		line: theme.lines.card,
		side: theme.grounds.side,
		sector: theme.grounds.paper,
		"bar-line": theme.lines.bar,
		"round-cell": theme.corners.cell,
		"round-card": theme.corners.card,
		"round-part": theme.corners.part,
		grid: theme.grid,
		sight: theme.sights === null ? "none" : '""',
		"sight-rest": theme.sights ?? "transparent",
		glow: theme.light.glow,
		breath: theme.light.breath,
		"lift-low": theme.light.liftLow,
		lift: theme.light.lift,
		"lift-high": theme.light.liftHigh,
		"cell-edge": theme.tint.edge,
		"cell-tint": theme.tint.cell,
		"note-tint": theme.tint.note,
		"note-far": theme.tint.far,
		...named("tint-", theme.tints),
		wire: theme.lines.wire,
		"wire-glow": theme.uplink.glows ? "inline" : "none",
		pace: theme.uplink.pace,
		"flow-wide": `${theme.uplink.wide[0]}px`,
		"pulse-wide": `${theme.uplink.wide[1]}px`,
		"pulse-fill": theme.uplink.fills ? "100%" : "0%",
		"pulse-letters": theme.uplink.fills ? theme.letters.onFill : theme.letters.strong,
		...theme.kuro,
		tracking: theme.words.spacing,
		heading: theme.words.heading.font,
		"heading-colour": theme.words.heading.colour,
		"heading-spacing": theme.words.heading.spacing,
		"heading-case": theme.words.heading.case,
		"uplink-words": theme.words.uplink,
	});

/** What the page's root says: which theme is on, and that all of Pi wears it. */
export const THEME = "data-kurowire-theme";
export const ALL = "data-kurowire-theme-all";

const rule = (selector: string, declared: Named): string =>
	`${selector} {\n${Object.entries(declared)
		.map(([name, value]) => `\t${name}: ${value};`)
		.join("\n")}\n}`;

/** What Pi said of that before a page's head told it otherwise, "" for nothing; `look.ts` takes it from there. */
export const PI_SAID = "data-kurowire-pi-said";
/** Where Pi says that it is light or dark; it says nothing where that is the device's to say. */
export const DARK = "data-color-scheme";

/** `theme` on what Kurowire draws, its menus and dialogs too, and on all of Pi where the root says so. */
function rulesOf(theme: Theme, root: string): string {
	const { large, operator, scheme } = theme;
	const everywhere = `${root}[${ALL}]`;
	return [
		// Its icon stands in Pi's own sidebar too, which may be light or dark.
		rule(root, {
			"--kurowire-operator": `light-dark(color-mix(in srgb, ${operator} 68%, #000), color-mix(in srgb, ${operator} 88%, #fff))`,
		}),
		rule(`${root} [data-kurowire-look],\n${everywhere}`, {
			"color-scheme": scheme,
			...tokensOf(theme),
			...partsOf(theme),
		}),
		rule(`${root} [data-kurowire-look] [data-kurowire-large],\n${everywhere} [data-coding-session]`, {
			"--semantic-color-background-canvas": large.ground,
			"--semantic-color-background-surface": large.paper,
			"--semantic-color-text-primary": large.strong,
			"--semantic-color-icon-primary": large.strong,
			"--semantic-color-text-secondary": large.quiet,
			"--semantic-color-icon-secondary": large.quiet,
			"--semantic-color-text-code": large.code,
			// Worked out further up already: named again.
			"--ground": "var(--semantic-color-background-canvas)",
			"--paper": "var(--semantic-color-background-surface)",
			"--quiet": "var(--semantic-color-text-secondary)",
			color: "var(--semantic-color-text-primary)",
		}),
		// A session shows what is behind it, which is another ground than what it lays over its own edges.
		rule(`${everywhere} [data-coding-session]`, { background: "var(--semantic-color-background-canvas)" }),
	].join("\n");
}

/** A theme as a stylesheet. One that has a day too is as light or dark as Pi is, without a script. */
export function sheetOf(theme: Theme): string {
	const root = `:root[${THEME}]`;
	return theme.day === undefined
		? rulesOf(theme, root)
		: [
				rulesOf(theme.day, root),
				rulesOf(theme, `${root}[${DARK}="dark"]`),
				`@media (prefers-color-scheme: dark) {\n${rulesOf(theme, `${root}:not([${DARK}])`)}\n}`,
			].join("\n");
}
