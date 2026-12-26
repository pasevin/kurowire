// When everything happens (beats.json), in seconds of the film. How many moments each list has is known from here on: the
// film is made for that many, and says so if there are others.

import SHEET from "./beats.json" with { type: "json" };

/** What happens at second `t`. */
export type Run = (t: number) => void;
/** So many moments, one after the other. */
type Moments<Length extends number, All extends readonly number[] = readonly []> = All["length"] extends Length
	? All
	: Moments<Length, readonly [...All, number]>;
const moments = <Length extends number>(length: Length, all: readonly number[]) => {
	if (all.length !== length) {
		throw new Error(`beats.json: ${all.length} moments where the film has ${length}.`);
	}
	return all as Moments<Length>;
};

/** When the small line of a title comes, when the large one, and when they go. */
export type When = Moments<3>;

export const BEATS = {
	...SHEET,
	/** The tests pass, one of them fails at first; it goes out in four stages, it is live, and thanks. */
	opening: { ...SHEET.opening, stages: moments(4, SHEET.opening.stages) },
	/** The way back over all of it; the days are counted down in between. */
	rewind: moments(2, SHEET.rewind),
	count: moments(2, SHEET.count),
	/** The tool opens; the prompt is written, in two goes, and sent. */
	typing: moments(2, SHEET.typing),
	twist: moments(2, SHEET.twist),
	/** What is said in the thread, until that is too long; then a new one at each of `threads`. */
	rows: moments(11, SHEET.rows),
	threads: moments(12, SHEET.threads),
	asks: moments(3, SHEET.asks),
	/** Who joins, what for, what each is given, and the answers. */
	crew: moments(4, SHEET.crew),
	roles: moments(4, SHEET.roles),
	tasks: moments(4, SHEET.tasks),
	answers: moments(4, SHEET.answers),
	/** Three worktrees: they leave, there is a commit on one of them (0, 1 or 2) each time, and they are home again. */
	branches: moments(3, SHEET.branches),
	commits: SHEET.commits.map((commit) => moments(2, commit)),
	merges: moments(3, SHEET.merges),
	/** One hard bug goes from hand to hand, and what was learned from it to where it is kept. */
	hops: moments(6, SHEET.hops),
	learned: moments(2, SHEET.learned),
	/** When each line of the notes is written, or done. */
	roadmap: moments(6, SHEET.roadmap),
	todo: moments(6, SHEET.todo),
	context: moments(8, SHEET.context),
	ideas: moments(11, SHEET.ideas),
	/** Everything stops, for as many days; and is back, one after the other. */
	days: moments(2, SHEET.days),
	back: moments(4, SHEET.back),
	pending: moments(2, SHEET.pending),
	next: moments(2, SHEET.next),
	/** Twelve worktrees at once; through the gates; and the light that goes home to each. */
	stamps: moments(12, SHEET.stamps),
	lateMerges: moments(12, SHEET.late_merges),
	gates: moments(2, SHEET.gates),
	gold: moments(12, SHEET.gold),
	/** The end: the wire is drawn and what was asked runs along it, a beat for each stroke. */
	wire: moments(2, SHEET.wire),
	strokes: moments(4, SHEET.strokes),
	titles: Object.fromEntries(Object.entries(SHEET.titles).map(([name, all]) => [name, moments(3, all)])) as Record<
		keyof typeof SHEET.titles,
		When
	>,
} as const;
