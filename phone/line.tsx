// The thumb's line: what one presses over the map, in one line at its foot. Who needs one, everything else, something new.

import { AddIcon, ChevronRightIcon, MoreHorizIcon } from "@earendil-works/pi-roam/v1/web";
import { useMemo } from "react";
import { isWaiting } from "../board/daemons.ts";
import { FaceOf } from "../glance/face.tsx";
import { Kuro } from "../kuro.tsx";
import { type Data, type Doing, doing, useKurowire } from "../kurowire.ts";
import { flag } from "../parts/flag.ts";
import type { Agent } from "../shapes.ts";
import { type StatusStore, useStatuses } from "../stores/statuses.ts";
import styles from "./line.module.css";

/** How an agent does that has something for the person, what is most urgent first. */
const URGENT: readonly Doing["tone"][] = ["needs", "failed", "answered"];

/** Why one goes to somebody next. */
const NEXT: Readonly<Partial<Record<Doing["tone"], string>>> = {
	needs: "asks you something",
	failed: "failed",
	answered: "is done",
};

/** Over the box one writes in, once one goes round and is through here: who is next. */
export function NextOne({ agent, tone, onNext }: ForYou & { readonly onNext: () => void }) {
	return (
		<button className={styles.next} data-kurowire-foot="" data-kurowire-round="" onClick={onNext} type="button">
			<FaceOf id={agent.id} tone={tone} />
			<span>
				Next: <b>{agent.name}</b> {NEXT[tone]}
			</span>
			<ChevronRightIcon />
		</button>
	);
}

/** An agent that has something for the person, and how it does. */
export interface ForYou {
	readonly agent: Agent;
	readonly tone: Doing["tone"];
}
/** What they are found by. `version`: the statuses are the same store, with others in it by each. */
interface Seen {
	readonly data: Data;
	readonly statuses: StatusStore;
	readonly version: number;
}
function forYouIn({ data, statuses }: Seen, sector: string): readonly ForYou[] {
	const isElsewhere = ({ agent }: ForYou) => Number(agent.sector !== sector);
	return data.agents
		.map((agent): ForYou => ({ agent, tone: doing({ data, statuses }, agent.id).tone }))
		.filter(({ tone }) => URGENT.includes(tone))
		.toSorted(
			(one, other) => isElsewhere(one) - isElsewhere(other) || URGENT.indexOf(one.tone) - URGENT.indexOf(other.tone),
		);
}
/** All of them, on the whole grid: those of the sector shown first. */
export function useForYou(): readonly ForYou[] {
	const { data, sector, statuses } = useKurowire();
	const version = useStatuses(statuses);
	return useMemo(() => forYouIn({ data, statuses, version }, sector), [data, statuses, version, sector]);
}

export function ThumbLine({
	forYou,
	isGone,
	onRound,
}: {
	/** Whether it makes room, for as long as a card is in the hand. */
	readonly isGone: boolean;
	readonly forYou: readonly ForYou[];
	/** Begins to go round among those who have something for one, with the first of them. */
	readonly onRound: (id: string) => void;
}) {
	const { acts, data, mayEdit } = useKurowire();
	const [first] = forYou;
	const commands = mayEdit ? data.daemons.filter(isWaiting).length : 0;
	return (
		<div className={styles.line} data-gone={flag(isGone)} data-kurowire-foot="" data-kurowire-thumb="">
			{first === undefined && commands === 0 ? null : (
				<button
					className={styles.forYou}
					data-kurowire-next=""
					data-kurowire-solid=""
					// Once nobody is left, what daemons wait for.
					onClick={() => (first === undefined ? acts.open({ kind: "daemons" }) : onRound(first.agent.id))}
					type="button"
				>
					<Kuro mood="calls" />
					{forYou.length + commands} for you
				</button>
			)}
			<span className={styles.tools} data-kurowire-solid="">
				<button aria-label="Everything else" onClick={() => acts.open({ kind: "more" })} type="button">
					<MoreHorizIcon />
				</button>
				{mayEdit ? (
					<button aria-label="Something new" data-new="" onClick={() => acts.open({ kind: "new" })} type="button">
						<AddIcon />
					</button>
				) : null}
			</span>
		</div>
	);
}
