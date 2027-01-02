// How much a card says, by how large it is on the screen. All of it stands here, for the desk and for the phone, so that each step
// ends where the next one begins: nothing on a card gets smaller as one comes nearer, or larger as one goes away. How large its
// letters, its corner and its edge are between two steps is said in the stylesheets, by the same numbers. Pure, in pixels of the
// screen for letters of the usual size.

import type { Box } from "../geometry.ts";
import { widthOf, widthsOf, wordWidth, wrapped } from "./letters.ts";

/** `near`: what it holds; from afar, `glance`: who it is and what that does; `name`: that alone; `mark`: nothing but its colour. */
export type Level = "near" | "glance" | "name" | "mark";
type Size = Pick<Box, "w" | "h">;

/** How large a card is on the screen from which on it says so much. */
const FROM = {
	/** A finger hits it, and a name has room for five letters. */
	name: { w: 46, h: 22 },
	/** What it does has room for a dozen letters in a line. */
	glance: { w: 90, h: 44 },
	/** Thirty letters in a line: one can read what was said last. */
	near: { w: 200, h: 0 },
} as const satisfies Readonly<Record<Exclude<Level, "mark">, Size>>;
/** Letters larger than so much take no more room to be read: the screen of a phone isn't wider. */
const LARGEST = 1.6;
/** From so wide on a name stands beside its sign, and what a card holds in rows below that. */
const WIDE = 130;
/** On one that isn't as wide it stands below its face, and both have room from so high on: also on its way away (`STAYS`). */
const NARROW = 60;
/**
 * From how much of the grid's own size on a desk shows what a card holds, however large that is: from where that has letters as large
 * as the card had until then. In rows they are smaller. A picture is seen from half of that size on, a board or a widget; and so
 * does the one that is chosen show it: one writes there.
 */
const HOLDS_FROM = { one: 0.69, several: 0.8, picture: 0.5, chosen: 0.5 };
/** What a card is for that: with one thing in it or several, or a picture; and whether it is the one that is chosen. */
export type Which = keyof typeof HOLDS_FROM;
export const HALF = HOLDS_FROM.chosen;
/** On its way away a card says as much until it is so much smaller: where a view rests right on a step it would go back and forth. */
const STAYS = 0.94;

const NEARER = ["mark", "name", "glance", "near"] as const satisfies readonly Level[];
const isAsFar = (was: Level | undefined, level: Level): boolean =>
	was !== undefined && NEARER.indexOf(was) >= NEARER.indexOf(level);

/** How far away one looks from: `letters`: how much larger than usual they are; `was`: what the card said last. */
export interface Distance {
	readonly zoom: number;
	readonly letters: number;
	readonly was?: Level | undefined;
}

/** What there is room for on a card of that size. */
export function levelOn({ w, h }: Size, { zoom, letters, was }: Distance): Level {
	const has = (level: keyof typeof FROM): boolean => {
		// Larger letters need more room, as if the card were that much smaller.
		const by = (isAsFar(was, level) ? STAYS : 1) * (level === "near" ? Math.min(letters, LARGEST) : letters);
		const high = level === "glance" && w * zoom < WIDE * letters ? NARROW : FROM[level].h;
		return w * zoom >= FROM[level].w * by && h * zoom >= high * by;
	};
	return (["near", "glance", "name"] as const).find(has) ?? "mark";
}

/** The same on a desk. */
export function levelAtDesk(size: Size, from: Distance, which: Which): Level {
	if (from.zoom >= HOLDS_FROM[which] * (from.was === "near" ? STAYS : 1)) {
		return "near";
	}
	const level = levelOn(size, from);
	return level === "near" ? "glance" : level;
}

/** Whether a card is wide enough for a name beside its sign; `was`: whether it was. */
export const isWide = ({ w }: Size, { zoom, letters }: Distance, was: boolean): boolean =>
	(w * zoom) / letters >= WIDE * (was ? STAYS : 1);

/** A card lower than that with nothing below its name has that in as many lines as can stand there. */
const LOW = 68;
export const isLow = ({ h }: Pick<Size, "h">, { zoom, letters }: Distance): boolean => (h * zoom) / letters < LOW;

