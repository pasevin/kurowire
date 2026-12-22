// The page's few moving parts: the wire, the grid to try, films that play while they are seen, and the two looks.
import { tryGrid } from "./try.ts";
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
		if (wanted) void video.play();
		else video.pause();
	});
	new IntersectionObserver(
		([entry]) => {
			if (entry?.isIntersecting === true && wanted) void video.play().catch(() => {});
			else video.pause();
		},
		{ threshold: 0.35 },
	).observe(video);
	show();
}

const looks = document.querySelector<HTMLElement>("[data-looks]");
const slide = looks?.querySelector<HTMLInputElement>("input");
slide?.addEventListener("input", () => looks!.style.setProperty("--at", `${slide.value}%`));

const grid = document.querySelector<HTMLElement>("[data-try]");
if (grid !== null) tryGrid(grid);
wire();
