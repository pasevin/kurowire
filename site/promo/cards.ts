// Who and what stands on the grid, drawn as the app draws it. What is said on a card is bars, not words: what matters
// in the film is who talks to whom, and one can't read twenty cards.
import { type Mood, SMALL_BODY, SMALL_EYES, SMALL_VIEW } from "../../kuro.ts";
import { dice, held, inOut, mix, out, part, soft } from "./easing.ts";
import { CHECK, UP } from "./icons.ts";
import { $, type Item, type Pose, place, put, show } from "./stage.ts";

export type State = "idle" | "run" | "wait" | "done";
const SIGN: Record<State, string> = { idle: "", run: "<i></i>", wait: "<u></u><u></u><u></u>", done: CHECK };
/** What an agent does, as a sign: a ring that turns, three dots, a check mark. */
export function sign(el: HTMLElement, is: State, t: number): void {
	el.dataset.is = is;
	show(el, SIGN[is]);
	if (is === "run") {
		$("i", el).style.transform = `rotate(${t * 420}deg)`;
	}
	if (is === "wait") {
		for (const [n, dot] of [...el.children].entries()) {
			(dot as HTMLElement).style.opacity = `${0.35 + 0.65 * Math.max(0, Math.sin(t * 7 - n * 0.9))}`;
		}
	}
}
/** Kuro, the face of every agent. In the app its eyes move by themselves, here by the film's time. */
export const KURO = `<span class="kuro"><svg viewBox="${SMALL_VIEW}"><path d="${SMALL_BODY}"/></svg><svg viewBox="${SMALL_VIEW}"><path class="eyes"/></svg></span>`;
/** How it looks while its agent does this. */
const LOOKS: Record<State, Mood> = { idle: "awake", run: "works", wait: "waits", done: "glad" };
/** Each reads and blinks in its own time. */
const paces = new WeakMap<Element, number>();
let faces = 0;
/** The face on `el` at `t`; `since`: how long it has looked like that, where one is to see it change. */
export function looks(el: HTMLElement, mood: Mood, t: number, since = 9): void {
	const face = $(".kuro", el);
	const eyes = $(".eyes", face);
	if (face.dataset.mood !== mood) {
		face.dataset.mood = mood;
		eyes.setAttribute("d", SMALL_EYES[mood]);
	}
	const own = paces.get(face) ?? dice(faces++ + 500);
	paces.set(face, own);
	const reads = (t / 2.2 + own) % 1;
	const across =
		mood === "works" ? mix(-1.4, 1.7, reads < 0.78 ? soft(reads / 0.78) : 1 - soft((reads - 0.78) / 0.22)) : 0;
	const long = 2.6 + 2.4 * own;
	const blinks = Math.max(0, 1 - Math.abs(((t + own * 9) % long) - 0.1) / 0.09);
	const shut = mood === "awake" || mood === "waits" || mood === "works" ? blinks : 0;
	// They open as it changes how it looks.
	const open = Math.min(1 - 0.9 * shut, mix(0.1, 1, out(part(since, 0, 0.18))));
	eyes.setAttribute(
		"transform",
		`translate(${across.toFixed(3)} ${(8 * (1 - open)).toFixed(3)}) scale(1 ${open.toFixed(3)})`,
	);
	const hop =
		mood === "glad" ? Math.sin(Math.PI * part(since, 0, 0.3)) + 0.5 * Math.sin(Math.PI * part(since, 0.3, 0.55)) : 0;
	face.style.transform = hop > 0.001 ? `translateY(${(-16 * hop).toFixed(2)}%)` : "";
}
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
/** What it is until then. */
const ANY = "Agent";
/** How long a role takes to be written. */
const TOLD = 0.3;

