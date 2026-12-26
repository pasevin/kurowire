// What was just said between two agents: it runs along their line, its words beside it, for a moment.

import type { Route } from "../routing.ts";
import type { Traffic } from "../shapes.ts";
import styles from "./links.module.css";
import type { Wiring } from "./wires.ts";

/** How long a message's pulse and words show. */
export const SHOWS = 2600;

/** Each message on its way along its line. */
export function Pulses({
	pulses,
	routes,
	wireOf,
}: {
	readonly pulses: readonly Traffic[];
	readonly routes: readonly Route[];
	readonly wireOf: Wiring["wireOf"];
}) {
	return pulses.map((pulse) => {
		const { wire, back } = wireOf(pulse);
		const route = routes.find(({ key }) => key === wire);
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
	});
}

/** The words of a message as it passes, unless the line is named by an open task already. */
export function PulseWords({
	pulses,
	routes,
	flows,
	wireOf,
}: {
	readonly pulses: readonly Traffic[];
	readonly routes: readonly Route[];
	readonly flows: ReadonlyMap<string, unknown>;
	readonly wireOf: Wiring["wireOf"];
}) {
	// One line's newest: several at once would lie over each other.
	const newest = new Map(pulses.map((pulse) => [wireOf(pulse).wire, pulse]));
	return [...newest].map(([wire, pulse]) => {
		const route = routes.find(({ key }) => key === wire);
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
