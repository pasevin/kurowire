// The black wire: down the page's side, a branch to every part that has a port, lit as far as the reader has come.
import { rounded } from "../../routing.ts";

const NS = "http://www.w3.org/2000/svg";
const path = (className: string) => {
	const element = document.createElementNS(NS, "path");
	element.setAttribute("class", className);
	return element;
};

export function wire(): void {
	const night = document.querySelector<HTMLElement>("[data-night]")!;
	const hero = document.querySelector<HTMLElement>("[data-hero]")!;
	const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

	// In the red: from the mark, round the words, into the picture.
	const black = document.createElementNS(NS, "svg");
	black.setAttribute("class", "wire wire-black");
	black.setAttribute("aria-hidden", "true");
	const cord = path("cord");
	const head = document.createElementNS(NS, "rect");
	head.setAttribute("class", "plughead");
	head.setAttribute("width", "46");
	head.setAttribute("height", "30");
	black.append(cord, head);
	hero.append(black);

	const lines = document.createElementNS(NS, "svg");
	lines.setAttribute("class", "wire wire-night");
	lines.setAttribute("aria-hidden", "true");
	night.append(lines);

	interface Branch {
		readonly y: number;
		readonly lit: SVGPathElement;
		readonly port: HTMLElement;
	}
	let branches: Branch[] = [];
	let trunk: { readonly lit: SVGPathElement; readonly top: number; readonly length: number } | undefined;

	const draw = () => {
		const top = hero.getBoundingClientRect();
		const mark = document.querySelector("[data-mark]")!.getBoundingClientRect();
		const film = document.querySelector("[data-first-port]")!.getBoundingClientRect();
		const words = document.querySelector("[data-hero-words]")!.getBoundingClientRect();
		const under = Number.parseFloat(getComputedStyle(document.querySelector("[data-hero-words]")!).paddingBottom);
		const gutter = mark.left + mark.width / 2 - top.left;
		const end = { x: film.left + film.width / 2 - top.left, y: film.top - top.top };
		// Half way through the room under the words.
		const turn = end.y - (end.y - (words.bottom - top.top) + under) / 2;
		black.setAttribute("viewBox", `0 0 ${top.width} ${top.height}`);
		cord.setAttribute(
			"d",
			rounded([{ x: gutter, y: mark.bottom - top.top + 4 }, { x: gutter, y: turn }, { x: end.x, y: turn }, end]),
		);
		cord.setAttribute("pathLength", "1");
		head.setAttribute("x", `${end.x - 23}`);
		head.setAttribute("y", `${end.y - 38}`);

		const box = night.getBoundingClientRect();
		lines.setAttribute("viewBox", `0 0 ${box.width} ${box.height}`);
		lines.replaceChildren();
		const ports = [...night.querySelectorAll<HTMLElement>("[data-port]")];
		const x = gutter;
		const first = document.querySelector("[data-out-port]")!.getBoundingClientRect();
		const from = { x: first.left + first.width / 2 - box.left, y: first.bottom - box.top };
		const at = ports.map((port) => {
			const place = port.getBoundingClientRect();
			const down =
				port.dataset.port === "top" ? Number.parseFloat(getComputedStyle(port).fontSize) * 0.8 : place.height / 2;
			return { port, x: place.left - box.left, y: place.top + down - box.top };
		});
		const last = at.at(-1)!;
		const spine = rounded([
			from,
			{ x: from.x, y: from.y + 34 },
			{ x, y: from.y + 34 },
			{ x, y: last.y },
			{ x: last.x, y: last.y },
		]);
		const [base, lit] = [path("line"), path("line lit")];
		for (const each of [base, lit]) {
			each.setAttribute("d", spine);
		}
		lines.append(base);
		branches = at.slice(0, -1).map(({ port, x: to, y }) => {
			const [under, over] = [path("line"), path("line lit")];
			for (const each of [under, over]) {
				each.setAttribute(
					"d",
					rounded([
						{ x, y: y - 26 },
						{ x, y },
						{ x: to, y },
					]),
				);
				each.setAttribute("pathLength", "1");
			}
			lines.append(under, over);
			return { y, lit: over, port };
		});
		branches.push({ y: last.y, lit, port: last.port });
		lines.append(lit);
		const length = lit.getTotalLength();
		lit.style.strokeDasharray = `${length}`;
		trunk = { lit, top: from.y + 34 - (from.x - x), length };
		light();
	};

	const light = () => {
		if (trunk === undefined) {
			return;
		}
		const box = night.getBoundingClientRect();
		// The light runs a little above the bottom of what is read.
		const reached = still ? Number.POSITIVE_INFINITY : innerHeight * 0.72 - box.top;
		const done = Math.max(0, Math.min(trunk.length, reached - trunk.top));
		trunk.lit.style.strokeDashoffset = `${trunk.length - done}`;
		for (const { y, lit, port } of branches) {
			const on = reached >= y;
			if (lit !== trunk.lit) {
				lit.classList.toggle("on", on);
			}
			port.toggleAttribute("data-lit", on);
		}
	};

	let due = 0;
	const again = () => {
		cancelAnimationFrame(due);
		due = requestAnimationFrame(light);
	};
	addEventListener("scroll", again, { passive: true });
	const measure = new ResizeObserver(() => requestAnimationFrame(draw));
	measure.observe(document.body);
	void document.fonts.ready.then(draw);
	draw();
	requestAnimationFrame(() => document.documentElement.classList.add("plugged"));
}
