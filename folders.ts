// What the sidebar's folders know of each other, outside React's tree: where each grid's row stands, what each holds,
// and the agent a person asked to be shown. A grid's row (its icon, its end) and the folder below it are drawn in
// different places of Pi's sidebar, so they meet here.

import type { SessionId, ThingId } from "@earendil-works/pi-roam/v1";
import type { RailRow } from "@earendil-works/pi-roam/v1/web/coding";
import type { SessionStatus } from "@earendil-works/pi-roam/v1/web/sessions";
import type { Agent, Cell, Hue, Sector } from "./contract.ts";

export type GridRow = Extract<RailRow, { readonly kind: "thing" }>;

/** A grid's row in the sidebar's tree: the list item it stands in, which its folder opens in. */
export type Place = { readonly key: number; readonly item: HTMLElement; readonly row: GridRow };

/** What a grid's row says of its folder. */
export type Facts = {
	readonly agents: ReadonlySet<string>;
	/** What of the tree's own rows the folder lists in their place. */
	readonly listed: ReadonlySet<string>;
	/** What most needs a look among its agents. */
	readonly status: SessionStatus;
};

/** What asks for a look first. */
const URGENCY: readonly SessionStatus[] = ["failed", "working", "unread", "idle"];

/** The status that stands for all of `statuses`. */
export const mostUrgent = (statuses: readonly SessionStatus[]): SessionStatus =>
	URGENCY.find((each) => statuses.includes(each)) ?? "idle";

/** What a folder listed when it was last drawn, at the place `at`. */
type Kept = { readonly at: string; readonly ids: readonly string[] };

const KEPT = "ghost.kurowire.folders";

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
	/** The agent to show on a grid, until that grid did. */
	asked: { readonly grid: ThingId; readonly agent: SessionId } | undefined;

	constructor() {
		this.#told();
	}

	readonly subscribe = (listener: () => void): (() => void) => {
		this.#listeners.add(listener);
		return () => this.#listeners.delete(listener);
	};

	/** Grid row `row` stands in `item`, until the returned call. */
	put(item: HTMLElement, row: GridRow): () => void {
		this.#places.set(item, { key: this.#places.get(item)?.key ?? ++this.#keys, item, row });
		this.#placed();
		const list = item.closest("[data-coding-level]");
		return () => {
			this.#places.delete(item);
			this.#placed();
			// The list is still there once the page is drawn, without the row: the grid is gone, not its place folded.
			queueMicrotask(() => {
				if (list?.isConnected !== true || this.places.some((each) => each.row.thing === row.thing)) return;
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
		for (const [grid, { at }] of this.#kept) if (at === workspace && !this.#facts.has(grid)) this.#kept.delete(grid);
		this.#told();
	}

	/** The grid agent `session` is on, by the rows the sidebar shows. */
	gridOf(session: string): GridRow | undefined {
		return this.places.find(({ row }) => this.#facts.get(row.thing)?.agents.has(session))?.row;
	}

	ask(asked: Folders["asked"]): void {
		this.asked = asked;
		this.#tell();
	}

	#told(): void {
		const kept = [...this.#kept];
		const listed = [...new Set(kept.flatMap(([, { ids }]) => ids))].sort();
		if (listed.join() !== this.listed.join()) this.listed = listed;
		const awaited = [...new Set(kept.flatMap(([grid, { at }]) => (this.#facts.has(grid) ? [] : [at])))].sort();
		if (awaited.join() !== this.awaited.join()) this.awaited = awaited;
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
		for (const listener of [...this.#listeners]) listener();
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

export type Group = {
	readonly key: string;
	readonly kind: "cell" | "sector";
	readonly name: string;
	readonly hue: Hue;
	readonly agents: readonly Agent[];
};

/**
 * How a folder lists `agents`: the operators first, each otherwise where it was put on the grid; those of one cell, or
 * of one sector beside the project's own, under its name. One alone in its cell or sector stands with the others: a
 * heading over a single row only makes the list longer.
 */
export function arranged(
	agents: readonly Agent[],
	cells: readonly Cell[],
	sectors: readonly Sector[],
): { readonly loose: readonly Agent[]; readonly groups: readonly Group[] } {
	const ordered = [...agents].sort((a, b) => Number(b.operator) - Number(a.operator));
	const taken = new Set<string>();
	const groups: Group[] = [];
	const gather = (kind: Group["kind"], { id, name, hue }: Cell | Sector, mine: readonly Agent[]) => {
		if (mine.length < 2) return;
		for (const agent of mine) taken.add(agent.id);
		groups.push({ key: `${kind} ${id}`, kind, name, hue, agents: mine });
	};
	for (const cell of cells)
		gather(
			"cell",
			cell,
			ordered.filter((agent) => agent.cell === cell.id),
		);
	for (const sector of sectors)
		if (sector.kind !== "core")
			gather(
				"sector",
				sector,
				ordered.filter((agent) => agent.sector === sector.id && !taken.has(agent.id)),
			);
	return { loose: ordered.filter((agent) => !taken.has(agent.id)), groups };
}
