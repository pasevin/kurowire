// The uplink through the page: down its left edge, a branch to each part, lit as far as the reader has come.
import type { Point } from "../../geometry.ts";
import { rounded } from "../../routing.ts";

const NS = "http://www.w3.org/2000/svg";
const make = (name: string, attributes: Record<string, string>) => {
	const element = document.createElementNS(NS, name);
	for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
	return element;
};

export function spine(): void {
	const svg = document.querySelector<SVGElement>("[data-spine]")!;
	type Branch = { readonly y: number; readonly lit: SVGPathElement; readonly dot: SVGElement };
	let branches: Branch[] = [];
	let trunk: { readonly lit: SVGPathElement; readonly top: number; readonly length: number } | undefined;

	const draw = () => {
		svg.replaceChildren();
		branches = [];
		const page = document.body.getBoundingClientRect();
		svg.setAttribute("height", `${page.height}`);
		const ports = [...document.querySelectorAll<HTMLElement>("[data-port]")].map((port) => {
			const box = port.getBoundingClientRect();
			// A heading is reached at the middle of its first line, a frame near its top.
			const line = Number.parseFloat(getComputedStyle(port).lineHeight) || 60;
			const y = box.top - page.top + (port.dataset.port === "top" ? 46 : Math.min(box.height, line) / 2);
			return { x: box.left - page.left, y };
		});
		const first = ports[0];
		const last = ports.at(-1);
		if (first === undefined || last === undefined) return;
		const x = Math.round(first.x * 0.42);
		const line = (points: readonly Point[], className: string) => {
			const path = make("path", { d: rounded(points), class: className }) as SVGPathElement;
			svg.append(path);
			return path;
		};
		const down = [
			{ x, y: first.y },
			{ x, y: last.y },
		];
		line(down, "");
		for (const port of ports)
			line(
				[
					{ x, y: port.y },
					{ x: port.x - 13, y: port.y },
				],
				"",
			);
		const lit = line(down, "lit");
		const length = last.y - first.y;
		lit.style.strokeDasharray = `${length}`;
		trunk = { lit, top: first.y, length };
		branches = ports.map((port) => {
			const branch = line(
				[
					{ x, y: port.y },
					{ x: port.x - 13, y: port.y },
				],
				"lit",
			);
			const long = Math.max(1, port.x - 13 - x);
			branch.style.strokeDasharray = `${long}`;
			branch.style.transition = "stroke-dashoffset 420ms ease-out";
			branch.style.strokeDashoffset = `${long}`;
			const dot = make("circle", { cx: `${port.x - 13}`, cy: `${port.y}`, r: "5" }) as SVGElement;
			svg.append(dot);
			return { y: port.y, lit: branch, dot };
		});
		light();
	};
	const light = () => {
		if (trunk === undefined) return;
		const read = window.scrollY + window.innerHeight * 0.62;
		trunk.lit.style.strokeDashoffset = `${Math.max(0, trunk.length - Math.max(0, read - trunk.top))}`;
		for (const { y, lit, dot } of branches) {
			const on = y <= read;
			lit.style.strokeDashoffset = on ? "0" : lit.style.strokeDasharray;
			dot.classList.toggle("on", on);
		}
	};
	let due = 0;
	window.addEventListener("scroll", () => {
		cancelAnimationFrame(due);
		due = requestAnimationFrame(light);
	});
	new ResizeObserver(draw).observe(document.body);
	document.fonts.ready.then(draw);
	draw();
}
