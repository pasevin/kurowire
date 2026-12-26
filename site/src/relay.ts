// Films that take turns: one plays to its end, then the next, and the light goes along. A pointer over one, a press or a
// swipe picks it. Each ends on the picture that stands there while it doesn't play.

/** How long the last picture of one is looked at before the next begins. */
const REST = 900;
/** How long a pointer has to stay on one: on its way across, it picks none. */
const MEANT = 110;

export function relay(box: HTMLElement, still: boolean): void {
	const turns = [...box.children].map((turn) => ({ turn: turn as HTMLElement, video: turn.querySelector("video")! }));
	/** Whose turn it is, whom the pointer is over, whether it is in view, and whether somebody stopped it. */
	let [at, over, seen, held] = [0, -1, false, still];
	let next: ReturnType<typeof setTimeout> | undefined;
	let meant: ReturnType<typeof setTimeout> | undefined;
	/** One beside the other, to be moved along by hand: then the one in front plays, again and again. */
	const isRow = () => box.scrollWidth > box.clientWidth + 1;

	const stop = document.createElement("button");
	stop.type = "button";
	const show = () => {
		stop.textContent = held ? "Play" : "Pause";
		stop.setAttribute("aria-label", held ? "Play these films" : "Pause these films");
	};
	box.parentElement!.querySelector(".head")!.append(stop);

	const run = () => {
		const { video } = turns[at]!;
		if (seen && !held) {
			void video.play().catch(() => undefined);
		} else {
			video.pause();
		}
	};
	const go = (to: number) => {
		clearTimeout(next);
		if (to !== at) {
			turns[at]!.video.pause();
		}
		at = to;
		for (const [n, { turn }] of turns.entries()) {
			turn.classList.toggle("on", n === at);
		}
		turns[at]!.video.currentTime = 0;
		// The one after it is there when it is needed.
		turns[(at + 1) % turns.length]!.video.preload = "auto";
		run();
	};

	for (const [n, { turn, video }] of turns.entries()) {
		video.addEventListener("ended", () => {
			next = setTimeout(() => n === at && go(over === n || isRow() ? n : (n + 1) % turns.length), REST);
		});
		// Its name is a button for who comes without a pointer.
		const name = turn.querySelector("h3")!;
		const button = document.createElement("button");
		button.type = "button";
		button.append(...name.childNodes);
		name.append(button);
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
	}
	stop.addEventListener("click", () => {
		held = !held;
		show();
		if (!held && turns[at]!.video.ended) {
			go(at);
		} else {
			run();
		}
	});
	let moved: ReturnType<typeof setTimeout> | undefined;
	box.addEventListener(
		"scroll",
		() => {
			clearTimeout(moved);
			moved = setTimeout(() => {
				const from = box.getBoundingClientRect().left;
				const away = turns.map(({ turn }) => Math.abs(turn.getBoundingClientRect().left - from));
				const front = away.indexOf(Math.min(...away));
				if (isRow() && front !== at) {
					go(front);
				}
			}, 140);
		},
		{ passive: true },
	);
	new IntersectionObserver(
		([entry]) => {
			seen = entry?.isIntersecting === true;
			if (seen && !held && turns[at]!.video.ended) {
				go(at);
			} else {
				run();
			}
		},
		{ threshold: 0.3 },
	).observe(box);
	show();
	for (const [n, { turn }] of turns.entries()) {
		turn.classList.toggle("on", n === at);
	}
}