/** Something said on a card at second `at`: how wide each line of it is, 0 to 1. */
export interface Said {
	readonly at: number;
	readonly kind: "asks" | "says" | "code" | "adds" | "drops";
	readonly lines: readonly number[];
	/** What it says, where one has read that before: in words, not in bars. */
	readonly words?: string;
	/** How long a line of it takes to be written. */
	readonly long?: number;
}
/** How long a line takes to be written. */
const WRITES = 0.34;
export type Agent = Item & {
	/** `since`: how long it does this. */
	readonly set: (t: number, more: { is: State; on?: boolean; pose?: Pose; since?: number }) => void;
};
/** An agent, open. `role`: what it is for, where one is to see that. */
export function agent(
	name: string,
	[x, y, w, h]: readonly [number, number, number, number],
	said: readonly Said[],
	{ lead = false, role }: { lead?: boolean; role?: Role } = {},
): Agent {
	const item = put(
		`${head(name, role !== undefined)}<div class="talk">${said
			.map(({ kind, lines, words }) =>
				words === undefined
					? `<p class="${kind}">${lines.map((k) => `<i style="width:${k * 100}%"></i>`).join("")}</p>`
					: `<p class="${kind} said">${words}</p>`,
			)
			.join("")}</div><div class="field"><span class="send">${UP}</span></div>`,
		x,
		y,
		w,
		h,
		`card${lead ? " lead" : ""}`,
	);
	const state = $(".sign", item.el);
	const rows = [...item.el.querySelectorAll<HTMLElement>(".talk p")];
	const tag = role === undefined ? undefined : $(".role", item.el);
	if (role !== undefined) {
		item.el.style.setProperty("--role", role.hue);
	}
	return {
		...item,
		set(t, { is, on = false, pose = {}, since }) {
			place(item, pose);
			sign(state, is, t);
			// It sleeps until it is told what it is for.
			if (role !== undefined && t < role.at) {
				looks(item.el, "asleep", t);
			} else {
				looks(item.el, LOOKS[is], t, since ?? (role === undefined ? undefined : t - role.at));
			}
			item.el.classList.toggle("on", on);
			for (const [n, { at, long = WRITES, words }] of said.entries()) {
				const row = rows[n]!;
				row.style.display = t < at ? "none" : "";
				if (t < at) {
					continue;
				}
				if (words !== undefined) {
					const k = out(part(t, at, at + 0.4));
					row.style.transform = `translateY(${(1 - k) * 26}px) scale(${0.94 + 0.06 * k})`;
					row.style.opacity = `${part(t, at, at + 0.1)}`;
					continue;
				}
				for (const [k, bar] of ([...row.children] as HTMLElement[]).entries()) {
					bar.style.transform = `scaleX(${out(part(t, at + k * long * 0.8, at + (k + 1) * long))})`;
				}
			}
			if (role === undefined || tag === undefined) {
				return;
			}
			// It is told what it is for: the word it had goes, and its own is written.
			const told = t >= role.at;
			const letters = Math.round(role.words.length * part(held(t), role.at, role.at + TOLD));
			show($("em", tag), told ? role.words.slice(0, Math.max(1, letters)) : ANY);
			item.el.classList.toggle("cast", told);
			const flash = told ? 1 - part(t, role.at, role.at + 0.7) : 0;
			tag.style.setProperty("--flash", `${(flash ** 2).toFixed(3)}`);
			tag.style.transform = `scale(${(1 + 0.12 * (told ? 1 - out(part(t, role.at, role.at + 0.45)) : 0)).toFixed(4)})`;
		},
	};
}
export type Mini = Item & { readonly set: (t: number, is: State, pose: Pose, since?: number) => void };
/** An agent, collapsed: who it is, and how it does. */
export function mini(name: string, x: number, y: number, lead = false): Mini {
	const item = put(head(name), x, y, 330, 148, `card mini${lead ? " lead" : ""}`);
	const state = $(".sign", item.el);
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
				if (kind === "context") {
					continue;
				}
				row.classList.toggle("done", t >= when);
				$("u", row).style.boxShadow = k > 0 && k < 1 ? `0 0 ${34 * (1 - k)}px currentColor` : "";
			}
		},
	};
}
