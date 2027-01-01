// The uplinks on the map of a phone: each straight to its card, those that work goes over in another colour. One element for
// all of either: nothing flows along them, and none is pressed there.

import { useMemo, useState } from "react";
import { useKurowire } from "../kurowire.ts";
import { flowsOf, wiresOf, wiringOf } from "../links/wires.ts";
import { Router } from "../routing.ts";
import { useDrawn, useStanding } from "../stores/boxes.ts";
import styles from "./map.module.css";

export function Links() {
	const { data, boxes } = useKurowire();
	const { agents, cells, links, tasks } = data;
	const placed = useDrawn(boxes);
	const standing = useStanding(boxes);
	const [router] = useState(() => new Router());
	const wiring = useMemo(() => wiringOf(agents, cells), [agents, cells]);
	const open = useMemo(() => tasks.filter(({ state }) => state === "open"), [tasks]);
	const wires = useMemo(() => [...wiresOf(links, open, standing, wiring).values()], [links, open, standing, wiring]);
	const busy = useMemo(() => flowsOf(open, wiring), [open, wiring]);
	// As while all are on the move: the way around the others isn't looked for.
	const routes = useMemo(() => router.routes(placed, wires, standing), [router, placed, wires, standing]);
	const pathOf = (isBusy: boolean) =>
		routes
			.filter(({ key }) => busy.has(key) === isBusy)
			.map(({ path }) => path)
			.join("");
	return (
		<svg aria-hidden="true" className={styles.links} data-kurowire-wires={routes.length}>
			<path d={pathOf(false)} />
			<path d={pathOf(true)} data-busy="" />
		</svg>
	);
}
