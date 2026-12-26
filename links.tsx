// The links: right-angled lines around the cards. One an open task goes over is lit and flows from who gave it to
// who does it, with the work's name on it; a message runs along as a pulse. A press on a link shows what went over it
// last and takes it off.

import { Button } from "@earendil-works/elanor-react";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { isCollapsed, useCollapses } from "./collapsed.ts";
import type { Link, Task, Traffic } from "./contract.ts";
import type { Placed } from "./geometry.ts";
import styles from "./kurowire.module.css";
import { useKurowire } from "./kurowire.ts";
import { type Route, routed, type Wire } from "./routing.ts";
import { useBoxes, useCamera } from "./stores.ts";
import { sure } from "./sure.ts";

/** How long a message's pulse and words show. */
const PULSE_MS = 2600;

const keyOf = (a: string, b: string) => (a < b ? `${a} ${b}` : `${b} ${a}`);

/** Something under way or just said between two agents, and the wire it is drawn on. */
interface Flow {
	readonly wire: string;
	readonly back: boolean;
}

export function Links({
	picked,
	onPick,
	loose,
}: {
	readonly picked: string | undefined;
	readonly onPick: (key: string | undefined) => void;
	/** The path of a link being drawn. */
	readonly loose: string | undefined;
}) {
	const { data, boxes, camera, sector, acts, mayEdit, hinted } = useKurowire();
	const version = useBoxes(boxes);
	const pulses = usePulses(data.traffic);
	const { agents, cells, links, tasks } = data;

	// biome-ignore lint/correctness/useExhaustiveDependencies: `version` stands for what `boxes` holds.
	const placed = useMemo((): readonly Placed[] => boxes.all(), [boxes, version]);
	/** Where an end is drawn: an agent in a cell is a row of its card. */
	const drawnAt = useMemo(() => {
		const known = new Set(cells.map(({ id }) => id));
		const cellOf = new Map(
			agents.flatMap(({ id, cell }) => (cell !== null && known.has(cell) ? [[id as string, cell]] : [])),
		);
		return (id: string) => cellOf.get(id) ?? id;
	}, [agents, cells]);

	/** The link between two agents, their cells' included; none (another sector's): a line of its own. */
	const wireOf = useMemo(
		() =>
			(from: string, to: string): Flow => {
				const [a, b] = [drawnAt(from), drawnAt(to)];
				return { wire: keyOf(a, b), back: a > b };
			},
		[drawnAt],
	);

	const open = useMemo(() => tasks.filter((task) => task.state === "open"), [tasks]);
	const wires = useMemo(() => {
		const ids = new Set(placed.map((box) => box.id));
		const all = new Map<string, Wire & { readonly own: Link | undefined }>();
		const add = (from: string, to: string, own: Link | undefined) => {
			const ends = [drawnAt(from), drawnAt(to)].sort();
			const [a, b] = ends as [string, string];
			// Within a cell its own line shows what goes between two.
			if (a === b || !ids.has(a) || !ids.has(b)) {
				return;
			}
			const key = keyOf(a, b);
			const there = all.get(key);
			// The cell's own link stands for those of single agents in it.
			if (there === undefined || (own !== undefined && (there.own === undefined || (own.a === a && own.b === b)))) {
				all.set(key, { key, a, b, own });
			}
		};
		for (const link of links) {
			add(link.a, link.b, link);
		}
		// Work and words between two with no link drawn between them.
		for (const { from, to } of [...open, ...pulses]) {
			if (!all.has(wireOf(from, to).wire)) {
				add(from, to, undefined);
			}
		}
		return all;
	}, [links, open, pulses, placed, wireOf, drawnAt]);
	// biome-ignore lint/correctness/useExhaustiveDependencies: `version` stands for what is dragged.
	const routes = useMemo(() => routed(placed, [...wires.values()], boxes.dragging), [placed, wires, boxes, version]);

	const isFar = useCamera(camera, ({ far }) => far);
	useCollapses();
	const flows = new Map<string, { readonly task: Task; readonly back: boolean; readonly more: number }>();
	for (const task of open) {
		const { wire, back } = wireOf(task.from, task.to);
		const there = flows.get(wire);
		flows.set(wire, there === undefined ? { task, back, more: 0 } : { ...there, more: there.more + 1 });
	}
	const nameOf = (id: string) =>
		agents.find((agent) => agent.id === id)?.name ??
		cells.find((cell) => cell.id === id)?.name ??
		data.pins.find((pin) => pin.id === id)?.name ??
		"";
	const leads = useMemo(() => new Set<string>(agents.flatMap(({ id, operator }) => (operator ? [id] : []))), [agents]);
	const chosen = routes.find((route) => route.key === picked);
	const chosenLink = picked === undefined ? undefined : wires.get(picked)?.own;
	return (
		<>
			<svg className={styles.links} data-kurowire-sector={sector}>
				<title>Uplinks</title>
				{routes.map((route) => {
					const wire = sure(wires.get(route.key));
					const flow = flows.get(route.key);
					return (
						<Line
							back={flow?.back ?? false}
							from={originOf(route.points, wire, leads)}
							flowing={flow !== undefined}
							hinted={hinted.has(wire.a) || hinted.has(wire.b)}
							key={route.key}
							label={`Uplink between ${nameOf(wire.a)} and ${nameOf(wire.b)}`}
							onPick={wire.own === undefined ? undefined : onPick}
							own={wire.own !== undefined}
							path={route.path}
							picked={route.key === picked}
							wire={route.key}
						/>
					);
				})}
				{pulses.map((pulse) => {
					const { wire, back } = wireOf(pulse.from, pulse.to);
					const route = routes.find((each) => each.key === wire);
					return route === undefined ? null : (
						<path
							className={styles.pulse}
							d={route.path}
							data-back={back ? "" : undefined}
							data-kind={pulse.kind}
							key={pulse.id}
							pathLength={1}
						/>
					);
				})}
				{loose === undefined ? null : <path className={styles.loose} d={loose} />}
			</svg>
			{routes.map((route) => {
				const flow = flows.get(route.key);
				if (flow === undefined || isFar) {
					return null;
				}
				// The card of who has the task says it already, unless it shows the conversation.
				const { to } = flow.task;
				if (drawnAt(to) !== to || isCollapsed({ id: to, kind: "agent" })) {
					return null;
				}
				return (
					<button
						className={styles.flowLabel}
						data-kurowire-flow={flow.task.title}
						key={`flow ${route.key}`}
						onClick={() => onPick(route.key)}
						onPointerDown={(event) => event.stopPropagation()}
						style={{ left: route.middle.x, top: route.middle.y }}
						type="button"
					>
						<span className={styles.dot} data-tone="working" />
						<span>{flow.task.title}</span>
						{flow.more > 0 ? <b>+{flow.more}</b> : null}
					</button>
				);
			})}
			<PulseWords flows={flows} pulses={pulses} routes={routes} wireOf={wireOf} />
			{chosen === undefined || chosenLink === undefined ? null : (
				<div
					className={styles.linkCard}
					data-kurowire-solid=""
					style={{ left: chosen.middle.x, top: chosen.middle.y }}
				>
					<strong>
						{nameOf(chosenLink.a)} <span>and</span> {nameOf(chosenLink.b)}
					</strong>
					<Between link={chosenLink} />
					<div className={styles.actions}>
						<Button density="compact" hierarchy="tertiary" onClick={() => onPick(undefined)}>
							Close
						</Button>
						{mayEdit ? (
							<Button
								data-kurowire-cut=""
								density="compact"
								hierarchy="secondary"
								onClick={() => {
									onPick(undefined);
									acts.unlink(chosenLink.a, chosenLink.b);
								}}
								semantic="negative"
							>
								Cut uplink
							</Button>
						) : null}
					</div>
				</div>
			)}
		</>
	);
}

