// What is said in the chat that comes apart, and what becomes of it on the grid: the ticket shop of the film, as one would
// have typed it. Most of it has a place of its own.

/** The one who leads, an agent, one at work, a note, or the agents of a cell, by its colour. */
export type Kind = "lead" | "agent" | "busy" | "note" | "green" | "amber" | "violet";
/** Where a card stands and how large it is, in the grid's own units. */
export type Spot = readonly [x: number, y: number, w: number, h: number];
/** What becomes of a message: who or what it is on the grid, and where; `slim`: where on a narrow screen. */
export interface Place {
	readonly name: string;
	readonly under: string;
	readonly kind: Kind;
	readonly at: Spot;
	readonly slim: Spot | undefined;
}
/** A message; `me`: the person's own. */
export interface Row {
	readonly me: boolean;
	readonly words: string;
	readonly place: Place | undefined;
}
const me = (words: string, place?: Place): Row => ({ me: true, words, place });
const it = (words: string, place?: Place): Row => ({ me: false, words, place });
const as = (name: string, under: string, kind: Kind, at: Spot, slim?: Spot): Place => ({ name, under, kind, at, slim });

export const ROWS: readonly Row[] = [
	me(
		"Build a ticket shop that survives opening day.",
		as("Nova", "Lead", "lead", [-170, -150, 460, 400], [-210, -110, 420, 300]),
	),
	it("On it. Postgres, a seat map, and Stripe at the checkout."),
	me("Start with the seat map."),
	it("Here it is. 340 lines.", as("Kaito", "Builder", "busy", [-1020, -890, 420, 320], [-600, -620, 400, 270])),
	me("Hold a seat for ten minutes.", as("Context", "", "note", [-1560, -960, 420, 290], [-600, -1010, 400, 270])),
	it("Race condition in holdSeat(). Fixed."),
	it("One finding: a hold never expired.", as("Iris", "Reviewer", "agent", [-1560, -560, 380, 280])),
	me("How does it look on a phone?", as("Mika", "Designer", "agent", [-1060, -440, 380, 280])),
	me("Now the orders.", as("Orders", "4 agents", "green", [-1600, 20, 350, 330], [-600, 330, 400, 270])),
	it("Done. 212 lines."),
	me("CI is red."),
	it("Stripe sends the webhook twice."),
	me("What is still open?", as("Tasks", "", "note", [-1090, 130, 430, 320], [-600, 730, 400, 270])),
	it("The front rows sell first.", as("Ash", "Analyst", "agent", [-1500, 560, 380, 280])),
	me("Can you do both at the same time?"),
	it("One after the other."),
	me("How long do we hold a seat? We decided that on day 3."),
	it("I can’t see that in this thread."),
	it("Payments work.", as("Juno", "Builder", "busy", [720, -930, 420, 320], [200, -620, 400, 270])),
	me("Do we store any card number?", as("Vera", "Security", "agent", [1280, -980, 390, 290])),
	me("What about tickets as a present?", as("Ideas", "", "note", [1330, -560, 390, 280], [200, -1010, 400, 270])),
	me("Say it in nine words.", as("Quill", "Writer", "agent", [700, -450, 390, 280])),
	me("Try it with 40,000 buyers.", as("Rehearsal", "5 agents", "amber", [620, 0, 350, 340], [200, 330, 400, 270])),
	it("I can’t do anything else until then."),
	me("Look at it every night.", as("Wren", "Watch", "agent", [1160, -130, 390, 280])),
	me("Rebase it onto main first."),
	me("We need a launch page.", as("Launch page", "3 agents", "violet", [1100, 330, 350, 300])),
	it("This thread is getting long."),
	me("What is left before opening day?", as("Roadmap", "", "note", [-190, 480, 460, 300], [200, 730, 400, 270])),
];
/** What is asked in here was said in another chat: the row that asks. */
export const ASKED = ROWS.findIndex(({ words }) => words.startsWith("How long do we hold"));

/** The chat it began with. */
export const FIRST = "Build a ticket shop";
/** Those after it, the newest first, as in the film: each new one goes on top. */
export const THREADS = [
	"Which migration?",
	"Merge conflict",
	"CI is red, again",
	"Double booking (3)",
	"Slow checkout",
	"Refunds",
	"CI is red",
	"Continue: payments",
	"Double booking (2)",
	"Stripe webhooks",
	"Double booking",
	"Seat holds",
] as const;

/** `live`: there is work on it; `only`: the one kind of screen it is on. */
interface Link {
	readonly from: string;
	readonly to: string;
	readonly live?: true;
	readonly only?: "wide" | "slim";
}
/** Who reaches whom on the grid, by the names above. */
export const LINKS: readonly Link[] = [
	{ from: "Nova", to: "Kaito", live: true },
	{ from: "Kaito", to: "Context" },
	{ from: "Kaito", to: "Iris" },
	{ from: "Kaito", to: "Mika" },
	{ from: "Nova", to: "Orders", live: true },
	{ from: "Orders", to: "Tasks" },
	{ from: "Orders", to: "Ash" },
	{ from: "Nova", to: "Roadmap", only: "wide" },
	{ from: "Rehearsal", to: "Roadmap", only: "slim" },
	{ from: "Nova", to: "Juno", live: true },
	{ from: "Juno", to: "Vera" },
	{ from: "Vera", to: "Ideas" },
	{ from: "Juno", to: "Quill" },
	{ from: "Nova", to: "Rehearsal", live: true },
	{ from: "Rehearsal", to: "Wren" },
	{ from: "Nova", to: "Launch page", live: true },
];
