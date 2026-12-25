// Who and what stands on the grid, drawn as the app draws it. What is said on a card is bars, not words: what matters
// in the film is who talks to whom, and one can't read twenty cards.
import { inOut, out, part } from "./easing.ts";
import { CHECK, ROBOT, UP } from "./icons.ts";
import { $, type Item, type Pose, place, put, show } from "./stage.ts";

export type State = "idle" | "run" | "wait" | "done";
const SIGN: Record<State, string> = { idle: "", run: "<i></i>", wait: "<u></u><u></u><u></u>", done: CHECK };
/** What an agent does, as a sign: a ring that turns, three dots, a check mark. */
export function sign(el: HTMLElement, is: State, t: number): void {
	el.dataset.is = is;
	show(el, SIGN[is]);
	if (is === "run") $("i", el).style.transform = `rotate(${t * 420}deg)`;
	if (is === "wait")
		for (const [n, dot] of [...el.children].entries())
			(dot as HTMLElement).style.opacity = `${0.35 + 0.65 * Math.max(0, Math.sin(t * 7 - n * 0.9))}`;
}
const head = (name: string) =>
	`<header><span class="tile">${ROBOT}</span><b class="name">${name}</b><span class="sign"></span></header>`;

/** Something said on a card at second `at`: how wide each line of it is, 0 to 1. */
export type Said = {
	readonly at: number;
	readonly kind: "asks" | "says" | "code" | "adds" | "drops";
	readonly lines: readonly number[];
};
/** How long a line takes to be written. */
const WRITES = 0.34;
export type Agent = Item & { readonly set: (t: number, more: { is: State; on?: boolean; pose?: Pose }) => void };
/** An agent, open. `field`: what is written to it at `t`, where that is to be read. */
export function agent(
	name: string,
	[x, y, w, h]: readonly [number, number, number, number],
	said: readonly Said[],
	{ lead = false, field }: { lead?: boolean; field?: (t: number) => string } = {},
): Agent {
	const item = put(
		`${head(name)}<div class="talk">${said
			.map(
				({ kind, lines }) =>
					`<p class="${kind}">${lines.map((k) => `<i style="width:${k * 100}%"></i>`).join("")}</p>`,
			)
			.join("")}</div><div class="field"><div class="words"></div><span class="send">${UP}</span></div>`,
		x,
		y,
		w,
		h,
		`card${lead ? " lead" : ""}`,
	);
	const [state, words, send] = [$(".sign", item.el), $(".words", item.el), $(".send", item.el)];
	const rows = [...item.el.querySelectorAll<HTMLElement>(".talk p")];
	return {
		...item,
		set(t, { is, on = false, pose = {} }) {
			place(item, pose);
			sign(state, is, t);
			item.el.classList.toggle("on", on);
			for (const [n, { at, lines }] of said.entries()) {
				const row = rows[n]!;
				row.style.display = t < at ? "none" : "";
				if (t < at) continue;
				for (const [k, bar] of ([...row.children] as HTMLElement[]).entries())
					bar.style.transform = `scaleX(${out(part(t, at + k * WRITES * 0.8, at + (k + 1) * WRITES))})`;
				void lines;
			}
			if (field === undefined) return;
			const text = field(t);
			show(words, text);
			send.classList.toggle("ready", text !== "" && !text.startsWith("<"));
		},
	};
}
export type Mini = Item & { readonly set: (t: number, is: State, pose: Pose) => void };
/** An agent, collapsed: who it is, and how it does. */
export function mini(name: string, x: number, y: number, lead = false): Mini {
	const item = put(head(name), x, y, 330, 148, `card mini${lead ? " lead" : ""}`);
	const state = $(".sign", item.el);
	return {
		...item,
		set(t, is, pose) {
			place(item, pose);
			sign(state, is, t);
			item.el.classList.toggle("on", is === "run");
		},
	};
}

export type NoteKind = "roadmap" | "tasks" | "ideas" | "context";
/** Something the project remembers. `at`: when each line of it comes; `widths`: how long they are. */
export function note(
	name: string,
	kind: NoteKind,
	[x, y, w, h]: readonly [number, number, number, number],
	at: readonly number[],
	widths: readonly number[],
	/** Which of them is written by the person. */
	yours = -1,
) {
	const item = put(
		`<h3>${name}</h3><div class="${kind}">${at
			.map((_, n) =>
				kind === "ideas"
					? `<i class="${n === yours ? "yours" : ""}" style="width:${widths[n]}px"></i>`
					: `<p>${kind === "context" ? "" : `<u>${kind === "tasks" ? CHECK : ""}</u>`}<i style="width:${widths[n]! * 100}%"></i></p>`,
			)
			.join("")}</div>`,
		x,
		y,
		w,
		h,
		"note",
	);
	const rows = [...$(`.${kind}`, item.el).children] as HTMLElement[];
	return {
		...item,
		set(t: number, pose: Pose) {
			place(item, pose);
			for (const [n, row] of rows.entries()) {
				const when = at[n]!;
				const k = part(t, when, when + 0.4);
				if (kind === "ideas") {
					row.style.opacity = `${part(t, when, when + 0.08)}`;
					row.style.transform = `scale(${0.6 + 0.4 * out(k)})`;
					row.style.filter = k > 0 && k < 1 ? `brightness(${1 + 1.4 * (1 - k)})` : "";
					continue;
				}
				// A step is there before it is done; what is known is just written.
				const there = kind === "context" ? when : when - 0.55;
				row.style.opacity = `${part(t, there, there + 0.1)}`;
				const bar = $("i", row);
				bar.style.transform = `scaleX(${inOut(part(t, there, there + 0.45))})`;
				if (kind === "context") continue;
				row.classList.toggle("done", t >= when);
				$("u", row).style.boxShadow = k > 0 && k < 1 ? `0 0 ${34 * (1 - k)}px currentColor` : "";
			}
		},
	};
}