/** The size of the ring where a link leaves the agent that leads. */
const RING = 4.5;
/** The end of `wire` at the agent that leads the other. */
const originOf = (points: Route["points"], { a, b }: Wire, leads: ReadonlySet<string>): string => {
	if (leads.has(a) === leads.has(b)) {
		return "";
	}
	const [at, next] = leads.has(a) ? [points[0], points[1]] : [points.at(-1), points.at(-2)];
	if (at === undefined || next === undefined) {
		return "";
	}
	// Beside the card, not under it.
	return `${at.x + Math.sign(next.x - at.x) * RING} ${at.y + Math.sign(next.y - at.y) * RING}`;
};

const Line = memo(function Line(props: {
	readonly wire: string;
	readonly path: string;
	readonly own: boolean;
	readonly flowing: boolean;
	readonly back: boolean;
	readonly picked: boolean;
	/** Whether it goes to a card a press would fold away. */
	readonly hinted: boolean;
	readonly label: string;
	/** Where it leaves who leads the other, as `x y`; `""`: neither does. */
	readonly from: string;
	readonly onPick: ((key: string | undefined) => void) | undefined;
}) {
	const { wire, path, own, flowing, back, picked, hinted, label, from, onPick } = props;
	const [x, y] = from.split(" ");
	const line = useRef<SVGGElement>(null);
	// Every line steps on the same beat: the page is drawn anew for all of them at once, not for each in its own time.
	useEffect(() => {
		if (flowing) {
			for (const each of line.current?.getAnimations({ subtree: true }) ?? []) {
				each.startTime = 0;
			}
		}
	}, [flowing]);
	return (
		<g
			ref={line}
			data-flowing={flowing ? "" : undefined}
			data-hint={hinted ? "" : undefined}
			data-own={own ? "" : undefined}
			data-picked={picked ? "" : undefined}
		>
			<path className={styles.glow} d={path} />
			<path className={styles.wire} d={path} />
			{flowing ? <path className={styles.flow} d={path} data-back={back ? "" : undefined} /> : null}
			{from === "" ? null : <circle className={styles.origin} cx={x} cy={y} r={RING} />}
			{onPick === undefined ? null : (
				// biome-ignore lint/a11y/useSemanticElements: an SVG path can't be a <button>.
				<path
					aria-label={label}
					className={styles.hit}
					d={path}
					data-kurowire-link={wire}
					data-kurowire-solid=""
					onClick={() => onPick(picked ? undefined : wire)}
					onKeyDown={(event) => {
						if (event.key !== "Enter" && event.key !== " ") {
							return;
						}
						event.preventDefault();
						onPick(picked ? undefined : wire);
					}}
					role="button"
					tabIndex={0}
				/>
			)}
		</g>
	);
});

