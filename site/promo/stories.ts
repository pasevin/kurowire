// What each film tells, on the same grid and the same beats. film.ts draws it; beats.json says when. Everybody and
// everything in them is made up. The words over the pictures tell what happened in this one project, one day after the
// other: a story, so nobody takes it for the way it has to be done.
import type { Chat } from "./thread.ts";

export type Title = {
	readonly words: string;
	readonly a: number;
	readonly b: number;
	/** `side`: left of the app's own picture. `chat`: on the paper beside the thread. */
	readonly where?: "side" | "shell" | "chat";
	/** Its seconds are the aside's. */
	readonly aside?: true;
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
	/** It fills the picture, with its words over its foot. */
	readonly full?: true;
};
export type Story = {
	readonly goal: string;
	/** The same project as one thread. */
	readonly chat: Chat;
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
/** Out from one card until all of it is there. */
const zoom = { start: 0.55, speed: 2.6, look: [0.5, 0.5], at: [960, 540], near: [1.03, 1], full: true } as const;
const again = { start: 0.55, speed: 1.4, look: [0.455, 0.45], at: [1_400, 530], near: [0.71, 0.74] } as const;

const titles = (own: {
	/** Day 47, and who was on it. */
	readonly problem: string;
	readonly nightly: string;
	/** What one sees in the third of the app's own pictures. */
	readonly third: Pick<Title, "words" | "where">;
	readonly end: readonly Title[];
}): readonly Title[] => [
	{ words: "It started with<br>one sentence.", a: 4.25, b: 7.6 },
	{
		words: "In a chat,<br>it would have been<br>one long thread.",
		a: 0.2,
		b: 6.6,
		where: "chat",
		aside: true,
		quick: true,
	},
	{ words: "We had<br>an infinite grid.", a: 6.45, b: 8.4, aside: true },
	{ words: "An operator spawned<br>four agents.", a: 8.6, b: 11.75 },
	{ words: "They gave<br>each other tasks.", a: 12, b: 14.4 },
	{ words: "Every answer came back<br>to whoever asked.", a: 15.5, b: 18 },
	{ words: "Three features grew<br>in three git worktrees.", a: 18.4, b: 22.4 },
	{ words: "The tests passed.<br>We merged all three.", a: 22.9, b: 25.8 },
	{ words: own.problem, a: 26.6, b: 30.4 },
	{ words: "We pinned the decision<br>right beside it.", a: 31.9, b: 34.8 },
	{ words: "Weeks went by.", a: 35.3, b: 37.8 },
	{ words: own.nightly, a: 38.2, b: 42.4 },
	{ words: "The server restarted.", a: 45.05, b: 46, where: "shell", quick: true },
	{ words: "The work went on.", a: 46.5, b: 48, quick: true },
	{ words: "We stepped in<br>when it<br>mattered.", a: 48.08, b: 50, where: "side", quick: true },
	{ words: "We drew lines<br>where we<br>needed them.", a: 50.08, b: 52, where: "side", quick: true },
	{ ...own.third, a: 52.08, b: 54, quick: true },
	{ words: "We saved<br>the crew for<br>next time.", a: 54.08, b: 56, where: "side", quick: true },
	{ words: "In August, twelve more<br>grew side by side.", a: 56.5, b: 59.9 },
	...own.end,
];

/** Billing leaves a monolith; the film starts on the day its old code is deleted. */
const DAYS_184: Story = {
	goal: "Move billing out of the monolith. No downtime.",
	chat: {
		name: "Billing",
		rows: [
			["me", "Move billing out of the monolith. No downtime."],
			["ai", "Here is a plan in 14 steps."],
			["me", "Start with the invoices."],
			["ai", "Here they are. 340 lines."],
			["me", "Tax is rounded twice."],
			["ai", "You’re right. Fixed."],
			["day", "Day 2"],
			["me", "Now the ledger."],
			["ai", "Done. 212 lines."],
			["me", "The invoices are broken again."],
			["ai", "You’re right. Fixed."],
			["day", "Day 9"],
			["me", "Can you do both at the same time?"],
			["ai", "One after the other."],
			["me", "A webhook came in twice."],
			["ai", "You’re right. It is handled now."],
			["me", "What were we doing before that?"],
			["ai", "Several things."],
			["day", "Day 17"],
			["me", "Run last year against both."],
			["ai", "That will take a while. I can’t do anything else until then."],
		],
		ask: ["Where did we decide how to round?", "Further up.", "How far up?", "4,112 messages."],
	},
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
	titles: titles({
		problem: "On day 47, four agents<br>chased one cent.",
		nightly: "Every night, a daemon<br>checked the totals.",
		third: { words: "We set<br>how far they<br>could go.", where: "side" },
		end: [
			{ words: "On day 184,<br>the old code was gone.", a: 60.1, b: 62 },
			{ words: "Six months of work,<br>all in one view.", a: 62.2, b: 64, quick: true },
		],
	}),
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
	chat: {
		name: "Ticket shop",
		rows: [
			["me", "Build a ticket shop that survives opening day."],
			["ai", "Here is a plan in 14 steps."],
			["me", "Start with the seat map."],
			["ai", "Here it is. 340 lines."],
			["me", "A hold never expires."],
			["ai", "You’re right. Fixed."],
			["day", "Day 2"],
			["me", "Now the orders."],
			["ai", "Done. 212 lines."],
			["me", "The seat map is broken again."],
			["ai", "You’re right. Fixed."],
			["day", "Day 9"],
			["me", "Can you do both at the same time?"],
			["ai", "One after the other."],
			["me", "A payment came in twice."],
			["ai", "You’re right. It is handled now."],
			["me", "What were we doing before that?"],
			["ai", "Several things."],
			["day", "Day 17"],
			["me", "Try it with 10,000 buyers."],
			["ai", "That will take a while. I can’t do anything else until then."],
		],
		ask: ["Where did we decide how long a seat is held?", "Further up.", "How far up?", "4,112 messages."],
	},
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
	titles: titles({
		problem: "On day 47, four agents<br>chased one bug.",
		nightly: "Every night, a daemon<br>rehearsed opening day.",
		third: { words: "We zoomed out<br>and saw all of it." },
		end: [
			{ words: "On day 184,<br>every test passed.", a: 60.1, b: 61.3 },
			{ words: "Six months of work,<br>all in one view.", a: 62.85, b: 64.2, quick: true, clear: true },
			{ words: "Thank you,<br>everyone.", a: 64.25, b: 66, quick: true, clear: true },
		],
	}),
	shots: [
		{ film: "launch-steer", ...steer, start: 0.85, speed: 1.75 },
		{ film: "launch-wire", ...wire },
		{ film: "launch-zoom", ...zoom },
		{ film: "launch-again", ...again },
	],
};

export const STORIES = { "opening-day": OPENING_DAY, "184-days": DAYS_184 } as const;
export type StoryName = keyof typeof STORIES;
