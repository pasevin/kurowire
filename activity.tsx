// The activity: what is under way between the agents, and what went by, newest first. A press goes to the agent.

import { IconButton, SegmentedControl } from "@earendil-works/elanor-react";
import { CloseIcon } from "@earendil-works/pi-roam/v1/web";
import { TimeAgo } from "@earendil-works/pi-roam/v1/web/sessions";
import { useState } from "react";
import { Elapsed } from "./cards.tsx";
import type { Handoff } from "./contract.ts";
import { WORD } from "./links.tsx";
import styles from "./relay.module.css";
import { useRelay } from "./relay.ts";

const STATE = { open: "Under way", done: "Answered", failed: "No answer", cancelled: "Taken back" } as const;

export function Activity({ onClose }: { readonly onClose: () => void }) {
	const { data } = useRelay();
	const [shows, setShows] = useState<"handoffs" | "all">("handoffs");
	const open = data.handoffs.filter((handoff) => handoff.state === "open");
	const over = data.handoffs.filter((handoff) => handoff.state !== "open");
	return (
		<aside aria-label="Activity" className={styles.activity} data-relay-activity-panel="" data-relay-solid="">
			<header className={styles.activityHead}>
				<SegmentedControl.Root
					aria-label="What to show"
					density="compact"
					onValueChange={(value) => value[0] !== undefined && setShows(value[0] as typeof shows)}
					value={[shows]}
				>
					<SegmentedControl.Item value="handoffs">Handoffs</SegmentedControl.Item>
					<SegmentedControl.Item value="all">Everything</SegmentedControl.Item>
				</SegmentedControl.Root>
				<IconButton aria-label="Close the activity" onClick={onClose}>
					<CloseIcon />
				</IconButton>
			</header>
			<div className={styles.activityBody}>
				{shows === "all" ? (
					<Everything />
				) : data.handoffs.length === 0 ? (
					<p className={styles.muted}>
						When an agent hands work to another, it shows here until its answer is back, and after.
					</p>
				) : (
					<>
						{open.length === 0 ? null : <h3>Under way</h3>}
						{open.map((handoff) => (
							<Row handoff={handoff} key={handoff.id} />
						))}
						{over.length === 0 ? null : <h3>Earlier</h3>}
						{over.map((handoff) => (
							<Row handoff={handoff} key={handoff.id} />
						))}
					</>
				)}
			</div>
		</aside>
	);
}

function Row({ handoff }: { readonly handoff: Handoff }) {
	const { acts, mayEdit, data } = useRelay();
	const [unfolded, setUnfolded] = useState(false);
	const open = handoff.state === "open";
	return (
		<article className={styles.handoff} data-relay-handoff={handoff.title} data-state={handoff.state}>
			<button
				aria-expanded={unfolded}
				className={styles.handoffTitle}
				onClick={() => setUnfolded(!unfolded)}
				type="button"
			>
				<span className={styles.dot} data-tone={open ? "working" : handoff.state === "done" ? "done" : "failed"} />
				<span>{handoff.title}</span>
			</button>
			<p className={styles.handoffLine}>
				<Who id={handoff.from} /> to <Who id={handoff.to} />
				<span>{open ? <Elapsed since={handoff.at} /> : <TimeAgo at={handoff.endedAt ?? handoff.at} />}</span>
			</p>
			{unfolded ? (
				<div className={styles.handoffBody}>
					<p>{handoff.task}</p>
					{open ? null : (
						<>
							<b>{STATE[handoff.state]}</b>
							<p>{handoff.result}</p>
						</>
					)}
				</div>
			) : null}
			{open && mayEdit && data.agents.some((agent) => agent.id === handoff.from) ? (
				<button
					className={styles.takeBack}
					onClick={() =>
						void acts.run((edit, ctx) => edit.cancelHandoff({ id: handoff.id }, ctx), "Handoff taken back")
					}
					type="button"
				>
					Take back
				</button>
			) : null}
		</article>
	);
}

function Everything() {
	const { data } = useRelay();
	if (data.traffic.length === 0) return <p className={styles.muted}>Nothing went between the agents yet.</p>;
	return (
		<ol className={styles.feed}>
			{[...data.traffic].reverse().map((one) => (
				<li data-kind={one.kind} key={one.id}>
					<p>
						<Who id={one.from} /> {WORD[one.kind]} {one.kind === "message" ? "" : ""}
						{one.kind === "result" || one.kind === "message" ? (
							<>
								{" "}
								<span className={styles.muted}>to</span> <Who id={one.to} />
							</>
						) : (
							<>
								{" "}
								<span className={styles.muted}>to</span> <Who id={one.to} />
							</>
						)}
						<TimeAgo at={one.at} />
					</p>
					<p className={styles.feedText}>{one.text}</p>
				</li>
			))}
		</ol>
	);
}

/** An agent's name, a way to its card. */
function Who({ id }: { readonly id: string }) {
	const { data, acts } = useRelay();
	const agent = data.agents.find((each) => each.id === id);
	if (agent === undefined) return <span className={styles.muted}>a removed agent</span>;
	return (
		<button className={styles.whoLink} onClick={() => acts.show(agent.track, agent.id)} type="button">
			{agent.name}
		</button>
	);
}
