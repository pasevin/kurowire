// The grid's look on this device: Pi's own theme, or the neon one. The page's root carries it, so the menus and dialogs,
// which are drawn outside the grid, wear it too.

import { useSyncExternalStore } from "react";
import { keyOf } from "./kept.ts";

const KEY = keyOf("neon");
const listeners = new Set<() => void>();

const read = (): boolean => {
	try {
		return localStorage.getItem(KEY) === "on";
	} catch {
		return false;
	}
};
let neon = read();
const show = () => document.documentElement.toggleAttribute("data-kurowire-neon", neon);

export function setNeon(on: boolean): void {
	neon = on;
	try {
		localStorage.setItem(KEY, on ? "on" : "off");
	} catch {
		// It holds until the page is loaded again.
	}
	show();
	for (const listener of [...listeners]) {
		listener();
	}
}

const subscribe = (listener: () => void) => {
	show();
	listeners.add(listener);
	return () => listeners.delete(listener);
};

export const useNeon = (): boolean => useSyncExternalStore(subscribe, () => neon);