/** From so large on a card has room for words below its head. */
const WORDS = { w: 104, h: 110 };
/** From so wide on what a card says is as large as it gets. */
const READ = 260;
const between = (from: number, to: number, at: number): number => Math.min(1, Math.max(0, (at - from) / (to - from)));
/** How large letters are where there is first room for them, at 130 wide, and from 260 on. */
const SIZES = {
	words: { least: 11.5, wide: 12, read: 12.5 },
	name: { least: 11, wide: 13, read: 14.5 },
	holds: { least: 11, wide: 13, read: 16 },
};
/**
 * How large the letters on a card are by how `wide` it is on the screen, evenly from one step to the next
 * (`parts/from-afar.module.css` has the same numbers): its words, and its name, which is larger on one that `holds` several.
 * `large`: from 0 at 130 wide to 1 from 260 on.
 */
function lettersAt(wide: number) {
	const large = between(WIDE, READ, wide);
	const size = ({ least, wide: usual, read }: typeof SIZES.name, part: number): number =>
		least + (usual - least) * part + (read - usual) * large;
	const named = between(FROM.glance.w, WORDS.w, wide);
	return {
		large,
		words: size(SIZES.words, between(WORDS.w, WIDE, wide)),
		name: size(SIZES.name, named),
		holds: size(SIZES.holds, named),
	};
}

/** How high a line of words and a step of a plan are, for how large the letters are. */
export const LINE = 1.5;
export const STEP = 1.75;

/** What is clear at each edge: 3 at least, 8 at 110 wide, 16 from 288 on; and how much more of it a round corner takes. */
const EDGE = { least: 3, at: 110, most: 8, more: 0.045, of: 0.3 };
/** The least a corner is, where the theme has one. */
const CORNER = 3;
const edgeAt = (corner: number, w: number, { zoom, letters }: Distance): number => {
	const wide = (w * zoom) / letters;
	const clear =
		Math.min(EDGE.most, Math.max(EDGE.least, (wide * EDGE.most) / EDGE.at)) +
		Math.min(EDGE.most, Math.max(0, (wide - EDGE.at) * EDGE.more));
	return clear + EDGE.of * Math.min(corner, Math.max(CORNER, corner * zoom));
};

/** What stands on an agent's card seen from afar. */
export interface Says {
	/** Whether its role has room below its name, and how it does for its word. */
	readonly role: boolean;
	readonly word: boolean;
	/** Whether it says what it does now, and what the work came to. */
	readonly now: boolean;
	readonly foot: boolean;
	/** In how many lines what it was asked stands. */
	readonly asked: number;
	/** How high the room is for what came of that, as many times as its letters are large. */
	readonly came: number;
}
/**
 * How high its head is, and on a narrow card its face with its name below that; what is clear above what it was asked and above what
 * came of that, at 130 wide and from 260 on; its foot, and what it does now, with what is clear above them. `from`: how large a card
 * is for them.
 */
const AGENT = {
	head: 33,
	narrow: 40,
	asked: { from: 150, far: 8, near: 12 },
	came: { far: 6, near: 10 },
	foot: { from: { w: 150, h: 190 }, high: 26 },
	now: 8,
	/** From so wide on how it does stands beside its name in a word, too. */
	word: 190,
};
/**
 * What of it has room. `asked`: in how many lines at most what it was asked stands while nothing came of it: else in one, from where
 * that says something. `calls`: whether it asks something itself there: that is worth its line on a narrow card, too. `came`: whether
 * that is a question, which says by itself what it is about, or something else.
 */
export function agentOn(
	{ w, h }: Size,
	{ zoom, letters }: Distance,
	{
		corner,
		asked,
		calls = false,
		came,
		works,
	}: {
		readonly corner: number;
		readonly asked: number;
		readonly calls?: boolean;
		readonly came: "question" | "more" | undefined;
		readonly works: boolean;
	},
): Says {
	const [high, wide] = [(h * zoom) / letters, (w * zoom) / letters];
	const { words, large } = lettersAt(wide);
	const line = LINE * words;
	const isNarrow = wide < WIDE;
	const room = high - (2 * edgeAt(corner, w, { zoom, letters })) / letters - AGENT[isNarrow ? "narrow" : "head"];
	const hasWords = wide >= WORDS.w && high >= WORDS.h;
	const foot = wide >= AGENT.foot.from.w && high >= AGENT.foot.from.h;
	const now = works && hasWords && !isNarrow;
	const clear = ({ far, near }: typeof AGENT.came): number => far + (near - far) * large;
	const free = room - (foot ? AGENT.foot.high : 0) - (now ? AGENT.now + line : 0);
	const has = { role: !isNarrow && room >= 0, word: wide >= AGENT.word, now, foot };
	if (wide < WORDS.w) {
		return { ...has, asked: 0, came: 0 };
	}
	const lines = Math.max(0, Math.floor((free - clear(AGENT.asked)) / line));
	if (came === undefined || !(hasWords || came === "question")) {
		return { ...has, asked: Math.min(asked, lines), came: 0 };
	}
	const isTold = came !== "question" && asked > 0 && (calls || wide >= AGENT.asked.from);
	const left = free - (isTold ? clear(AGENT.asked) + line : 0) - clear(AGENT.came);
	return { ...has, asked: Number(isTold), came: left < line ? 0 : left / words };
}

