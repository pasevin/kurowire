// Films that take turns: one plays to its end, then the next, and the light goes along. A pointer over one, a press or a
// swipe picks it. Each ends on the picture that stands there while it doesn't play.
import { sure } from "../../sure.ts";

/** How long the last picture of one is looked at before the next begins. */
const REST = 900;
/** How long a pointer has to stay on one: on its way across, it picks none. */
const MEANT = 110;
/** How long nothing has moved when a swipe is over. */
const SWIPED = 140;

interface Turn {
	readonly turn: HTMLElement;
	readonly video: HTMLVideoElement;
}
type Timer = ReturnType<typeof setTimeout> | undefined;

export function relay(box: HTMLElement, still: boolean): void {
	const turns = [...box.children].map(
		(turn): Turn => ({ turn: turn as HTMLElement, video: sure(turn.querySelector("video")) }),
	);
	/** Whose turn it is, whom the pointer is over, whether it is in view, and whether somebody stopped it. */
	let [at, over, seen, held] = [0, -1, false, still];
	const current = () => sure(turns[at]).video;
	let next: Timer;
	/** One beside the other, to be moved along by hand: then the one in front plays, again and again. */
	const isRow = () => box.scrollWidth > box.clientWidth + 1;

	const run = () => {
		const video = current();
		if (seen && !held) {
			void video.play().catch(() => undefined);
		} else {
			video.pause();
		}
	};
	const light = () => {
		for (const [n, { turn }] of turns.entries()) {
			turn.classList.toggle("on", n === at);
		}
	};
	const go = (to: number) => {
		clearTimeout(next);
		if (to !== at) {
			current().pause();
		}
		at = to;
		light();
		current().currentTime = 0;
		// The one after it is there when it is needed.
		sure(turns[(at + 1) % turns.length]).video.preload = "auto";
		run();
	};

	const stop = document.createElement("button");
	stop.type = "button";
	const show = () => {
		stop.textContent = held ? "Play" : "Pause";
		stop.setAttribute("aria-label", held ? "Play these films" : "Pause these films");
	};
	stop.addEventListener("click", () => {
		held = !held;
		show();
		if (!held && current().ended) {
			go(at);
		} else {
			run();
		}
	});
	sure(sure(box.parentElement).querySelector(".head")).append(stop);

	let meant: Timer;
	const listen = ({ turn, video }: Turn, n: number) => {
		video.addEventListener("ended", () => {
			next = setTimeout(() => n === at && go(over === n || isRow() ? n : (n + 1) % turns.length), REST);
		});
		turn.addEventListener("click", () => {
			held = false;
			show();
			go(n);
		});
		// Where one picture is larger than all the words, a pointer that rests on it holds nothing up.
		const words = turn.querySelector<HTMLElement>(":scope > div") ?? turn;
		words.addEventListener("pointerenter", ({ pointerType }) => {
			if (pointerType !== "mouse") {
				return;
			}
			over = n;
			clearTimeout(meant);
			if (n !== at && !held) {
				meant = setTimeout(() => go(n), MEANT);
			}
		});
		words.addEventListener("pointerleave", () => {
			over = -1;
			clearTimeout(meant);
		});
	};
	for (const [n, each] of turns.entries()) {
		pressable(each.turn);
		listen(each, n);
	}
	let moved: Timer;
	box.addEventListener(
		"scroll",
		() => {
			clearTimeout(moved);
			moved = setTimeout(() => {
				const front = inFront(box, turns);
				if (isRow() && front !== at) {
					go(front);
				}
			}, SWIPED);
		},
		{ passive: true },
	);
	new IntersectionObserver(
		([entry]) => {
			seen = entry?.isIntersecting === true;
			if (seen && !held && current().ended) {
				go(at);
			} else {
				run();
			}
		},
		{ threshold: 0.3 },
	).observe(box);
	show();
	light();
}

/** Its name becomes a button, for who comes without a pointer. */
function pressable(turn: HTMLElement): void {
	const name = sure(turn.querySelector("h3"));
	const button = document.createElement("button");
	button.type = "button";
	button.append(...name.childNodes);
	name.append(button);
}

/** The one nearest to the start of the row. */
function inFront(box: HTMLElement, turns: readonly Turn[]): number {
	const from = box.getBoundingClientRect().left;
	const away = turns.map(({ turn }) => Math.abs(turn.getBoundingClientRect().left - from));
	return away.indexOf(Math.min(...away));
}
