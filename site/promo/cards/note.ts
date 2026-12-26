// A note on the grid: something the project remembers, line by line.

import { sure } from "../../../sure.ts";
import { inOut, out, part } from "../easing.ts";
import { CHECK } from "../icons.ts";
import { find } from "../page.ts";
import { type Box, type Item, type Pose, place, put } from "../stage/items.ts";

export type NoteKind = "roadmap" | "tasks" | "ideas" | "context";
/** A line of it: `width` in points for an idea, else as a part of what there is. */
function line(kind: NoteKind, width: number, yours: boolean): string {
	switch (kind) {
		case "ideas":
			return `<i class="${yours ? "yours" : ""}" style="width:${width}px"></i>`;
		case "context":
			return `<p><i style="width:${width * 100}%"></i></p>`;
		case "tasks":
			return `<p><u>${CHECK}</u><i style="width:${width * 100}%"></i></p>`;
		case "roadmap":
			return `<p><u></u><i style="width:${width * 100}%"></i></p>`;
	}
}
/** An idea pops up, at `when`. */
function pop(idea: HTMLElement, when: number, t: number): void {
	const k = part(t, when, when + 0.4);
	idea.style.opacity = `${part(t, when, when + 0.08)}`;
	idea.style.transform = `scale(${0.6 + 0.4 * out(k)})`;
	idea.style.filter = k > 0 && k < 1 ? `brightness(${1 + 1.4 * (1 - k)})` : "";
}
/** Something is written, from `when` on. */
function write(row: HTMLElement, when: number, t: number): void {
	row.style.opacity = `${part(t, when, when + 0.1)}`;
	find("i", row).style.transform = `scaleX(${inOut(part(t, when, when + 0.45))})`;
}
/** A step is there before it is done, `when` it is. */
function step(row: HTMLElement, when: number, t: number): void {
	write(row, when - 0.55, t);
	row.classList.toggle("done", t >= when);
	const k = part(t, when, when + 0.4);
	find("u", row).style.boxShadow = k > 0 && k < 1 ? `0 0 ${34 * (1 - k)}px currentColor` : "";
}
const COMES = { ideas: pop, context: write, tasks: step, roadmap: step } as const;

export type Note = Item & { readonly set: (t: number, pose: Pose) => void };
/** `at`: when each line of it comes, or is done; `widths`: how long they are; `yours`: which of them the person writes. */
export function note(
	name: string,
	kind: NoteKind,
	box: Box,
	at: readonly number[],
	widths: readonly number[],
	yours = -1,
): Note {
	const lines = at.map((_, n) => line(kind, sure(widths[n]), n === yours));
	const item = put(`<h3>${name}</h3><div class="${kind}">${lines.join("")}</div>`, box, "note");
	const rows = [...find(`.${kind}`, item.el).children] as HTMLElement[];
	return {
		...item,
		set(t, pose) {
			place(item, pose);
			for (const [n, row] of rows.entries()) {
				COMES[kind](row, sure(at[n]), t);
			}
		},
	};
}
