// What the sidebar's folders know of each other, outside React's tree: where each grid's row stands, what each holds,
// and the agent a person asked to be shown. A grid's row (its icon, its end) and the folder below it are drawn in
// different places of Pi's sidebar, so they meet here.

import type { ThingId } from "@earendil-works/pi-roam/v1";
import type { RailRow } from "@earendil-works/pi-roam/v1/web/coding";
import type { SessionStatus } from "@earendil-works/pi-roam/v1/web/sessions";
import { keyOf } from "./kept.ts";
import { sorted } from "./lists.ts";
import type { Agent, Cell, Sector } from "./shapes.ts";

export type GridRow = Extract<RailRow, { readonly kind: "thing" }>;

/** A grid's row in the sidebar's tree: the list item it stands in, which its folder opens in. */
export interface Place {
	readonly key: number;
	readonly item: HTMLElement;
	readonly row: GridRow;
}

/** What a grid's row says of its folder. */
export interface Facts {
	readonly agents: ReadonlySet<string>;
	/** Its notes, and the card each has. */
	readonly pins: ReadonlyMap<string, string>;
	/** What of the tree's own rows the folder lists in their place. */
	readonly listed: ReadonlySet<string>;
	/** What most needs a look among its agents. */
	readonly status: SessionStatus;
}

/** What the sidebar asks a grid for: a card or a cell shown, a sector, or a new agent or note there. */
export interface Ask {
	readonly grid: ThingId;
	readonly at: number;
	readonly card?: string;
	readonly sector?: string;
	readonly cell?: string;
	readonly add?: "agent" | "note";
}
/** How long an ask stands while its grid is opened. */
const ASKED_FOR = 10_000;

/** What asks for a look first. */
const URGENCY: readonly SessionStatus[] = ["failed", "working", "unread", "idle"];

/** The status that stands for all of `statuses`. */
export const mostUrgent = (statuses: readonly SessionStatus[]): SessionStatus =>
	URGENCY.find((each) => statuses.includes(each)) ?? "idle";

/** What a folder listed when it was last drawn, at the place `at`. */
interface Kept {
	readonly at: string;
	readonly ids: readonly string[];
}

const KEPT = keyOf("folders");

class Folders {
	readonly #listeners = new Set<() => void>();
	readonly #places = new Map<HTMLElement, Place>();
	readonly #facts = new Map<string, Facts>();
	/** Each grid's last listing, so its agents don't stand loose for a moment while the page reads the grid. */
	readonly #kept = new Map<string, Kept>(remembered());
	#keys = 0;
	places: readonly Place[] = [];
	/** Every id a folder lists, or did when it was last there; one value while they stay. */
	listed: readonly string[] = [];
	/** The places with a grid that is only remembered: one that never comes is forgotten (`forget`). */
	awaited: readonly string[] = [];
	/** What a person asked a grid for from the sidebar, until that grid did it. */
	asked: Ask | undefined;
	/** The grid on the page and the cards selected on it. */
	chosen: { readonly grid: string; readonly ids: ReadonlySet<string> } | undefined;

	constructor() {
		this.#told();
	}

	readonly subscribe = (listener: () => void): (() => void) => {
		this.#listeners.add(listener);
		return () => this.#listeners.delete(listener);
	};

	/** Grid row `row` stands in `item`, until the returned call. */
	put(item: HTMLElement, row: GridRow): () => void {
		this.#keys += 1;
		this.#places.set(item, { key: this.#places.get(item)?.key ?? this.#keys, item, row });
		this.#placed();
		item.setAttribute("data-kurowire-holds", "");
		const list = item.closest("[data-coding-level]");
		return () => {
			this.#places.delete(item);
			this.#placed();
			item.removeAttribute("data-kurowire-holds");
			// The list is still there once the page is drawn, without the row: the grid is gone, not its place folded.
			queueMicrotask(() => {
				if (list?.isConnected !== true || this.places.some((each) => each.row.thing === row.thing)) {
					return;
				}
				this.#facts.delete(row.thing);
				this.#kept.delete(row.thing);
				this.#told();
			});
		};
	}

	factsOf(grid: string): Facts | undefined {
		return this.#facts.get(grid);
	}

	/** The folder of the grid in `row` holds `facts`, until the next call or `leave`. */
	tellFacts({ thing, workspace }: GridRow, facts: Facts): void {
		this.#facts.set(thing, facts);
		this.#kept.set(thing, { at: workspace, ids: [...facts.listed] });
		this.#told();
	}

