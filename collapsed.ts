// Which cards this person has collapsed, on this device: a small card that says how its agent does instead of showing
// the conversation. Every agent starts as `all` says, new ones too; `but` are those the person turned the other way.
// A note is open unless it is among `notes`. An operator's crew may be folded away behind its card: `crews`. A cell shows
// its agents as rows, and beside them the conversation of the one opened: `reads`.

import { useSyncExternalStore } from "react";
import { keyOf } from "./kept.ts";

/** What is collapsed now. Another one after each change, so whatever is worked out from it is worked out again. */
export interface Collapses {
	readonly all: boolean;
	readonly but: ReadonlySet<string>;
	readonly notes: ReadonlySet<string>;
	readonly crews: readonly string[];
	readonly reads: Readonly<Record<string, string>>;
}
/** The same as this device keeps it. */
interface Kept {
	readonly all: boolean;
	readonly but: readonly string[];
	readonly notes: readonly string[];
	readonly crews: readonly string[];
	readonly reads: Readonly<Record<string, string>>;
}
export type Kind = "agent" | "pin";
export interface Which {
	readonly id: string;
	readonly kind: Kind;
}

const KEY = keyOf("collapsed");
/** Those kept at most: the agents of grids long gone fall out. */
const MOST = 2000;

/** A collapsed card's size on the grid. */
export const SMALL: Readonly<Record<Kind, { readonly w: number; readonly h: number }>> = {
	agent: { w: 300, h: 140 },
	pin: { w: 240, h: 44 },
};

const listeners = new Set<() => void>();
let now = read();

function read(): Collapses {
	try {
		const kept = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Kept> | null;
		return {
			all: kept?.all === true,
			but: new Set(kept?.but),
			notes: new Set(kept?.notes),
			crews: kept?.crews ?? [],
			reads: kept?.reads ?? {},
		};
	} catch {
		// Closed, or not what was written there: it starts as on a new device.
		return { all: false, but: new Set(), notes: new Set(), crews: [], reads: {} };
	}
}

function write(change: Partial<Kept>): void {
	const kept: Kept = {
		all: change.all ?? now.all,
		but: (change.but ?? [...now.but]).slice(-MOST),
		notes: (change.notes ?? [...now.notes]).slice(-MOST),
		crews: (change.crews ?? now.crews).slice(-MOST),
		reads: Object.fromEntries(Object.entries(change.reads ?? now.reads).slice(-MOST)),
	};
	now = { ...kept, but: new Set(kept.but), notes: new Set(kept.notes) };
	try {
		localStorage.setItem(KEY, JSON.stringify(kept));
	} catch {
		// It holds until the page is loaded again.
	}
	for (const listener of [...listeners]) {
		listener();
	}
}

/** Whether a card is collapsed, now or as `at` has it. */
export const isCollapsed = ({ id, kind }: Which, at: Collapses = now): boolean =>
	kind === "pin" ? at.notes.has(id) : at.all !== at.but.has(id);

/** Collapses `which`, or opens them. */
export function collapse(which: readonly Which[], collapsed: boolean): void {
	const [agents, pins] = [new Set(now.but), new Set(now.notes)];
	for (const { id, kind } of which) {
		const [set, there] = kind === "pin" ? ([pins, collapsed] as const) : ([agents, collapsed !== now.all] as const);
		set.delete(id);
		if (there) {
			set.add(id);
		}
	}
	write({ but: [...agents], notes: [...pins] });
}

/** Has every agent start collapsed, or open: those there now, each turned the same way, and every new one. */
export const collapseAll = (all: boolean): void => write({ all, but: [] });

/** The agent whose conversation cell `cell` shows; `undefined`: none. */
export const readIn = (cell: string): string | undefined => now.reads[cell];
export function readCell(cell: string, agent: string | undefined): void {
	const { [cell]: _before, ...rest } = now.reads;
	write({ reads: agent === undefined ? rest : { ...rest, [cell]: agent } });
}

/** The operators whose crews are folded away. */
export const foldedCrews = (): readonly string[] => now.crews;
export function foldCrews(operators: readonly string[], folded: boolean): void {
	const rest = now.crews.filter((id) => !operators.includes(id));
	write({ crews: folded ? [...rest, ...operators] : rest });
}

export const onCollapse = (listener: () => void) => {
	listeners.add(listener);
	return () => listeners.delete(listener);
};

export const useCollapsed = (which: Which): boolean => useSyncExternalStore(onCollapse, () => isCollapsed(which));
export const useAllCollapsed = (): boolean => useSyncExternalStore(onCollapse, () => now.all);
export const useCollapses = (): Collapses => useSyncExternalStore(onCollapse, () => now);
