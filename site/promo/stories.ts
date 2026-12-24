// What each film tells, on the same grid and the same beats. film.ts draws it; beats.json says when. Everybody and
// everything in them is made up.

export type Title = {
	readonly words: string;
	readonly a: number;
	readonly b: number;
	/** `side`: left of the app's own picture. */
	readonly where?: "side" | "shell";
	/** It goes with a cut. */
	readonly quick?: true;
	/** What is behind it is to be seen as well. */
	readonly clear?: true;
};
/** One of the first four: what they are asked, what they run, and what they say to it. */
type Taker = {
	readonly title: string;
	readonly ask: string;
	readonly tool: string;
	readonly took: string;
	readonly diff?: readonly [string, string];
	readonly says: string;
};
export type Shot = {
	readonly film: string;
	/** Where the film starts, in its own seconds, and how fast it runs. */
	readonly start: number;
	readonly speed: number;
	/** What one looks at, in parts of the picture; where on the screen that is, and how large it is there. */
	readonly look: readonly [number, number];
	readonly at: readonly [number, number];
	readonly near: readonly [number, number];
};
export type Story = {
	readonly goal: string;
	/** What the operator is at once the first answers are back, and what it says then. */
	readonly about: string;
	readonly next: string;
	/** Kaito builds, Iris reviews, Suki has the data, Dex tests. */
	readonly crew: readonly [Taker, Taker, Taker, Taker];
	readonly sectors: readonly {
		readonly name: string;
		readonly who: string;
		readonly role: string;
		readonly job: string;
	}[];
	readonly issue: { readonly words: string; readonly code: string };
	readonly cell: {
		readonly name: string;
		readonly jobs: readonly [string, string, string, string];
		readonly found: string;
	};
	readonly decided: readonly (readonly [string, string])[];
	readonly nightly: { readonly name: string; readonly without: string };
	/** What goes on when the server is back: the operator, and who works for it. */
	readonly pending: {
		readonly goal: string;
		readonly waits: string;
		readonly name: string;
		readonly role: string;
		readonly ask: string;
		readonly tool: string;
		readonly took: string;
		readonly says: string;
		readonly title: string;
	};
	/** A dozen more, one side of main and the other. */
	readonly more: readonly [readonly string[], readonly string[]];
	readonly titles: readonly Title[];
	readonly shots: readonly Shot[];
};

/** The app's own pictures: how each is framed, whatever story it tells. */
const steer = { start: 0.95, speed: 1.85, look: [0.76, 0.5], at: [1_380, 548], near: [1.08, 1.15] } as const;
const wire = { start: 0.6, speed: 2.15, look: [0.55, 0.5], at: [1_385, 540], near: [0.8, 0.83] } as const;
const limits = { start: 0.6, speed: 2.15, look: [0.4725, 0.36], at: [1_390, 510], near: [1.22, 1.29] } as const;
const again = { start: 0.55, speed: 1.4, look: [0.455, 0.45], at: [1_400, 530], near: [0.71, 0.74] } as const;

const SHARED = {
	begin: [
		{ words: "It started with<br>one sentence.", a: 4.25, b: 7.6 },
		{ words: "An operator can<br>spawn agents.", a: 8.6, b: 11.75 },
		{ words: "Agents can give<br>each other tasks.", a: 12, b: 14.4 },
		{ words: "Every answer goes back<br>to whoever asked.", a: 15.5, b: 18 },
		{ words: "A feature can have<br>its own git worktree.", a: 18.4, b: 22.4 },
		{ words: "You decide<br>what gets merged.", a: 22.9, b: 25.8 },
		{ words: "In a cell, everyone<br>can talk to everyone.", a: 26.6, b: 30.4 },
		{ words: "A note can keep<br>what was decided.", a: 31.9, b: 34.8 },
	],
	app: [
		{ words: "The server restarts.", a: 45.05, b: 46, where: "shell", quick: true },
		{ words: "The work goes on.", a: 46.5, b: 48, quick: true },
		{ words: "Step in<br>at any time.", a: 48.08, b: 50, where: "side", quick: true },
		{ words: "Connect<br>agents by<br>hand, too.", a: 50.08, b: 52, where: "side", quick: true },
		{ words: "Set how<br>far agents<br>may go.", a: 52.08, b: 54, where: "side", quick: true },
		{ words: "Save a crew.<br>Use it again.", a: 54.08, b: 56, where: "side", quick: true },
		{ words: "These are just tools.<br>Use them your way.", a: 56.5, b: 59.9 },
	],
} as const satisfies Record<string, readonly Title[]>;