	/** Grid `grid`'s folder is no longer drawn. */
	leave(grid: string): void {
		this.#facts.delete(grid);
		this.#told();
	}

	/** Lets go of the grids remembered at `workspace` that aren't there: what they held is listed as anything else. */
	forget(workspace: string): void {
		for (const [grid, { at }] of this.#kept) {
			if (at === workspace && !this.#facts.has(grid)) {
				this.#kept.delete(grid);
			}
		}
		this.#told();
	}

	/** The grid that shows session or note `id`, by the rows the sidebar shows, and its card there. */
	cardOf(id: string): { readonly grid: GridRow; readonly card: string } | undefined {
		for (const { row } of this.places) {
			const facts = this.#facts.get(row.thing);
			const card = facts?.agents.has(id) === true ? id : facts?.pins.get(id);
			if (card !== undefined) {
				return { grid: row, card };
			}
		}
		return undefined;
	}

	/** Asks a grid for something: at once where it is on the page, else as soon as it is. */
	ask(asked: Omit<Ask, "at"> | undefined): void {
		this.asked = asked === undefined ? undefined : { ...asked, at: Date.now() };
		this.#tell();
	}

	/** What grid `grid` is asked for; nothing once the person has long gone on to something else. */
	askedOf(grid: string): Ask | undefined {
		const { asked } = this;
		return asked?.grid === grid && Date.now() - asked.at < ASKED_FOR ? asked : undefined;
	}

	/**
	 * Has grid `grid` do what it is asked for, as soon as it can: `does` answers whether it could, and is tried again when
	 * it is given anew. Until the returned call.
	 */
	serve(grid: string, does: (asked: Ask) => boolean): () => void {
		const attempt = () => {
			const asked = this.askedOf(grid);
			if (asked === undefined) {
				return;
			}
			this.asked = undefined;
			if (does(asked)) {
				this.#tell();
			} else {
				this.asked = asked;
			}
		};
		attempt();
		return this.subscribe(attempt);
	}

	choose(chosen: Folders["chosen"]): void {
		this.chosen = chosen;
		this.#tell();
	}

	#told(): void {
		const kept = [...this.#kept];
		const listed = sorted(new Set(kept.flatMap(([, { ids }]) => ids)));
		if (listed.join() !== this.listed.join()) {
			this.listed = listed;
		}
		const awaited = sorted(new Set(kept.flatMap(([grid, { at }]) => (this.#facts.has(grid) ? [] : [at]))));
		if (awaited.join() !== this.awaited.join()) {
			this.awaited = awaited;
		}
		try {
			localStorage.setItem(KEPT, JSON.stringify(kept));
		} catch {
			// Only the next page's first moment is lost.
		}
		this.#tell();
	}

	#placed(): void {
		this.places = [...this.#places.values()];
		this.#tell();
	}

	#tell(): void {
		for (const listener of [...this.#listeners]) {
			listener();
		}
	}
}

/** What the last page kept: anything else in its place is nothing. */
function remembered(): [string, Kept][] {
	try {
		const kept = JSON.parse(localStorage.getItem(KEPT) ?? "[]") as [string, Kept][];
		return kept.filter(
			([grid, { at, ids }]) => typeof grid === "string" && typeof at === "string" && Array.isArray(ids),
		);
	} catch {
		return [];
	}
}

export const folders = new Folders();

/** A cell with who is in it, or a sector with its cells and who is in none of them. */
export interface CellGroup {
	readonly cell: Cell;
	readonly agents: readonly Agent[];
}
export interface SectorGroup {
	readonly sector: Sector;
	readonly cells: readonly CellGroup[];
	readonly agents: readonly Agent[];
}

/**
 * How a folder lists a grid: every sector, in it every cell, and those in none; each with its operators first, the
 * others as they came. One nobody is in stands there too: an agent can be put in it from its line.
 */
export function arranged(
	agents: readonly Agent[],
	cells: readonly Cell[],
	sectors: readonly Sector[],
): readonly SectorGroup[] {
	const ordered = [...agents].sort((a, b) => Number(b.operator) - Number(a.operator));
	return sectors.map((sector) => {
		const mine = cells.filter((cell) => cell.sector === sector.id);
		return {
			sector,
			cells: mine.map((cell) => ({ cell, agents: ordered.filter((agent) => agent.cell === cell.id) })),
			agents: ordered.filter((agent) => agent.sector === sector.id && !mine.some((cell) => cell.id === agent.cell)),
		};
	});
}
