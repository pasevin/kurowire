// The head of a card: Kuro's face, who the agent is, whose model it runs on, and how it does.

import type { SessionId } from "@earendil-works/pi-roam/v1";
import { memo } from "react";
import { moodOf } from "../kuro.ts";
import { Kuro } from "../kuro.tsx";
import { type Doing, roleOf, useStill } from "../kurowire.ts";
import type { Agent } from "../shapes.ts";
import { useStatus } from "../stores/statuses.ts";
import { useGlimpse } from "./ended.ts";
import styles from "./glance.module.css";
import { detailOf, StatusPill } from "./pill.tsx";
import { MakerMark, useRuns } from "./runs.tsx";

/** An agent's face. */
export const FaceOf = memo(function FaceOfView({ id, tone }: { readonly id: SessionId; readonly tone: Doing["tone"] }) {
	const { statuses } = useStill();
	return <Kuro mood={moodOf(tone, useStatus(statuses, id).answeredAt > 0)} />;
});

/** An agent's role, a tag of its own look: it stands by the name on every card, never in its place. */
export const RoleTag = ({ agent }: { readonly agent: Agent }) => (
	<span className={styles.role} data-kurowire-role-of={agent.name} data-operator={agent.operator ? "" : undefined}>
		{roleOf(agent)}
	</span>
);

/** A card's head: its face, who it is, whose model, its role, on what, and how it does. `open`: an open card, whose job is said here. */
export const Face = memo(function FaceView({
	agent,
	does,
	open = false,
}: {
	readonly agent: Agent;
	readonly does: Doing;
	readonly open?: boolean;
}) {
	const runs = useRuns(agent.id);
	const { now } = useGlimpse(agent.id);
	const about = [roleOf(agent), runs?.name ?? "", runs?.effort ?? ""].filter((each) => each !== "").join(" · ");
	const under = (open ? detailOf(does) : "") || (runs?.name ?? "");
	return (
		<div className={styles.face} title={about}>
			<FaceOf id={agent.id} tone={does.tone} />
			<div className={styles.who}>
				<span className={styles.called}>
					<strong className={styles.name}>{agent.name}</strong>
					<MakerMark runs={runs} />
				</span>
				<span className={styles.under} data-kurowire-under="" data-open={open ? "" : undefined}>
					<RoleTag agent={agent} />
					<span className={styles.on}>{under}</span>
				</span>
			</div>
			<StatusPill does={does} id={agent.id} now={now} />
		</div>
	);
});
