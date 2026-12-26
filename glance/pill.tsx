// How an agent does, in one word and its colour.

import type { SessionId } from "@earendil-works/pi-roam/v1";
import { CheckIcon, MoreHorizIcon, WarningIcon } from "@earendil-works/pi-roam/v1/web";
import { type ComponentType, memo } from "react";
import { CircleIcon, ClockIcon, StopIcon } from "../icons.tsx";
import { type Doing, useStill } from "../kurowire.ts";
import { useStatus } from "../stores/statuses.ts";
import styles from "./glance.module.css";

export interface Pill {
	readonly word: string;
	readonly look: string;
	readonly Icon: ComponentType | undefined;
}

/** How an agent does, in one word. */
export const pillOf = (tone: Doing["tone"], answered: boolean): Pill => {
	switch (tone) {
		case "working":
			return { word: "Running", look: "running", Icon: undefined };
		case "waiting":
			return { word: "Waiting", look: "waiting", Icon: MoreHorizIcon };
		case "needs":
			return { word: "Needs you", look: "needs", Icon: ClockIcon };
		case "failed":
			return { word: "Failed", look: "failed", Icon: WarningIcon };
		case "stopped":
			return { word: "Stopped", look: "stopped", Icon: StopIcon };
		case "answered":
			return { word: "Done", look: "done", Icon: CheckIcon };
		case "idle":
			return answered
				? { word: "Done", look: "done", Icon: CheckIcon }
				: { word: "Ready", look: "ready", Icon: CircleIcon };
	}
};

const PLAIN = new Set(["Running", "Done", "Ready", "New answer", "Needs you", "Stopped"]);

/** What an agent does beyond what its pill says: whom it waits on, why it failed. */
export const detailOf = ({ words }: Doing): string => (PLAIN.has(words) ? "" : words);

/** One word in its colour; `brief`: its sign alone, where a row has no room and nothing asks for the person. */
export const PillView = ({
	pill: { word, look, Icon },
	fresh,
	title,
	brief = false,
}: {
	readonly pill: Pill;
	/** Something nobody has seen yet. */
	readonly fresh: boolean;
	readonly title: string;
	readonly brief?: boolean;
}) => (
	<span
		className={styles.pill}
		data-brief={brief && look !== "needs" && look !== "failed" ? "" : undefined}
		data-kurowire-pill={word}
		data-look={look}
		data-new={fresh ? "" : undefined}
		title={title}
	>
		{Icon === undefined ? <span className={styles.spinner} /> : <Icon />}
		<span className={styles.pillWord}>{word}</span>
	</span>
);

export const StatusPill = memo(function StatusPillView({
	id,
	does,
	now,
	brief = false,
}: {
	readonly id: SessionId;
	readonly does: Doing;
	/** What it does right now, said where the pill is pointed at. */
	readonly now: string;
	readonly brief?: boolean;
}) {
	const { statuses } = useStill();
	const { answeredAt } = useStatus(statuses, id);
	const pill = pillOf(does.tone, answeredAt > 0);
	const fresh = does.tone === "answered";
	return (
		<PillView
			brief={brief}
			fresh={fresh}
			pill={pill}
			title={now || detailOf(does) || (fresh ? "Done: an answer you haven't seen" : pill.word)}
		/>
	);
});
