// Which cards this person has collapsed, on this device: a small card that says how its agent does instead of showing
// the conversation. Every agent starts as `all` says, new ones too; `but` are those the person turned the other way.
// A note is open unless it is among `notes`.

import { useSyncExternalStore } from "react";

type Kept = { readonly all: boolean; readonly but: readonly string[]; readonly notes: readonly string[] };
export type Kind = "agent" | "pin";
export type Which = { readonly id: string; readonly kind: Kind };

const KEY = "ghost.kurowire.collapsed";
/** Those kept at most: the agents of grids long gone fall out. */
const MOST = 2_000;

/** A collapsed card's size on the grid. */
export const SMALL: Readonly<Record<Kind, { readonly w: number; readonly h: number }>> = {
	agent: { w: 320, h: 160 },
	pin: { w: 240, h: 44 },
};

const listeners = new Set<() => void>();
let kept = read();
let but = new Set(kept.but);
let notes = new Set(kept.notes);

function read(): Kept {
	try {
		const value = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Kept> | null;
		return { all: value?.all === true, but: value?.but ?? [], notes: value?.notes ?? [] };
	} catch {
		return { all: false, but: [], notes: [] };
	}
}

function write(next: Kept): void {
	kept = { all: next.all, but: next.but.slice(-MOST), notes: next.notes.slice(-MOST) };
	but = new Set(kept.but);
	notes = new Set(kept.notes);
	try {
		localStorage.setItem(KEY, JSON.stringify(kept));
	} catch {
		// It holds until the page is loaded again.
	}
	for (const listener of [...listeners]) listener();
}

export const isCollapsed = ({ id, kind }: Which): boolean =>
	kind === "pin" ? notes.has(id) : kept.all !== but.has(id);

/** Collapses `which`, or opens them. */
export function collapse(which: readonly Which[], collapsed: boolean): void {
	const [agents, pins] = [new Set(but), new Set(notes)];
	for (const { id, kind } of which) {
		const [set, there] = kind === "pin" ? ([pins, collapsed] as const) : ([agents, collapsed !== kept.all] as const);
		set.delete(id);
		if (there) set.add(id);
	}
	write({ all: kept.all, but: [...agents], notes: [...pins] });
}

/** Has every agent start collapsed, or open: those there now, each turned the same way, and every new one. */
export const collapseAll = (all: boolean): void => write({ all, but: [], notes: kept.notes });

const subscribe = (listener: () => void) => {
	listeners.add(listener);
	return () => listeners.delete(listener);
};

export const useCollapsed = (which: Which): boolean => useSyncExternalStore(subscribe, () => isCollapsed(which));
export const useAllCollapsed = (): boolean => useSyncExternalStore(subscribe, () => kept.all);
/** One value while nothing is collapsed or opened: what the cards' sizes are worked out from. */
export const useCollapses = (): object => useSyncExternalStore(subscribe, () => kept);