/** The words of a message as it passes, unless the line is named by an open task already. */
function PulseWords({
	pulses,
	routes,
	flows,
	wireOf,
}: {
	readonly pulses: readonly Traffic[];
	readonly routes: readonly Route[];
	readonly flows: ReadonlyMap<string, unknown>;
	readonly wireOf: (from: string, to: string) => Flow;
}) {
	// One line's newest: several at once would lie over each other.
	const newest = new Map(pulses.map((pulse) => [wireOf(pulse.from, pulse.to).wire, pulse]));
	return [...newest].map(([wire, pulse]) => {
		const route = routes.find((each) => each.key === wire);
		if (route === undefined || (pulse.kind === "task" && flows.has(wire))) {
			return null;
		}
		return (
			<div
				className={styles.pulseWords}
				data-kind={pulse.kind}
				data-kurowire-pulse={pulse.kind}
				key={pulse.id}
				style={{ left: route.middle.x, top: route.middle.y }}
			>
				{pulse.kind === "result" ? `Answered: ${pulse.text}` : pulse.text}
			</div>
		);
	});
}

/** What went over `link` last. */
function Between({ link }: { readonly link: Link }) {
	const { data } = useKurowire();
	const ends = (id: string) => {
		const members = data.agents.filter((agent) => agent.cell === id).map((agent) => agent.id as string);
		return new Set([id, ...members]);
	};
	const [a, b] = [ends(link.a), ends(link.b)];
	const said = data.traffic
		.filter(({ from, to }) => (a.has(from) && b.has(to)) || (b.has(from) && a.has(to)))
		.slice(-6);
	const nameOf = (id: string) => data.agents.find((agent) => agent.id === id)?.name ?? "?";
	if (said.length === 0) {
		return <p className={styles.muted}>Nothing went over it yet.</p>;
	}
	return (
		<ol className={styles.lines}>
			{said.map((one) => (
				<li key={one.id}>
					<b>{nameOf(one.from)}</b> {WORD[one.kind]} {one.text}
				</li>
			))}
		</ol>
	);
}

export const WORD: Record<Traffic["kind"], string> = {
	message: "said:",
	task: "handed off",
	result: "answered",
	failed: "could not answer",
};

/** What was said since the grid opened, each for a moment. */
function usePulses(traffic: readonly Traffic[]): readonly Traffic[] {
	const seen = useRef<Set<string>>(undefined);
	seen.current ??= new Set(traffic.map(({ id }) => id));
	const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
	const [pulses, setPulses] = useState<readonly Traffic[]>([]);
	useEffect(() => {
		const known = sure(seen.current);
		const fresh = traffic.filter(({ id }) => !known.has(id));
		if (fresh.length === 0) {
			return;
		}
		for (const { id } of fresh) {
			known.add(id);
		}
		setPulses((now) => [...now, ...fresh]);
		const timer = setTimeout(() => {
			timers.current.delete(timer);
			setPulses((now) => now.filter((pulse) => !fresh.includes(pulse)));
		}, PULSE_MS);
		timers.current.add(timer);
	}, [traffic]);
	useEffect(() => {
		const all = timers.current;
		return () => {
			for (const timer of all) {
				clearTimeout(timer);
			}
		};
	}, []);
	return pulses;
}
