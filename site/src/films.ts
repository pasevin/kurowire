// The films of the page that go on by themselves while they are seen, and the promo, which has the window to itself.
import { sure } from "../../sure.ts";

/** Plays while it is seen, until somebody stops it; `still`: not before somebody asks for it. */
export function film(box: HTMLElement, still: boolean): void {
	const video = sure(box.querySelector("video"));
	const button = sure(box.querySelector("button"));
	let wanted = !still;
	const show = () => {
		const does = video.paused ? "Play" : "Pause";
		button.textContent = does;
		button.setAttribute("aria-label", `${does} the film`);
	};
	video.addEventListener("play", show);
	video.addEventListener("pause", show);
	button.addEventListener("click", () => {
		wanted = video.paused;
		if (wanted) {
			void video.play();
		} else {
			video.pause();
		}
	});
	new IntersectionObserver(
		([entry]) => {
			if (entry?.isIntersecting === true && wanted) {
				void video.play().catch(() => undefined);
			} else {
				video.pause();
			}
		},
		{ threshold: 0.35 },
	).observe(video);
	show();
}

/** The promo's dialog, and every button that opens it. */
export function cinema(): void {
	const dialog = sure(document.querySelector<HTMLDialogElement>("[data-cinema]"));
	const promo = sure(dialog.querySelector("video"));
	for (const button of document.querySelectorAll("[data-watch]")) {
		button.addEventListener("click", () => {
			dialog.showModal();
			promo.poster = sure(promo.dataset.poster);
			promo.currentTime = 0;
			void promo.play();
		});
	}
	sure(dialog.querySelector("[data-close]")).addEventListener("click", () => dialog.close());
	// What is around the film belongs to the dialog itself.
	dialog.addEventListener("click", ({ target }) => target === dialog && dialog.close());
	dialog.addEventListener("close", () => promo.pause());
}