/**
 * A question on a desk with its answers below it as buttons, as many times as its letters are large: a letter's width; how much wider
 * than its letters a button is, and more where it is suggested; how far it is to the next, what is clear above the first line of
 * them, how high a line of them is with what is clear below it, and how much higher for each further line of its own; and the line
 * that sends.
 */
const ANSWERS = {
	letter: 0.52,
	beside: 1.55,
	hint: 1.36,
	apart: 0.45,
	above: 0.35,
	line: 2.55,
	more: 1.27,
	foot: 2.82,
};
/** For a finger each of these lines is so much higher. */
const FINGER = 1.36;
/** A line ends before the word that has no room in it: so words take that much more than their letters. */
const BREAKS = 1.12;
/** A question with something to pick, in letters; `more`: what else one should know before one answers. */
export interface Asking {
	readonly question: number;
	readonly more: number;
	readonly choices: readonly { readonly letters: number; readonly isSuggested: boolean }[];
}
/**
 * In how many lines a question may stand on its card where all of it has room together with each of its answers, and what else one
 * should know: that is there whole, or left out. `[0, 0]`: one can't answer there. `high`: how much room there is, as `agentOn` says
 * it.
 */
export function answersOn(
	size: Size,
	from: Distance,
	{
		corner,
		high: has,
		question,
		more,
		choices,
		isFinger = false,
	}: Asking & { readonly corner: number; readonly high: number; readonly isFinger?: boolean },
): readonly [asks: number, tells: number] {
	const { wide } = insideOn(size, from, corner);
	const takes = (count: number, within = wide): number =>
		Math.ceil((count * ANSWERS.letter * BREAKS) / Math.max(1, within));
	const [line, foot] = [ANSWERS.line, ANSWERS.foot].map((each) => each + (isFinger ? FINGER : 0)) as [number, number];
	let [high, at] = [ANSWERS.above + line + foot, 0];
	for (const { letters, isSuggested } of choices) {
		const beside = ANSWERS.beside + (isSuggested ? ANSWERS.hint : 0);
		const width = Math.min(wide, letters * ANSWERS.letter + beside);
		if (at > 0 && at + width > wide) {
			high += line;
			at = 0;
		}
		at += width + ANSWERS.apart;
		high += (takes(letters, wide - beside) - 1) * ANSWERS.more;
	}
	const room = Math.floor((has - high) / LINE);
	const [asks, tells] = [takes(question), takes(more)];
	if (asks > room) {
		return [0, 0];
	}
	return asks + tells > room ? [room, 0] : [room - tells, tells];
}

/** How wide a card is within its edges and how high all of it, as many times as its words are large. */
export function insideOn({ w, h }: Size, { zoom, letters }: Distance, corner: number) {
	const wide = (w * zoom) / letters;
	const { words } = lettersAt(wide);
	return {
		wide: (wide - (2 * edgeAt(corner, w, { zoom, letters })) / letters) / words,
		high: (h * zoom) / letters / words,
	};
}

/**
 * What stands beside a name: its sign and what is at its end, or its `sign` alone; or on a narrow card above it. How many lines it goes
 * on for at most, how high a line is for its size, and its sign with what is clear below that.
 */
