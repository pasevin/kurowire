// The page the film is drawn in: its elements, found, shown and written.

import { sure } from "../../sure.ts";

/** The first element for `selector`, which has to be there. */
export const find = <T extends Element = HTMLElement>(selector: string, from: ParentNode = document): T =>
	sure(from.querySelector<T>(selector));
export const findAll = <T extends Element = HTMLElement>(selector: string, from: ParentNode = document): T[] => [
	...from.querySelectorAll<T>(selector),
];

/** Whether `el` is in the picture at all. */
export function appears(el: HTMLElement, on: boolean): void {
	el.style.display = on ? "block" : "none";
}
const written = new WeakMap<Element, string>();
/** Shows `html` in `el`, and leaves it alone while that is what it shows. */
export function show(el: Element, html: string): void {
	if (written.get(el) === html) {
		return;
	}
	written.set(el, html);
	el.innerHTML = html;
}
