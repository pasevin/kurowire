// The links: right-angled lines around the cards. One an open task goes over is lit and flows from who gave it to
// who does it, with the work's name on it; a message runs along as a pulse. A press on a link shows what went over it
// last and takes it off.

import { useEffect, useMemo, useRef, useState } from "react";
import { isCollapsed, useCollapses } from "./collapsed.ts";
import type { Placed } from "./geometry.ts";
import shared from "./kurowire.module.css";
import { useKurowire } from "./kurowire.ts";
import { Line, originOf } from "./links/line.tsx";
import { LinkCard } from "./links/link-card.tsx";
import styles from "./links/links.module.css";
import { Pulses, PulseWords, SHOWS } from "./links/pulses.tsx";
import { flowsOf, type Lit, type Wiring, wiresOf, wiringOf } from "./links/wires.ts";
import { useFresh } from "./parts/fresh.ts";
import { type Route, Router, type Wire } from "./routing.ts";
import { useBoxes, useStanding } from "./stores/boxes.ts";
import { useCamera } from "./stores/camera.ts";
import { useUnzoom } from "./stores/unzoom.ts";
import { sure } from "./sure.ts";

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
	const { data, boxes, camera, sector, hinted } = useKurowire();
	const lines = useRef<SVGSVGElement>(null);
	useUnzoom(camera.unzoom, lines);
	const { agents, cells, groups, links, pins, tasks } = data;
	const placed = useBoxes(boxes);
	const standing = useStanding(boxes);
	const { dragging } = boxes;
	const pulses = useFresh(data.traffic, SHOWS);
	const wiring = useMemo(() => wiringOf(agents, cells), [agents, cells]);
	const open = useMemo(() => tasks.filter((task) => task.state === "open"), [tasks]);
	const wires = useMemo(
		() => wiresOf(links, [...open, ...pulses], standing, wiring),
		[links, open, pulses, standing, wiring],
	);
	const routes = useRoutes(placed, wires, dragging);
	const flows = useMemo(() => flowsOf(open, wiring), [open, wiring]);
	const leads = useMemo(() => new Set<string>(agents.flatMap(({ id, operator }) => (operator ? [id] : []))), [agents]);
	const names = useMemo(
		() => new Map<string, string>([...agents, ...cells, ...pins, ...groups].map(({ id, name }) => [id, name])),
		[agents, cells, pins, groups],
	);
	const nameOf = (id: string) => names.get(id) ?? "";
	const chosen = routes.find(({ key }) => key === picked);
	const link = chosen === undefined ? undefined : wires.get(chosen.key)?.own;
	return (
		<>
			<svg className={styles.links} data-kurowire-sector={sector} ref={lines}>
				<title>Uplinks</title>
				{routes.map(({ key, path, points }) => {
					const wire = sure(wires.get(key));
					const flow = flows.get(key);
					return (
						<Line
							back={flow?.back ?? false}
							flowing={flow !== undefined}
							from={originOf(points, wire, leads)}
							hinted={hinted.has(wire.a) || hinted.has(wire.b)}
							key={key}
							label={`Uplink between ${nameOf(wire.a)} and ${nameOf(wire.b)}`}
							onPick={wire.own === undefined ? undefined : onPick}
							own={wire.own !== undefined}
							path={path}
							picked={key === picked}
							wire={key}
						/>
					);
				})}
				<Pulses pulses={pulses} routes={routes} wireOf={wiring.wireOf} />
				{loose === undefined ? null : <path className={styles.loose} d={loose} />}
			</svg>
			<FlowLabels drawnAt={wiring.drawnAt} flows={flows} onPick={onPick} routes={routes} />
			<PulseWords flows={flows} pulses={pulses} routes={routes} wireOf={wiring.wireOf} />
			{chosen === undefined || link === undefined ? null : (
				<LinkCard at={chosen.middle} link={link} nameOf={nameOf} onClose={() => onPick(undefined)} />
			)}
		</>
	);
}

/** The ways of `wires` among the cards. Of many that have to be looked for some are, in each picture: the others go straight until then. */
function useRoutes(
	placed: readonly Placed[],
	wires: ReadonlyMap<string, Wire>,
	moving: ReadonlySet<string>,
): readonly Route[] {
	const [router] = useState(() => new Router());
	const first = useMemo(() => router.routes(placed, [...wires.values()], moving), [router, placed, wires, moving]);
	/** What was found for the same since then. */
	const [later, setLater] = useState({ first, routes: first });
	const routes = later.first === first ? later.routes : first;
	useEffect(() => {
		if (!router.isLate) {
			return;
		}
		const next = requestAnimationFrame(() =>
			setLater({ first, routes: router.routes(placed, [...wires.values()], moving) }),
		);
		return () => cancelAnimationFrame(next);
	});
	return routes;
}

/** The name of the work on each line it goes over. */
function FlowLabels({
	flows,
	routes,
	drawnAt,
	onPick,
}: {
	readonly flows: ReadonlyMap<string, Lit>;
	readonly routes: readonly Route[];
	readonly drawnAt: Wiring["drawnAt"];
	readonly onPick: (key: string) => void;
}) {
	const { camera } = useKurowire();
	const isFar = useCamera(camera, ({ far }) => far);
	const collapses = useCollapses();
	if (isFar) {
		return null;
	}
	return routes.map(({ key, middle }) => {
		const flow = flows.get(key);
		if (flow === undefined) {
			return null;
		}
		// The card of who has the task says it already, unless it shows the conversation.
		const { title, to } = flow.task;
		if (drawnAt(to) !== to || isCollapsed({ id: to, kind: "agent" }, collapses)) {
			return null;
		}
		return (
			<button
				className={styles.flowLabel}
				data-kurowire-flow={title}
				key={key}
				onClick={() => onPick(key)}
				onPointerDown={(event) => event.stopPropagation()}
				style={{ left: middle.x, top: middle.y }}
				type="button"
			>
				<span className={shared.dot} data-tone="working" />
				<span>{title}</span>
				{flow.more > 0 ? <b>+{flow.more}</b> : null}
			</button>
		);
	});
}
