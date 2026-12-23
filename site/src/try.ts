// The grid one can try: cards to drag, uplinks to draw and cut, and a job that goes round over them. Its lines are
// Kurowire's own (`routing.ts`); what the agents do is played, by the app's own rule: no uplink, no contact.
import type { Placed, Point, Side } from "../../geometry.ts";
import { elbow, routed, routeOf } from "../../routing.ts";

type Tone = "idle" | "working" | "waiting" | "answered" | "alone";
type Card = {
	readonly id: string;
	readonly name: string;
	readonly role: string;
	/** What it is asked to do, and what it says once it is done. */
	task: string;
	says: string;
	x: number;
	y: number;
	tone: Tone;
	words: string;
	element: HTMLElement;
};
type Flow = { readonly from: string; readonly to: string; readonly title: string };

const CREW = [
	{ id: "nova", name: "Nova", role: "Operator", at: [0.05, 0.37], small: [0.02, 0.02] },
	{ id: "kaito", name: "Kaito", role: "Builder", at: [0.4, 0.07], small: [0.55, 0.17] },
	{ id: "iris", name: "Iris", role: "Reviewer", at: [0.75, 0.2], small: [0.55, 0.42] },
	{ id: "mika", name: "Mika", role: "Designer", at: [0.4, 0.68], small: [0.02, 0.44] },
	{ id: "dex", name: "Dex", role: "Tester", at: [0.75, 0.74], small: [0.02, 0.72] },
] as const;
const EXTRA = [
	{ id: "quill", name: "Quill", role: "Writer" },
	{ id: "vex", name: "Vex", role: "Debugger" },
	{ id: "wren", name: "Wren", role: "Researcher" },
];
/** What each does in a job, and what it says once it is done. */
const JOBS: Record<string, { readonly said: string; readonly parts: Record<string, readonly [string, string]> }> = {
	feature: {
		said: "“Ship passwordless login.” The job is out.",
		parts: {
			kaito: ["Write the endpoint", "Endpoint is in"],
			iris: ["Read the diff", "One finding, fixed"],
			mika: ["Draw the screen", "Three states drawn"],
			dex: ["Break it", "Could not break it"],
			quill: ["Write the notes", "Notes are written"],
			vex: ["Find the slow query", "It was the index"],
			wren: ["Check the docs", "Docs agree"],
		},
	},
	party: {
		said: "“Plan mum’s 60th, 30 people.” The job is out.",
		parts: {
			kaito: ["Find a place", "The Old Orchard"],
			iris: ["Check the budget", "140 euros left"],
			mika: ["Plan the food", "One long table"],
			dex: ["What if it rains?", "There is a barn"],
			quill: ["Write the invites", "Thirty written"],
			vex: ["Who can’t come?", "Only Uncle Jo"],
			wren: ["Find her old band", "They are free"],
		},
	},
};
const LINKS = [
	["nova", "kaito"],
	["nova", "mika"],
	["kaito", "iris"],
	["mika", "dex"],
] as const;

const NS = "http://www.w3.org/2000/svg";
const keyOf = (a: string, b: string) => (a < b ? `${a} ${b}` : `${b} ${a}`);
const later = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

