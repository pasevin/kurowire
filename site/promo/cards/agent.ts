// An agent's card, open or collapsed. What is said on it is bars, not words: what matters in the film is who talks to
// whom, and one can't read twenty cards.

import { sure } from "../../../sure.ts";
import { held, out, part } from "../easing.ts";
import { UP } from "../icons.ts";
import { find, findAll, show } from "../page.ts";
import { type Box, type Item, type Pose, place, put } from "../stage/items.ts";
import { KURO, LOOKS, looks, type State, sign } from "./face.ts";

const head = (name: string, roled = false) =>
	`<header${roled ? ' class="roled"' : ""}>${KURO}<span class="who"><b class="name">${name}</b>${
		roled ? '<span class="role"><em></em></span>' : ""
	}</span><span class="sign"></span></header>`;

/** What an agent is for, as its operator puts it: any words, in a tag below its name. `at`: when it is told. */
export interface Role {
	readonly words: string;
	readonly at: number;
	readonly hue: string;
}
/** What it is until then, and how long its role takes to be written. */
const [ANY, TOLD] = ["Agent", 0.3];
/** It is told what it is for: the word it had goes, and its own is written. */
function tell(card: HTMLElement, { words, at }: Role, t: number): void {
	const tag = find(".role", card);
	const told = t >= at;
	const letters = Math.round(words.length * part(held(t), at, at + TOLD));
	show(find("em", tag), told ? words.slice(0, Math.max(1, letters)) : ANY);
	card.classList.toggle("cast", told);
	const flash = told ? 1 - part(t, at, at + 0.7) : 0;
	const swells = told ? 1 - out(part(t, at, at + 0.45)) : 0;
	tag.style.setProperty("--flash", `${(flash ** 2).toFixed(3)}`);
	tag.style.transform = `scale(${(1 + 0.12 * swells).toFixed(4)})`;
}

/** Something said on a card at second `at`: how wide each line of it is, 0 to 1. */
export interface Said {
	readonly at: number;
	readonly kind: "asks" | "says" | "adds" | "drops";
	readonly lines: readonly number[];
	/** What it says, where one has read that before: in words, not in bars. */
	readonly words?: string;
	/** How long a line of it takes to be written. */
	readonly long?: number;
}
const paragraph = ({ kind, lines, words }: Said) =>
	words === undefined
		? `<p class="${kind}">${lines.map((k) => `<i style="width:${k * 100}%"></i>`).join("")}</p>`
		: `<p class="${kind} said">${words}</p>`;
/** As much of it as is said by `t`. */
function say(row: HTMLElement, { at, words, long = 0.34 }: Said, t: number): void {
	row.style.display = t < at ? "none" : "";
	if (t < at) {
		return;
	}
	if (words === undefined) {
		for (const [n, bar] of findAll("i", row).entries()) {
			bar.style.transform = `scaleX(${out(part(t, at + n * long * 0.8, at + (n + 1) * long))})`;
		}
		return;
	}
	const k = out(part(t, at, at + 0.4));
	row.style.transform = `translateY(${(1 - k) * 26}px) scale(${0.94 + 0.06 * k})`;
	row.style.opacity = `${part(t, at, at + 0.1)}`;
}

export type Agent = Item & {
	/** `since`: how long it does this. */
	readonly set: (t: number, more: { is: State; on?: boolean; pose?: Pose; since?: number }) => void;
};
/** An agent, open. `role`: what it is for, where one is to see that. */
export function agent(
	name: string,
	box: Box,
	said: readonly Said[],
	{ lead = false, role }: { lead?: boolean; role?: Role } = {},
): Agent {
	const item = put(
		`${head(name, role !== undefined)}<div class="talk">${said.map(paragraph).join("")}</div><div class="field"><span class="send">${UP}</span></div>`,
		box,
		`card${lead ? " lead" : ""}`,
	);
	const { el } = item;
	const [state, rows] = [find(".sign", el), findAll(".talk p", el)];
	if (role !== undefined) {
		el.style.setProperty("--role", role.hue);
	}
	return {
		...item,
		set(t, { is, on = false, pose = {}, since }) {
			place(item, pose);
			sign(state, is, t);
			// It sleeps until it is told what it is for.
			if (role !== undefined && t < role.at) {
				looks(el, "asleep", t);
			} else {
				looks(el, LOOKS[is], t, since ?? (role && t - role.at));
			}
			el.classList.toggle("on", on);
			for (const [n, row] of rows.entries()) {
				say(row, sure(said[n]), t);
			}
			if (role !== undefined) {
				tell(el, role, t);
			}
		},
	};
}
export type Mini = Item & { readonly set: (t: number, is: State, pose: Pose, since?: number) => void };
/** An agent, collapsed: who it is, and how it does. */
export function mini(name: string, x: number, y: number, lead = false): Mini {
	const item = put(head(name), [x, y, 330, 148], `card mini${lead ? " lead" : ""}`);
	const state = find(".sign", item.el);
	return {
		...item,
		set(t, is, pose, since) {
			place(item, pose);
			sign(state, is, t);
			looks(item.el, LOOKS[is], t, since);
			item.el.classList.toggle("on", is === "run");
		},
	};
}
