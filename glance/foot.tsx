// The foot of a card: what the work cost, how long it took, and who does it with the agent.

import type { SessionId } from "@earendil-works/pi-roam/v1";
import { memo } from "react";
import { Since } from "../clock.tsx";
import { type Doing, useStill } from "../kurowire.ts";
import { useStatus } from "../stores/statuses.ts";
import { lasted, SECOND } from "../time.ts";
import { costWords, percent } from "../words.ts";
import { CrewFold } from "./crew-fold.tsx";
import { useGlimpse } from "./ended.ts";
import styles from "./glance.module.css";
import { useRuns } from "./runs.tsx";

/** What stands where in `words`, by its place and what it is: a digit is another one once it changed. */
const charsOf = (words: string) => Array.from(words, (char, at) => ({ char, key: `${at} ${char}` }));

/** Dollars whose changed digits come in softly; those beside them stay. */
export const Money = memo(function MoneyView({ dollars }: { readonly dollars: number }) {
	const words = costWords(dollars);
	return words === "" ? null : (
		<span className={styles.cost} title="What it cost so far">
			{charsOf(words).map(({ char, key }) => (
				<span key={key}>{char}</span>
			))}
		</span>
	);
});

/** How long an agent's job took, or takes. */
export const JobTime = memo(function JobTimeView({
	id,
	tone,
}: {
	readonly id: SessionId;
	readonly tone: Doing["tone"];
}) {
	const { statuses } = useStill();
	const { since } = useStatus(statuses, id);
	const { startedAt, endedAt } = useGlimpse(id);
	const goesOn = tone === "working" || (tone === "waiting" && startedAt > 0);
	const ended = startedAt > 0 && endedAt >= startedAt;
	return (
		<span className={styles.time} data-kurowire-time="">
			{goesOn ? <Since since={startedAt || since} /> : null}
			{ended && !goesOn ? lasted(Math.max(SECOND, endedAt - startedAt)) : null}
		</span>
	);
});

/** How much of its context an agent has used before its card says so. */
const NEARLY_FULL = 0.8;

/** What it cost, how long the job took or takes, and its crew. */
export const Foot = memo(function FootView({ id, tone }: { readonly id: SessionId; readonly tone: Doing["tone"] }) {
	const { cost, tokens } = useGlimpse(id);
	const runs = useRuns(id);
	const full = runs === undefined || runs.window === 0 ? 0 : tokens / runs.window;
	return (
		<footer className={styles.foot} data-kurowire-foot="">
			<Money dollars={cost} />
			<JobTime id={id} tone={tone} />
			{full < NEARLY_FULL ? null : (
				<span className={styles.full} title="How much of its context is used">
					{percent(Math.min(1, full))}% full
				</span>
			)}
			<CrewFold id={id} />
		</footer>
	);
});
