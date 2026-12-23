// The page's few moving parts: the uplink down its side, the grid to try, films that play while
// they are seen, the words one reads it in, and the two looks.
import { spine } from "./spine.ts";
import { tryGrid } from "./try.ts";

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
spine();

// In plain words or a developer's: kept, and the whole page follows.
const KEY = "words";
const say = (words: string) => {
	document.body.dataset.words = words;
	for (const button of document.querySelectorAll<HTMLElement>("[data-say]"))
		button.setAttribute("aria-pressed", `${button.dataset.say === words}`);
};
for (const button of document.querySelectorAll<HTMLElement>("[data-say]"))
	button.addEventListener("click", () => {
		say(button.dataset.say!);
		localStorage.setItem(KEY, button.dataset.say!);
	});
say(localStorage.getItem(KEY) === "dev" ? "dev" : "plain");

const COPY =
	'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4V4h11v1"/></svg>';
for (const line of document.querySelectorAll<HTMLElement>(".asks-for li")) {
	const words = line.textContent!;
	const button = document.createElement("button");
	button.type = "button";
	button.setAttribute("aria-label", `Copy: ${words}`);
	button.innerHTML = COPY;
	button.addEventListener("click", async () => {
		await navigator.clipboard.writeText(words);
		button.dataset.done = "";
		setTimeout(() => delete button.dataset.done, 1_600);
	});
	line.append(button);
}

const cinema = document.querySelector<HTMLDialogElement>("[data-cinema]");
const reel = cinema?.querySelector("video");
for (const button of document.querySelectorAll("[data-watch]"))
	button.addEventListener("click", () => {
		cinema!.showModal();
		reel!.currentTime = 0;
		void reel!.play();
	});
cinema?.querySelector("[data-close]")?.addEventListener("click", () => cinema.close());
cinema?.addEventListener("click", (event) => event.target === cinema && cinema.close());
cinema?.addEventListener("close", () => reel!.pause());
