// The ticket shop of the film "Opening day" on one grid, laid out by hand: what belongs together stands together, each
// decision beside what it is about, and five things are being worked on.
import type { SessionId } from "@earendil-works/pi-roam/v1";
import { sure } from "../../../sure.ts";
import { between, type Camera, type Layer, outBy, shotsOf } from "../../promo/reel.ts";
import { later } from "../film.ts";
import {
	type Act,
	assign,
	awake,
	card,
	edits,
	holdsView,
	look,
	many,
	opened,
	prompt,
	put,
	type Stage,
	see,
	sh,
	uplink,
} from "../kit.ts";

type Spot = readonly [x: number, y: number, w?: number, h?: number];
/** Who is called something else here, or does something else. */
type Cast = Readonly<Record<string, readonly [name: string, role: string]>>;

/** The grid as it is laid out: everything on it is known by its name. */
class Layout {
	readonly #stage: Stage;
	/** How many seconds whoever is at work is at it: long enough to be filmed. */
	readonly #lasts: number;
	readonly #cast: Cast;
	readonly #ids = new Map<string, string>();

	constructor(stage: Stage, lasts: number, cast: Cast) {
		this.#stage = stage;
		this.#lasts = lasts;
		this.#cast = cast;
	}

	id = (name: string) => sure(this.#ids.get(name));
	/** What one works on, as a command that takes that long. */
	works = (name: string) => sh(`npm test -- ${name.toLowerCase().replaceAll(" ", "-")}:${this.#lasts}`);

	/** An agent. `asked`: what it was asked before the film, if anything; `script`: what it says and does. */
	async agent(
		name: string,
		role: string,
		[x, y, w = 380, h = 300]: Spot,
		asked: string,
		...script: readonly string[]
	): Promise<void> {
		const [called, as] = this.#cast[name] ?? [name, role];
		const id = await put(this.#stage, called, script, { role: as, operator: role === "Lead", x, y, w, h });
		this.#ids.set(name, id);
		if (asked !== "") {
			await prompt(this.#stage.w, id, asked);
		}
	}

	/** A cell, and who is in it: all of them at work. */
	async cell(
		name: string,
		hue: "green" | "violet" | "amber" | "teal",
		[x, y]: Spot,
		goal: string,
		...who: readonly (readonly [name: string, role: string])[]
	): Promise<void> {
		const spawner = this.id("Nova") as SessionId;
		const { id } = await edits(this.#stage, (edit, ctx) =>
			edit.makeCell({ name, hue, goal, members: [], spawner, x, y }, ctx),
		);
		this.#ids.set(name, id);
		for (const [each, role] of who) {
			const [called, as] = this.#cast[each] ?? [each, role];
			await put(this.#stage, called, [this.works(name), "Done."], { role: as, cell: id });
		}
	}

	/** A note. `linked`: seen by who has a line to it alone, not by everyone here. */
	async note(name: string, lines: string, [x, y, w = 380, h = 280]: Spot, linked = false): Promise<void> {
		const { id } = await edits(this.#stage, (edit, ctx) =>
			edit.addNote({ name, text: `# ${name}\n\n${lines}\n`, scope: linked ? "linked" : "grid" }, ctx),
		);
		await edits(this.#stage, (edit, ctx) => edit.place({ boxes: [{ id, x, y, w, h }] }, ctx));
		this.#ids.set(name, id);
	}
}

/** What the lead gives out in the film: these five are being worked on. */
const JOBS = [
	{ to: "Kaito", title: "Seats by keyboard", details: "The seat map has to work without a mouse." },
	{ to: "Orders", title: "Expire old holds", details: "Every minute, all of them." },
	{ to: "Juno", title: "Refunds", details: "One press, the whole order." },
	{ to: "Rehearsal", title: "40,000 buyers", details: "No seat may be sold twice." },
	{ to: "Launch page", title: "Seven languages", details: "Dates and prices, too." },
];

/** Who builds the seats, and beside them what the project knows: it is needed there most. */
async function seats(grid: Layout): Promise<void> {
	await grid.note(
		"Context",
		"- A seat is held for ten minutes\n- A payment may arrive twice\n- The database decides who gets a seat",
		[-1560, -960, 420, 290],
	);
	await grid.agent(
		"Kaito",
		"Builder",
		[-1020, -890, 420, 340],
		"Build the seat map.",
		"Done. A seat is held for ten minutes, then it is free again.",
		grid.works("Seats"),
		"Done.",
	);
	await grid.agent(
		"Iris",
		"Reviewer",
		[-1560, -560],
		"Review src/seats.",
		"One finding. A hold never expired. Kaito fixed it.",
	);
	await grid.agent(
		"Mika",
		"Designer",
		[-1060, -420, 380, 290],
		"Draw the seat map for a phone.",
		"Two fingers zoom, one tap takes a seat.",
	);
}

async function orders(grid: Layout): Promise<void> {
	await grid.cell(
		"Orders",
		"green",
		[-1600, 20],
		"Every order is written once.",
		["Suki", "Data"],
		["Rook", "Builder"],
		["Sable", "Reviewer"],
		["Orin", "Builder"],
	);
	await grid.note(
		"Tasks",
		"- [x] Seat map\n- [x] Checkout\n- [ ] Refunds\n- [ ] Seven languages",
		[-1090, 130, 430, 330],
	);
	await grid.agent(
		"Ash",
		"Analyst",
		[-1500, 560, 380, 280],
		"What sells first?",
		"The front rows, and row 14. Nobody knows why row 14.",
	);
}

/** Money, and whoever reads what touches it. */
async function money(grid: Layout): Promise<void> {
	await grid.agent(
		"Juno",
		"Builder",
		[720, -930, 420, 340],
		"Take the payments.",
		"A payment that arrives twice is counted once.",
		grid.works("Refunds"),
		"Done.",
	);
	await grid.agent(
		"Vera",
		"Security",
		[1280, -980, 390, 300],
		"Read whatever touches card data.",
		"No card number is ever stored.",
	);
	await grid.note(
		"Ideas",
		"- Refund the whole order in one press\n- A waitlist for nights that are sold out\n- Tickets as a present",
		[1330, -560, 390, 280],
		true,
	);
	await grid.agent(
		"Quill",
		"Writer",
		[700, -450, 390, 290],
		"Write what a buyer reads.",
		"Nine words for a receipt, and no exclamation mark.",
	);
}

/** What opening day needs: a rehearsal, somebody who looks after the shop, and a page that says so. */
async function opening(grid: Layout): Promise<void> {
	await grid.cell(
		"Rehearsal",
		"amber",
		[620, 0],
		"40,000 buyers, no seat sold twice.",
		["Dex", "Tester"],
		["Haru", "Tester"],
		["Zuri", "Tester"],
		["Bram", "Data"],
		["Echo", "Tester"],
	);
	await grid.agent(
		"Wren",
		"Watch",
		[1160, -130, 390, 300],
		"Look at the shop every night.",
		"42 nights without a double sale.",
	);
	await grid.cell(
		"Launch page",
		"violet",
		[1100, 330],
		"Make somebody want to go to a concert.",
		["Lyra", "Designer"],
		["Onyx", "Writer"],
		["Milo", "Builder"],
	);
}

/** Who reaches whom. */
const LINKS = [
	["Nova", "Kaito"],
	["Kaito", "Context"],
	["Kaito", "Iris"],
	["Kaito", "Mika"],
	["Nova", "Orders"],
	["Orders", "Tasks"],
	["Orders", "Ash"],
	["Nova", "Roadmap"],
	["Nova", "Juno"],
	["Juno", "Vera"],
	["Vera", "Ideas"],
	["Juno", "Quill"],
	["Nova", "Rehearsal"],
	["Rehearsal", "Wren"],
	["Nova", "Launch page"],
] as const;

/** Whoever has answered before the film. */
const ANSWERED = ["Kaito", "Iris", "Mika", "Ash", "Juno", "Vera", "Quill", "Wren"];
/** What was answered before is no news any more: the grid keeps what one has seen by agent. */
async function allSeen({ w, page }: Stage, grid: Layout): Promise<void> {
	const answered = new Set(ANSWERED.map(grid.id));
	for (const { id } of await w.agents()) {
		for (let tries = 0; tries < 100 && answered.has(id) && (await w.said(id)).length < 2; tries++) {
			await later(80);
		}
		await page.browser.evaluate(`localStorage.setItem("pasevin.kurowire.seen.${id}", "${Date.now() + 5000}")`);
	}
}

/** Lays all of it out and sets it to work. Then `act`, which begins up close on Nova, in the middle of it. */
const mapped =
	(act: Act, { lasts = 40, cast = {} }: { readonly lasts?: number; readonly cast?: Cast } = {}): Act =>
	async (stage) => {
		const grid = new Layout(stage, lasts, cast);
		await grid.agent(
			"Nova",
			"Lead",
			[-170, -150, 460, 430],
			"",
			assign(JOBS),
			"Five are on it. Opening day is on Tuesday.",
		);
		await seats(grid);
		await orders(grid);
		await grid.note(
			"Roadmap",
			"1. Rehearse with 40,000 buyers\n2. Ship\n3. Watch the first hour",
			[-190, 480, 460, 320],
		);
		await money(grid);
		await opening(grid);
		await uplink(stage, ...LINKS.map(([a, b]) => [grid.id(a), grid.id(b)] as const));
		await awake(stage);
		await allSeen(stage, grid);
		await prompt(stage.w, grid.id("Nova") as SessionId, "Get the shop ready for opening day.");
		await see(stage, `${many("svg g[data-flowing]")} >= 5`);
		// The view goes out around Nova.
		await look(stage, 60 - 648 / 1.62, 65 - 394 / 1.62, 1.62);
		stage.film.at = { x: 648, y: 394 };
		await opened(stage, 1);
		await later(700);
		await act(stage);
	};

export const SHOP: Readonly<Record<string, Act>> = {
	/** A project as somebody laid it out: from one message to all of it, and a note moved to where it belongs. For the site. */
	map: mapped(({ film }) =>
		film.record("map", async () => {
			await later(1100);
			await film.zoom(0.2, 3000);
			await film.hideCursor();
			await later(2700);
			await film.still("still-map");
			// The ideas go to who is working on one of them, and their line comes along.
			const [from, juno] = [await film.middle(card("Ideas")), await film.middle(card("Juno"))];
			await film.move({ x: from.x + 90, y: from.y + 130 }, 700);
			await film.drag(
				from,
				[
					{ x: from.x - 40, y: from.y - 30 },
					{ x: juno.x - 164, y: juno.y - 8 },
				],
				900,
				90,
			);
			await film.hideCursor();
			await later(1900);
		}),
	),
	/** The same for the film (promo/reel.ts): from close by and from afar, so that the one can become the other. */
	"launch-zoom": mapped(
		async (stage) => {
			const { film, page } = stage;
			// To look at it before it is taken: only every so many pictures.
			const every = Number(process.env.STUDIO_EVERY ?? 1);
			await film.hideCursor();
			await holdsView(stage);
			// All of it, a little to the left: the map of it in the corner covers nothing.
			const [zoom, across, down] = [0.3, 626, 350];
			const from = (await page.browser.evaluate("studioView.now()")) as Camera;
			const to: Camera = { x: 60 - across / zoom, y: -70 - down / zoom, zoom };
			for (const layer of ["near", "far"] as const satisfies readonly Layer[]) {
				const shots = shotsOf(layer).filter((_, n) => n % every === 0);
				await page.browser.evaluate(`studioView.at(${JSON.stringify(to)}, "${layer}")`);
				if (layer === "near") {
					await see(stage, "studioView.shown()");
				}
				await later(2500);
				await film.exactly(
					`launch-zoom-${layer}`,
					shots.map(({ t }) => t),
					(n) => `studioView.at(${JSON.stringify(between(from, to, outBy(sure(shots[n]).t)))}, "${layer}")`,
				);
			}
		},
		{
			// As long as it takes to picture it.
			lasts: 7200,
			// Who the film has told what they are for.
			cast: {
				Kaito: ["Kaito", "Booking engineer"],
				Iris: ["Iris", "Bug hunter"],
				Mika: ["Suki", "Seat map artist"],
				Suki: ["Mika", "Data"],
				Dex: ["Dex", "Load tester"],
			},
		},
	),
};