/** Billing leaves a monolith; the film starts on the day its old code is deleted. */
const DAYS_184: Story = {
	goal: "Move billing out of the monolith. No downtime.",
	about: "Billing",
	next: "Invoices run on their own. The ledger is next.",
	crew: [
		{
			title: "Extract invoices",
			ask: "Extract the invoices from the monolith.",
			tool: "npm test -- invoices",
			took: "8s",
			diff: ["- total: number", "+ total: Cents"],
			says: "Done. 118 tests pass.",
		},
		{
			title: "Review",
			ask: "Review src/invoices.",
			tool: "git diff main --stat",
			took: "1s",
			says: "One finding. Tax was rounded twice. Kaito fixed it.",
		},
		{
			title: "Copy the ledger",
			ask: "Copy the ledger while it is in use.",
			tool: "copy ledger --follow",
			took: "41m",
			says: "38 GB copied. Both sides agree.",
		},
		{
			title: "Replay 2025",
			ask: "Replay last year against both.",
			tool: "npm test -- replay:2025",
			took: "12m",
			says: "1.2 million events. The same totals.",
		},
	],
	sectors: [
		{ name: "invoices", who: "Kaito", role: "Builder", job: "PDFs, numbers and credit notes" },
		{ name: "ledger", who: "Suki", role: "Data", job: "Double entry, one row per event" },
		{ name: "webhooks", who: "Juno", role: "Builder", job: "Retries without charging twice" },
	],
	issue: { words: "3 of 41,882 invoices<br>are off by one cent.", code: "old  1,204.63\nnew  1,204.62" },
	cell: {
		name: "Off by one cent",
		jobs: [
			"All three end in half a cent",
			"Find every such invoice",
			"Read both rounding rules",
			"Write down what we decide",
		],
		found: "Old code rounds half up. New code rounds half to even.",
	},
	decided: [
		["Day 3", "Money is stored in cents."],
		["Day 17", "A webhook may arrive twice."],
		["Day 47", "Round half to even."],
		["Day 52", "Each service has its own tables."],
	],
	nightly: { name: "Check the totals", without: "nights without a difference." },
	pending: {
		goal: "Copy July, then switch it over.",
		waits: "Suki copies July. I switch over when both sides agree.",
		name: "Suki",
		role: "Data",
		ask: "Copy July.",
		tool: "copy ledger --month 7",
		took: "3h",
		says: "July is copied. Both sides agree.",
		title: "Copy July",
	},
	more: [
		["payments", "tax", "refunds", "dunning", "payouts", "receipts"],
		["credits", "coupons", "exports", "currency", "disputes", "audit"],
	],
	titles: [
		...SHARED.begin,
		{ words: "A project like this<br>takes months.", a: 35.3, b: 37.8 },
		{ words: "A daemon can check it<br>every night.", a: 38.2, b: 42.4 },
		...SHARED.app,
		{ words: "Day 184.<br>The old code is gone.", a: 60.1, b: 62 },
		{ words: "Six months of work<br>on one grid.", a: 62.2, b: 64, quick: true },
	],
	shots: [
		{ film: "promo-steer", ...steer },
		{ film: "promo-wire", ...wire },
		{ film: "promo-limits", ...limits },
		{ film: "promo-again", ...again },
	],
};

/** A ticket shop is built; the film starts on the day it goes live. */
const OPENING_DAY: Story = {
	goal: "Build a ticket shop that survives opening day.",
	about: "Ticket shop",
	next: "The seat map works. Checkout is next.",
	crew: [
		{
			title: "Seat map",
			ask: "Build the seat map.",
			tool: "npm test -- seats",
			took: "8s",
			diff: ["- seat.sold = true", "+ seat.hold(10 * minutes)"],
			says: "Done. 118 tests pass.",
		},
		{
			title: "Review",
			ask: "Review src/seats.",
			tool: "git diff main --stat",
			took: "1s",
			says: "One finding. A hold never expired. Kaito fixed it.",
		},
		{
			title: "Seats and orders",
			ask: "Model the seats, holds and orders.",
			tool: "npm run migrate",
			took: "4s",
			says: "2,304 seats, one row each.",
		},
		{
			title: "10,000 buyers",
			ask: "Buy every seat at the same time.",
			tool: "npm test -- buyers:10000",
			took: "12m",
			says: "10,000 buyers. No seat sold twice.",
		},
	],
	sectors: [
		{ name: "checkout", who: "Kaito", role: "Builder", job: "Cart, address and receipt" },
		{ name: "orders", who: "Suki", role: "Data", job: "Holds that expire by themselves" },
		{ name: "payments", who: "Juno", role: "Builder", job: "Retries without charging twice" },
	],
	issue: { words: "Seat 14C was<br>sold twice.", code: "02:04:07.318  buyer 8114\n02:04:07.318  buyer 8209" },
	cell: {
		name: "Sold twice",
		jobs: [
			"Two buyers, the same millisecond",
			"Find every such seat",
			"Read how a seat is held",
			"Write down what we decide",
		],
		found: "Both read the seat as free. Now the database decides.",
	},
	decided: [
		["Day 3", "A seat is held for ten minutes."],
		["Day 17", "A payment may arrive twice."],
		["Day 47", "The database decides who gets a seat."],
		["Day 52", "Nothing ships without a test."],
	],
	nightly: { name: "Rehearse opening day", without: "nights without a double sale." },
	pending: {
		goal: "Rehearse with 40,000 buyers, then ship.",
		waits: "Dex runs it. I ship when no seat is sold twice.",
		name: "Dex",
		role: "Tester",
		ask: "Rehearse with 40,000 buyers.",
		tool: "npm test -- buyers:40000",
		took: "3h",
		says: "40,000 buyers. No seat sold twice.",
		title: "Rehearsal",
	},
	more: [
		["refunds", "waitlist", "search", "emails", "accounts", "reports"],
		["discounts", "transfers", "scanner", "reminders", "languages", "invoices"],
	],
	titles: [
		...SHARED.begin,
		{ words: "A product like this<br>takes months.", a: 35.3, b: 37.8 },
		{ words: "A daemon can test it<br>every night.", a: 38.2, b: 42.4 },
		...SHARED.app,
		{ words: "Day 184.<br>Every test passes.", a: 60.1, b: 61.3 },
		{ words: "Six months of work<br>on one grid.", a: 62.85, b: 64.2, quick: true, clear: true },
		{ words: "Thank you,<br>everyone.", a: 64.25, b: 66, quick: true, clear: true },
	],
	shots: [
		{ film: "launch-steer", ...steer, start: 0.85, speed: 1.75 },
		{ film: "launch-wire", ...wire },
		{ film: "promo-limits", ...limits },
		{ film: "launch-again", ...again },
	],
};

export const STORIES = { "opening-day": OPENING_DAY, "184-days": DAYS_184 } as const;
export type StoryName = keyof typeof STORIES;