export function tryGrid(root: HTMLElement): void {
	const stage = root.querySelector<HTMLElement>("[data-stage]")!;
	const note = root.querySelector<HTMLElement>("[data-said]")!;
	const goes = [...root.querySelectorAll<HTMLButtonElement>("[data-go]")];
	const spawn = root.querySelector<HTMLButtonElement>("[data-spawn]")!;
	const svg = document.createElementNS(NS, "svg");
	svg.setAttribute("class", "wires");
	stage.append(svg);
	const labels = document.createElement("div");
	stage.append(labels);

	let cards: Card[] = [];
	let links = new Set<string>();
	let flows: Flow[] = [];
	let pulses: (Flow & { readonly id: number })[] = [];
	let dragging = new Set<string>();
	let loose: string | undefined;
	let target: string | undefined;
	let round = 0;

	const size = () => {
		const { offsetWidth: w = 0, offsetHeight: h = 0 } = cards[0]?.element ?? {};
		return { w: w || 190, h: h || 84 };
	};
	const placed = (): Placed[] => cards.map(({ id, x, y }) => ({ id, x, y, ...size() }));
	const of = (id: string) => cards.find((card) => card.id === id);

	const paint = () => {
		for (const card of cards) {
			card.element.style.transform = `translate(${card.x}px, ${card.y}px)`;
			card.element.dataset.tone = card.tone;
			card.element.toggleAttribute("data-target", card.id === target);
			card.element.querySelector("small")!.textContent = card.words;
		}
		const wires = [...links].map((key) => {
			const [a, b] = key.split(" ") as [string, string];
			return { key, a, b };
		});
		const routes = routed(placed(), wires, dragging);
		const parts: SVGElement[] = [];
		labels.replaceChildren();
		for (const route of routes) {
			const [a, b] = route.key.split(" ") as [string, string];
			const flow = flows.find((each) => keyOf(each.from, each.to) === route.key);
			const pulse = pulses.find((each) => keyOf(each.from, each.to) === route.key);
			const line = (className: string, back = false) => {
				const element = document.createElementNS(NS, "path");
				element.setAttribute("d", route.path);
				element.setAttribute("class", `${className}${back ? " back" : ""}`);
				parts.push(element);
				return element;
			};
			line(flow === undefined ? "strand" : "strand live");
			if (flow !== undefined) line("run", flow.from !== a);
			if (pulse !== undefined) {
				const element = line("pulse", pulse.from !== a);
				element.setAttribute("pathLength", "1");
			}
			const hit = line("hit");
			hit.setAttribute("role", "button");
			hit.setAttribute("tabindex", "0");
			hit.setAttribute("aria-label", `Cut the uplink between ${of(a)!.name} and ${of(b)!.name}`);
			hit.addEventListener("click", () => cut(route.key));
			hit.addEventListener("keydown", (event) => {
				if (event.key !== "Enter" && event.key !== " ") return;
				event.preventDefault();
				cut(route.key);
			});
			const words = pulse === undefined ? flow?.title : `${of(pulse.from)!.name} answered`;
			if (words === undefined) continue;
			const label = document.createElement("span");
			label.className = pulse === undefined ? "flow" : "flow back";
			label.textContent = words;
			label.style.left = `${route.middle.x}px`;
			label.style.top = `${route.middle.y}px`;
			labels.append(label);
		}
		if (loose !== undefined) {
			const element = document.createElementNS(NS, "path");
			element.setAttribute("d", loose);
			element.setAttribute("class", "loose");
			parts.push(element);
		}
		svg.replaceChildren(...parts);
	};

	const say = (words: string) => {
		note.textContent = words;
	};
	const cut = (key: string) => {
		const [a, b] = key.split(" ") as [string, string];
		if (flows.some((flow) => keyOf(flow.from, flow.to) === key))
			return say("Work is going over that one. Cut it when the answer is back.");
		links.delete(key);
		say(`Cut. ${of(a)!.name} and ${of(b)!.name} can't reach each other now.`);
		paint();
	};
	const join = (a: string, b: string) => {
		if (a === b || links.has(keyOf(a, b))) return;
		links.add(keyOf(a, b));
		say(`${of(a)!.name} and ${of(b)!.name} can talk now.`);
		paint();
	};

	const add = (crew: { id: string; name: string; role: string }, x: number, y: number) => {
		const element = document.createElement("div");
		element.className = "agent";
		element.tabIndex = 0;
		element.setAttribute("role", "group");
		element.setAttribute("aria-label", `${crew.name}. Arrow keys move it.`);
		element.innerHTML = `<i></i><b></b><em></em><small></small><button type="button" class="plug" tabindex="-1" aria-hidden="true"></button>`;
		element.querySelector("b")!.textContent = crew.name;
		element.querySelector("em")!.textContent = crew.role;
		element.toggleAttribute("data-lead", crew.id === "nova");
		const card: Card = { ...crew, task: "", says: "", x, y, tone: "idle", words: "Ready", element };
		stage.append(element);
		cards.push(card);
		element.addEventListener("pointerdown", (event) => grab(card, event));
		element.addEventListener("keydown", (event) => {
			const step = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[event.key];
			if (step === undefined) return;
			event.preventDefault();
			move(card, card.x + step[0]!, card.y + step[1]!);
			paint();
		});
		return card;
	};
	const move = (card: Card, x: number, y: number) => {
		const { w, h } = size();
		card.x = Math.round(Math.max(4, Math.min(stage.clientWidth - w - 4, x)));
		card.y = Math.round(Math.max(4, Math.min(stage.clientHeight - h - 4, y)));
	};

	const grab = (card: Card, event: PointerEvent) => {
		if (event.button !== 0) return;
		const box = stage.getBoundingClientRect();
		const at = (of: PointerEvent): Point => ({ x: of.clientX - box.left, y: of.clientY - box.top });
		const from = at(event);
		const [x, y] = [card.x, card.y];
		const linking = (event.target as Element).closest(".plug") !== null;
		event.preventDefault();
		card.element.focus({ preventScroll: true });
		card.element.setPointerCapture(event.pointerId);
		const under = (to: Point) => {
			const { w, h } = size();
			return cards.find(
				(each) => each !== card && to.x >= each.x && to.x <= each.x + w && to.y >= each.y && to.y <= each.y + h,
			);
		};
		const onMove = (next: PointerEvent) => {
			const to = at(next);
			if (linking) {
				const { w, h } = size();
				const over = under(to);
				target = over?.id;
				const end: Point = over === undefined ? to : { x: over.x + (over.x > card.x ? 0 : w), y: over.y + h / 2 };
				const side: Side = end.x >= card.x + w ? "right" : "left";
				loose = routeOf(
					"loose",
					elbow(
						{ side, at: { x: side === "right" ? card.x + w : card.x, y: card.y + h / 2 } },
						{ side: side === "right" ? "left" : "right", at: end },
					),
				).path;
			} else {
				dragging = new Set([card.id]);
				move(card, x + to.x - from.x, y + to.y - from.y);
			}
			paint();
		};
		const onUp = (last: PointerEvent) => {
			card.element.removeEventListener("pointermove", onMove);
			card.element.removeEventListener("pointerup", onUp);
			card.element.removeEventListener("pointercancel", onUp);
			const over = linking ? under(at(last)) : undefined;
			dragging = new Set();
			loose = undefined;
			target = undefined;
			if (over !== undefined) join(card.id, over.id);
			paint();
		};
		card.element.addEventListener("pointermove", onMove);
		card.element.addEventListener("pointerup", onUp);
		card.element.addEventListener("pointercancel", onUp);
	};

	const set = (card: Card, tone: Tone, words: string) => {
		card.tone = tone;
		card.words = words;
	};
	/** Gives `card` its task, and has it ask on whom only it reaches; done once its answer is back. */
	const work = async (card: Card, from: Card | undefined, asked: Set<string>, mine: number): Promise<number> => {
		const flow = from === undefined ? undefined : { from: from.id, to: card.id, title: card.task };
		if (flow !== undefined) flows = [...flows, flow];
		set(card, "working", from === undefined ? "Splitting the work" : card.task);
		paint();
		await later(900 + Math.random() * 1_300);
		if (mine !== round) return 0;
		const next = cards.filter((each) => !asked.has(each.id) && links.has(keyOf(card.id, each.id)));
		for (const each of next) asked.add(each.id);
		let answers = 0;
		if (next.length > 0) {
			set(card, "waiting", `Waiting on ${next.length === 1 ? next[0]!.name : `${next.length} agents`}`);
			const back = await Promise.all(next.map((each) => work(each, card, asked, mine)));
			if (mine !== round) return 0;
			answers = back.reduce((sum, each) => sum + each, 0);
			set(card, "working", "Putting it together");
			paint();
			await later(700);
			if (mine !== round) return 0;
		}
		if (flow === undefined || from === undefined) return answers;
		flows = flows.filter((each) => each !== flow);
		set(card, "answered", card.says);
		const pulse = { from: card.id, to: from.id, title: "", id: Math.random() };
		pulses = [...pulses, pulse];
		paint();
		await later(1_000);
		pulses = pulses.filter((each) => each !== pulse);
		if (mine === round) paint();
		return answers + 1;
	};
	const run = async (name: string) => {
		const job = JOBS[name]!;
		const mine = ++round;
		flows = [];
		pulses = [];
		for (const card of cards) {
			set(card, "idle", "Ready");
			[card.task, card.says] = job.parts[card.id] ?? ["", ""];
		}
		for (const go of goes) go.disabled = true;
		const operator = of("nova")!;
		const asked = new Set(["nova"]);
		say(job.said);
		const answers = await work(operator, undefined, asked, mine);
		if (mine !== round) return;
		const alone = cards.filter((card) => !asked.has(card.id));
		for (const card of alone) set(card, "alone", "No uplink");
		set(operator, answers === 0 ? "alone" : "answered", answers === 0 ? "Reaches nobody" : "One result");
		const names = alone.map((card) => card.name);
		say(
			answers === 0
				? "Nova reaches nobody. Draw a line from its dot."
				: `${answers} answer${answers === 1 ? "" : "s"}, one result.${names.length === 0 ? "" : ` ${names.join(" and ")} sat it out: no line reaches ${names.length === 1 ? "it" : "them"}.`}`,
		);
		for (const go of goes) go.disabled = false;
		paint();
	};

	const reset = () => {
		round++;
		for (const card of cards) card.element.remove();
		cards = [];
		flows = [];
		pulses = [];
		links = new Set(LINKS.map(([a, b]) => keyOf(a, b)));
		const small = stage.clientWidth < 620;
		for (const { at, small: tight, ...crew } of CREW) {
			const [x, y] = small ? tight : at;
			add(crew, x * stage.clientWidth, y * stage.clientHeight);
		}
		for (const card of cards) move(card, card.x, card.y);
		for (const go of goes) go.disabled = false;
		spawn.disabled = false;
		say("Drag a card, cut a line, or draw one from a card’s dot.");
		paint();
	};
	for (const go of goes) go.addEventListener("click", () => void run(go.dataset.go!));
	root.querySelector("[data-reset]")!.addEventListener("click", reset);
	spawn.addEventListener("click", () => {
		const next = EXTRA.find((each) => of(each.id) === undefined);
		if (next === undefined) return;
		const { w, h } = size();
		// The first free spot, looking from the middle.
		const spots = [0.4, 0.08, 0.75, 0.2, 0.6].flatMap((x) => [0.38, 0.05, 0.75, 0.55].map((y) => [x, y] as const));
		const free = spots.find(([x, y]) => {
			const [left, top] = [x * stage.clientWidth, y * stage.clientHeight];
			return cards.every(
				(card) =>
					left + w + 14 < card.x || left > card.x + w + 14 || top + h + 14 < card.y || top > card.y + h + 14,
			);
		}) ?? [0.4, 0.4];
		const card = add(next, free[0] * stage.clientWidth, free[1] * stage.clientHeight);
		move(card, card.x, card.y);
		links.add(keyOf("nova", next.id));
		say(`${next.name} is on the grid, with a line to Nova.`);
		spawn.disabled = EXTRA.every((each) => of(each.id) !== undefined);
		paint();
	});

	let width = 0;
	new ResizeObserver(() => {
		if (Math.abs(stage.clientWidth - width) < 40) return;
		width = stage.clientWidth;
		reset();
	}).observe(stage);

	// Once in view it shows what it does, unless someone began already.
	const seen = new IntersectionObserver(
		([entry]) => {
			if (entry?.isIntersecting !== true) return;
			seen.disconnect();
			if (round <= 1 && !matchMedia("(prefers-reduced-motion: reduce)").matches) void run("feature");
		},
		{ threshold: 0.6 },
	);
	seen.observe(stage);
}
