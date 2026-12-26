// Which cards this person has collapsed, on this device: a small card that says how its agent does instead of showing
// the conversation. Every agent starts as `all` says, new ones too; `but` are those the person turned the other way.
// A note is open unless it is among `notes`. An operator's crew may be folded away behind its card: `crews`. A cell shows
// its agents as rows, and beside them the conversation of the one opened: `reads`.

import { useSyncExternalStore } from "react";
import { keyOf } from "./kept.ts";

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
let kept = read();
let but = new Set(kept.but);
let notes = new Set(kept.notes);

function read(): Kept {
	try {
		const value = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Kept> | null;
		return {
			all: value?.all === true,
			but: value?.but ?? [],
			notes: value?.notes ?? [],
			crews: value?.crews ?? [],
			reads: value?.reads ?? {},
		};
	} catch {
		return { all: false, but: [], notes: [], crews: [], reads: {} };
	}
}

function write(next: Kept): void {
	kept = {
		all: next.all,
		but: next.but.slice(-MOST),
		notes: next.notes.slice(-MOST),
		crews: next.crews.slice(-MOST),
		reads: Object.fromEntries(Object.entries(next.reads).slice(-MOST)),
	};
	but = new Set(kept.but);
	notes = new Set(kept.notes);
	try {
		localStorage.setItem(KEY, JSON.stringify(kept));
	} catch {
		// It holds until the page is loaded again.
	}
	for (const listener of [...listeners]) {
		listener();
	}
}

export const isCollapsed = ({ id, kind }: Which): boolean =>
	kind === "pin" ? notes.has(id) : kept.all !== but.has(id);

/** Collapses `which`, or opens them. */
export function collapse(which: readonly Which[], collapsed: boolean): void {
	const [agents, pins] = [new Set(but), new Set(notes)];
	for (const { id, kind } of which) {
		const [set, there] = kind === "pin" ? ([pins, collapsed] as const) : ([agents, collapsed !== kept.all] as const);
		set.delete(id);
		if (there) {
			set.add(id);
		}
	}
	write({ ...kept, but: [...agents], notes: [...pins] });
}

/** Has every agent start collapsed, or open: those there now, each turned the same way, and every new one. */
export const collapseAll = (all: boolean): void => write({ ...kept, all, but: [] });

/** The agent whose conversation cell `cell` shows; `undefined`: none. */
export const readIn = (cell: string): string | undefined => kept.reads[cell];
export function readCell(cell: string, agent: string | undefined): void {
	const { [cell]: _before, ...rest } = kept.reads;
	write({ ...kept, reads: agent === undefined ? rest : { ...rest, [cell]: agent } });
}

/** The operators whose crews are folded away. */
export const foldedCrews = (): readonly string[] => kept.crews;
export function foldCrews(operators: readonly string[], folded: boolean): void {
	const rest = kept.crews.filter((id) => !operators.includes(id));
	write({ ...kept, crews: folded ? [...rest, ...operators] : rest });
}

export const onCollapse = (listener: () => void) => {
	listeners.add(listener);
	return () => listeners.delete(listener);
};

export const useCollapsed = (which: Which): boolean => useSyncExternalStore(onCollapse, () => isCollapsed(which));
export const useAllCollapsed = (): boolean => useSyncExternalStore(onCollapse, () => kept.all);
/** One value while nothing is collapsed or opened: what the cards' sizes are worked out from. */
export const useCollapses = (): object => useSyncExternalStore(onCollapse, () => kept);
