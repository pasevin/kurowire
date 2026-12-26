// The card of an uplink that is pressed: what went over it last, and the way to cut it.

import { Button } from "@earendil-works/elanor-react";
import type { Point } from "../geometry.ts";
import shared from "../kurowire.module.css";
import { useKurowire } from "../kurowire.ts";
import type { Link, Traffic } from "../shapes.ts";
import styles from "./links.module.css";

export function LinkCard({
	link,
	at,
	nameOf,
	onClose,
}: {
	readonly link: Link;
	readonly at: Point;
	readonly nameOf: (id: string) => string;
	readonly onClose: () => void;
}) {
	const { acts, mayEdit } = useKurowire();
	return (
		<div className={styles.linkCard} data-kurowire-solid="" style={{ left: at.x, top: at.y }}>
			<strong>
				{nameOf(link.a)} <span>and</span> {nameOf(link.b)}
			</strong>
			<Between link={link} />
			<div className={shared.actions}>
				<Button density="compact" hierarchy="tertiary" onClick={onClose}>
					Close
				</Button>
				{mayEdit ? (
					<Button
						data-kurowire-cut=""
						density="compact"
						hierarchy="secondary"
						onClick={() => {
							onClose();
							acts.unlink(link.a, link.b);
						}}
						semantic="negative"
					>
						Cut uplink
					</Button>
				) : null}
			</div>
		</div>
	);
}

/** The most of what went over it that is listed. */
const LISTED = 6;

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
		.slice(-LISTED);
	const nameOf = (id: string) => data.agents.find((agent) => agent.id === id)?.name ?? "?";
	if (said.length === 0) {
		return <p className={shared.muted}>Nothing went over it yet.</p>;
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