const NAME = { beside: 44, sign: 24, above: 1.55, most: 2, high: 1.3 };
/** So much smaller a name may be for its longest word, and how wide the dots are that stand for the rest of one. */
const SMALLER = 0.86;
const DOTS = 0.9;
/** As many of the letters of `word` as have so much room, with dots for the others. */
function shortenedTo(room: number, word: string): string {
	if (wordWidth(word) <= room) {
		return word;
	}
	let at = DOTS;
	const letters = word.split("").findIndex((letter) => {
		at += widthOf(letter);
		return at > room;
	});
	return `${word.slice(0, letters)}…`;
}
/**
 * How `name` stands in `wide` with letters of `size`, with no word broken: they are a little smaller where its longest word has no
 * room (`by`), and what has none even so ends with dots.
 */
function inWords(name: string, size: number, wide: number): { readonly by: number; readonly said: string } {
	const words = name.split(" ");
	const by = Math.min(1, Math.max(SMALLER, wide / size / Math.max(...words.map(wordWidth))));
	return { by, said: words.map((word) => shortenedTo(wide / size / by, word)).join(" ") };
}
/** The same for the name of a card from how far one sees it, as `0.9 Timetables…`. `beside`: what stands beside it, in pixels. */
export function nameOn(
	{ w }: Size,
	{ zoom, letters }: Distance,
	{
		corner,
		name,
		how,
		holds = false,
	}: {
		readonly corner: number;
		readonly name: string;
		readonly how: "alone" | "below" | "beside" | "beside both";
		readonly holds?: boolean;
	},
): string {
	const [wide, edge] = [(w * zoom) / letters, edgeAt(corner, w, { zoom, letters }) / letters];
	const isBeside = how === "beside" || how === "beside both";
	const taken = isBeside ? NAME[how === "beside" ? "sign" : "beside"] : 0;
	const size = lettersAt(wide)[holds ? "holds" : "name"];
	const { by, said } = inWords(name, size, wide - (how === "alone" ? BRIEF.beside : 2) * edge - taken - RIM);
	return `${by.toFixed(2)} ${said}`;
}
/** In how many lines a name has room, `size` pixels large, in `wide`. */
const namedIn = (name: string, size: number, wide: number): number =>
	Math.min(NAME.most, wrapped(widthsOf(name), wide / size));
/** How high the sign on a narrow card is with what is clear below it, and a name of so many lines below that. */
const headAt = (wide: number, named: number): number => lettersAt(wide).name * (NAME.above + named * NAME.high);
/**
 * A name where there is room for no more than that: how high a line of it is for its size, how many it goes on for at most, what its
 * sign or its face takes above it, and what is clear below the last line, and on both sides of it as a part of an edge.
 */
const BRIEF = { high: 1.15, most: 3, sign: 1.2, face: 1.65, below: 2.5, beside: 1.5 };
/** What a card's own two edges take of its width. */
const RIM = 2;
/**
 * In how many lines a name has room there, below its `above`. 0: it goes beside that. Less than 0: in so many
 * without it, as it would be cut else and its sign `yields`, with nothing beside that.
 */
export function briefOn(
	{ w, h }: Size,
	{ zoom, letters }: Distance,
	{
		corner,
		name,
		above,
		yields = false,
	}: { readonly corner: number; readonly name: string; readonly above: "sign" | "face"; readonly yields?: boolean },
): number {
	const [wide, edge] = [(w * zoom) / letters, edgeAt(corner, w, { zoom, letters }) / letters];
	const size = lettersAt(wide).name;
	const room = ((h * zoom) / letters - edge - BRIEF.below) / size;
	const linesIn = (high: number): number => Math.min(BRIEF.most, Math.max(0, Math.floor(high / BRIEF.high)));
	const [below, alone] = [linesIn(room - BRIEF[above]), linesIn(room)];
	const needs = wrapped(widthsOf(name), (wide - BRIEF.beside * edge - RIM) / size);
	return yields && needs > below && alone > below ? -alone : below;
}
/** In how many lines a note's card says its name, and whether it has room for what the note begins with. */
export function noteOn(
	{ w, h }: Size,
	{ zoom, letters }: Distance,
	{ corner, name }: { readonly corner: number; readonly name: string },
): { readonly named: number; readonly begins: boolean } {
	const [wide, high] = [(w * zoom) / letters, (h * zoom) / letters];
	const inside = wide - (2 * edgeAt(corner, w, { zoom, letters })) / letters;
	return {
		named: namedIn(name, lettersAt(wide).name, inside - (wide < WIDE ? 0 : NAME.beside)),
		begins: wide >= WORDS.w && high >= WORDS.h,
	};
}

