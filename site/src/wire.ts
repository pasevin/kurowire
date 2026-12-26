// The black wire: down the page's side, a branch to every part that has a port, lit as far as the reader has come.

import { rounded } from "../../routing/lines.ts";
import { sure } from "../../sure.ts";

const NS = "http://www.w3.org/2000/svg";
/** Lies over all of `part`, for those who look. */
function layer(part: HTMLElement, className: string): SVGSVGElement {
	const svg = document.createElementNS(NS, "svg");
	svg.setAttribute("class", `wire ${className}`);
	svg.setAttribute("aria-hidden", "true");
	part.append(svg);
	return svg;
}
function path(className: string, d = ""): SVGPathElement {
	const element = document.createElementNS(NS, "path");
	element.setAttribute("class", className);
	element.setAttribute("d", d);
	return element;
}
const rectOf = (selector: string) => sure(document.querySelector(selector)).getBoundingClientRect();

export function wire(still: boolean): void {
	const night = sure(document.querySelector<HTMLElement>("[data-night]"));
	const drawCord = cordOver(sure(document.querySelector<HTMLElement>("[data-hero]")));
	const svg = layer(night, "wire-night");
	let lines = drawLines(svg, night, drawCord());
	const show = () => light(lines, night, still);
	const draw = () => {
		lines = drawLines(svg, night, drawCord());
		show();
	};
	show();
	let due = 0;
	addEventListener(
		"scroll",
		() => {
			cancelAnimationFrame(due);
			due = requestAnimationFrame(show);
		},
		{ passive: true },
	);
	new ResizeObserver(() => requestAnimationFrame(draw)).observe(document.body);
	void document.fonts.ready.then(draw);
	requestAnimationFrame(() => document.documentElement.classList.add("plugged"));
}

/**
 * In the red: from the mark, round the words, into the picture. What it gives back draws it, as often as something on the
 * page moves, and says how far from the left it comes down.
 */
function cordOver(hero: HTMLElement): () => number {
	const svg = layer(hero, "wire-black");
	const cord = path("cord");
	cord.setAttribute("pathLength", "1");
	const head = document.createElementNS(NS, "rect");
	head.setAttribute("class", "plughead");
	head.setAttribute("width", "46");
	head.setAttribute("height", "30");
	svg.append(cord, head);
	return () => {
		const { left, top, width, height } = hero.getBoundingClientRect();
		const mark = rectOf("[data-mark]");
		const film = rectOf("[data-first-port]");
		const words = sure(document.querySelector("[data-hero-words]"));
		const gutter = mark.left + mark.width / 2 - left;
		const end = { x: film.left + film.width / 2 - left, y: film.top - top };
		// Half way through the room under the words.
		const under = Number.parseFloat(getComputedStyle(words).paddingBottom);
		const turn = end.y - (end.y - (words.getBoundingClientRect().bottom - top) + under) / 2;
		svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
		cord.setAttribute(
			"d",
			rounded([{ x: gutter, y: mark.bottom - top + 4 }, { x: gutter, y: turn }, { x: end.x, y: turn }, end]),
		);
		head.setAttribute("x", `${end.x - 23}`);
		head.setAttribute("y", `${end.y - 38}`);
		return gutter;
	};
}

/** What is lit as one reads. */
interface Lines {
	/** All the way down; where it begins, as if the way over to the side went down, too; and how long it is. */
	readonly trunk: SVGPathElement;
	readonly top: number;
	readonly length: number;
	/** Where the light reaches a port, and the branch to it; the last one is where the trunk ends. */
	readonly ports: readonly { readonly y: number; readonly port: HTMLElement; readonly branch?: SVGPathElement }[];
}

/** In the dark: out of the picture, over to `x`, and from there down to the last port, with a branch to each other. */
function drawLines(svg: SVGSVGElement, night: HTMLElement, x: number): Lines {
	const box = night.getBoundingClientRect();
	const out = rectOf("[data-out-port]");
	const from = { x: out.left + out.width / 2 - box.left, y: out.bottom - box.top };
	const turn = from.y + 34;
	const ports = [...night.querySelectorAll<HTMLElement>("[data-port]")].map((port) => {
		const place = port.getBoundingClientRect();
		const down =
			port.dataset.port === "top" ? Number.parseFloat(getComputedStyle(port).fontSize) * 0.8 : place.height / 2;
		return { port, x: place.left - box.left, y: place.top + down - box.top };
	});
	const last = sure(ports.pop());
	const spine = rounded([from, { x: from.x, y: turn }, { x, y: turn }, { x, y: last.y }, { x: last.x, y: last.y }]);
	const trunk = path("line lit", spine);
	const branches = ports.map(({ port, x: to, y }) => {
		const way = rounded([
			{ x, y: y - 26 },
			{ x, y },
			{ x: to, y },
		]);
		const branch = path("line lit", way);
		branch.setAttribute("pathLength", "1");
		return { y, port, branch, dark: path("line", way) };
	});
	svg.setAttribute("viewBox", `0 0 ${box.width} ${box.height}`);
	svg.replaceChildren(path("line", spine), ...branches.flatMap(({ dark, branch }) => [dark, branch]), trunk);
	const length = trunk.getTotalLength();
	trunk.style.strokeDasharray = `${length}`;
	return { trunk, top: turn - (from.x - x), length, ports: [...branches, last] };
}

function light({ trunk, top, length, ports }: Lines, night: HTMLElement, still: boolean): void {
	// The light runs a little above the bottom of what is read.
	const reached = still ? Number.POSITIVE_INFINITY : innerHeight * 0.72 - night.getBoundingClientRect().top;
	const done = Math.max(0, Math.min(length, reached - top));
	trunk.style.strokeDashoffset = `${length - done}`;
	for (const { y, port, branch } of ports) {
		const on = reached >= y;
		branch?.classList.toggle("on", on);
		port.toggleAttribute("data-lit", on);
	}
}
