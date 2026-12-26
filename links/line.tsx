// One uplink as it is drawn: its line, what flows along it, and where it leaves the one who leads.

import { memo, useEffect, useRef } from "react";
import type { Route, Wire } from "../routing.ts";
import styles from "./links.module.css";

/** The size of the ring where a link leaves the agent that leads. */
const RING = 4.5;
/** The end of `wire` at the agent that leads the other. */
export const originOf = (points: Route["points"], { a, b }: Wire, leads: ReadonlySet<string>): string => {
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

export const Line = memo(function LineView(props: {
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
