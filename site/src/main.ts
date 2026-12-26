// The page's few moving parts: the wire, the chat that comes apart, films that play while they are seen or take turns, and
// the promo.
import { kuro } from "./kuro.ts";
import { relay } from "./relay.ts";
import { untie } from "./untie.ts";
import { wire } from "./wire.ts";

const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

for (const film of document.querySelectorAll<HTMLElement>("[data-film]")) {
	const video = film.querySelector("video")!;
	const button = film.querySelector<HTMLButtonElement>("button")!;
	let wanted = !still;
	const show = () => {
		button.textContent = video.paused ? "Play" : "Pause";
		button.setAttribute("aria-label", `${video.paused ? "Play" : "Pause"} the film`);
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

for (const box of document.querySelectorAll<HTMLElement>("[data-relay]")) {
	relay(box, still);
}

wire();
untie();

const kuros = [...document.querySelectorAll<SVGSVGElement>("[data-kuro]")].map((svg) => ({ svg, ...kuro(svg, still) }));
// The address of the plugin is taken along: whoever stands beside it is glad.
document.querySelector(".block code")?.addEventListener("click", ({ currentTarget }) => {
	const block = (currentTarget as Element).closest(".block")!;
	for (const { svg, glad } of kuros) {
		if (block.contains(svg)) {
			glad();
		}
	}
});

const cinema = document.querySelector<HTMLDialogElement>("[data-cinema]");
const promo = cinema?.querySelector("video");
for (const button of document.querySelectorAll("[data-watch]")) {
	button.addEventListener("click", () => {
		cinema!.showModal();
		promo!.poster = promo!.dataset.poster!;
		promo!.currentTime = 0;
		void promo!.play();
	});
}
cinema?.querySelector("[data-close]")?.addEventListener("click", () => cinema.close());
cinema?.addEventListener("click", (event) => event.target === cinema && cinema.close());
cinema?.addEventListener("close", () => promo!.pause());