/** How much lower than its place a group lies on the grid: above it look out the edges of two more sheets (`groups/stack.tsx`). */
export const STACK = 24;
/**
 * How high a row is at least on a card that holds several, so that a name has air around it: an agent is seen by its face, too. And
 * from where on it has a line of words below that. How high it is at most is in the stylesheet.
 */
const ROW = { least: { notes: 30, agents: 22 }, wordy: 54 };
/** What is clear below a card's head and below the last row, as parts of an edge; and the line there with what is clear below that. */
const BELOW = { head: 0.75, last: 0.5, line: 6 };

/**
 * How far one face is from the next where a cell has those alone, how high a line of them is, how many lines there are, and what is
 * clear above.
 */
const FACES = { apart: 24, high: 22, lines: 2, below: 9 };
/** How many faces have room on a cell that has none for rows. */
export function facesOn({ w, h }: Size, { zoom, letters }: Distance, corner: number): number {
	const edges = 2 * edgeAt(corner, w, { zoom, letters });
	const [wide, high] = [(w * zoom - edges) / letters, (h * zoom - edges) / letters];
	const below = high - headAt((w * zoom) / letters, 1) - FACES.below;
	const lines = Math.min(FACES.lines, Math.max(0, Math.floor(below / FACES.high)));
	return lines * Math.floor(wide / FACES.apart);
}

/** What a card that holds several shows of them. */
export interface Rows {
	/** In how many lines its own name stands. */
	readonly named: number;
	readonly rows: number;
	/** Whether each has a line of words below its name. */
	readonly isWordy: boolean;
	/** Whether how many they are has room beside its name. */
	readonly isCounted: boolean;
}
const NO_ROWS: Rows = { named: NAME.most, rows: 0, isWordy: false, isCounted: true };

/**
 * How many of `many` rows a card shows, each whole and all as high. Where not all have room the last place says how many more there
 * are. `name`: its own, which comes before all of them, in two lines if it needs those; it stands below its sign where the card
 * `isNarrow`. There a cell shows all of its agents or none, as their faces have room. `corner`: the theme's own.
 */
export function rowsOn(
	{ w, h }: Size,
	{ zoom, letters }: Distance,
	{
		corner,
		many,
		name,
		of,
		isNarrow,
	}: {
		readonly corner: number;
		readonly many: number;
		readonly name: string;
		readonly of: "notes" | "agents";
		readonly isNarrow: boolean;
	},
): Rows {
	const wide = (w * zoom) / letters;
	// Larger than the grid has it, all of it goes with the card once it is as large as it gets.
	const by = Math.max(1, Math.min(zoom, wide / READ)) * letters;
	const edge = edgeAt(corner, w, { zoom, letters });
	const called = lettersAt(wide).holds * by;
	const within = (beside: number): number => w * zoom - 2 * edge - (isNarrow ? 0 : beside * by);
	const inLines = (beside: number): number => namedIn(name, called, within(beside));
	const longest = Math.max(...widthsOf(name)) * called;
	// How many notes it has gives way where the name needs that room, for a line less or its longest word: its rows say so, too.
	const isCounted = of === "agents" || (inLines(NAME.beside) === inLines(NAME.sign) && longest <= within(NAME.beside));
	const named = inLines(isCounted ? NAME.beside : NAME.sign);
	const head = called * ((isNarrow ? NAME.above : 0) + named * NAME.high) + BELOW.line * by;
	const front = (h - (of === "notes" ? STACK : 0)) * zoom;
	const room = (front - (1 + BELOW.head + BELOW.last) * edge - head) / by;
	const rows = shownOf(many, Math.floor(room / ROW.least[of]), { of, isNarrow });
	const each = room / (rows < many ? rows + 1 : rows);
	return rows === 0 ? NO_ROWS : { named, rows, isWordy: each >= ROW.wordy, isCounted };
}

/** How many of `many` are shown where `fit` have room. Never all but one: that one has the room of the count itself. */
function shownOf(
	many: number,
	fit: number,
	{ of, isNarrow }: { readonly of: "notes" | "agents"; readonly isNarrow: boolean },
): number {
	if (fit >= many) {
		return many;
	}
	if (isNarrow && of === "agents") {
		return 0;
	}
	return fit > 1 ? fit - 1 : 0;
}
