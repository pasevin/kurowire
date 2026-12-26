// How one sees what an agent does: Kuro, the face of each, and a sign beside its name. In the app they move by themselves,
// here by the film's time.

import { type Mood, SMALL_BODY, SMALL_EYES, SMALL_VIEW } from "../../../kuro.ts";
import { dice, mix, out, part, soft } from "../easing.ts";
import { CHECK } from "../icons.ts";
import { find, findAll, show } from "../page.ts";

export type State = "idle" | "run" | "wait" | "done";
const SIGN: Record<State, string> = { idle: "", run: "<i></i>", wait: "<u></u><u></u><u></u>", done: CHECK };
/** What an agent does, as a sign: a ring that turns, three dots, a check mark. */
export function sign(el: HTMLElement, is: State, t: number): void {
	el.dataset.is = is;
	show(el, SIGN[is]);
	if (is === "run") {
		find("i", el).style.transform = `rotate(${t * 420}deg)`;
	}
	if (is === "wait") {
		for (const [n, dot] of findAll("u", el).entries()) {
			dot.style.opacity = `${0.35 + 0.65 * Math.max(0, Math.sin(t * 7 - n * 0.9))}`;
		}
	}
}

export const KURO = `<span class="kuro"><svg viewBox="${SMALL_VIEW}"><path d="${SMALL_BODY}"/></svg><svg viewBox="${SMALL_VIEW}"><path class="eyes"/></svg></span>`;
/** How it looks while its agent does this. */
export const LOOKS: Record<State, Mood> = { idle: "awake", run: "works", wait: "waits", done: "glad" };
/** Each reads and blinks in its own time. */
const paces = new Map<Element, number>();
function paceOf(face: Element): number {
	const own = paces.get(face) ?? dice(paces.size + 500);
	paces.set(face, own);
	return own;
}
/** How far to the side its eyes are as it reads: along a line, and quickly back. */
function reading(t: number, own: number): number {
	const k = (t / 2.2 + own) % 1;
	return mix(-1.4, 1.7, k < 0.78 ? soft(k / 0.78) : 1 - soft((k - 0.78) / 0.22));
}
/** How far they are shut, 0 to 1: every few seconds it blinks. */
const blinking = (t: number, own: number) =>
	Math.max(0, 1 - Math.abs(((t + own * 9) % (2.6 + 2.4 * own)) - 0.1) / 0.09);
/** How high it is: a hop for joy, and a smaller one. */
const hopping = (since: number) =>
	Math.sin(Math.PI * part(since, 0, 0.3)) + 0.5 * Math.sin(Math.PI * part(since, 0.3, 0.55));
/** The face on `el` at `t`; `since`: how long it has looked like that, where one is to see it change. */
export function looks(el: HTMLElement, mood: Mood, t: number, since = 9): void {
	const face = find(".kuro", el);
	const eyes = find(".eyes", face);
	if (face.dataset.mood !== mood) {
		face.dataset.mood = mood;
		eyes.setAttribute("d", SMALL_EYES[mood]);
	}
	const own = paceOf(face);
	const across = mood === "works" ? reading(t, own) : 0;
	const shut = mood === "awake" || mood === "waits" || mood === "works" ? blinking(t, own) : 0;
	// They open as it changes how it looks.
	const open = Math.min(1 - 0.9 * shut, mix(0.1, 1, out(part(since, 0, 0.18))));
	eyes.setAttribute(
		"transform",
		`translate(${across.toFixed(3)} ${(8 * (1 - open)).toFixed(3)}) scale(1 ${open.toFixed(3)})`,
	);
	const hop = mood === "glad" ? hopping(since) : 0;
	face.style.transform = hop > 0.001 ? `translateY(${(-16 * hop).toFixed(2)}%)` : "";
}
