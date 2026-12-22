// The activity: what is under way between the agents, and what went by, newest first. A press goes to the agent.

import { IconButton, SegmentedControl } from "@earendil-works/elanor-react";
import { CloseIcon } from "@earendil-works/pi-roam/v1/web";
import { TimeAgo } from "@earendil-works/pi-roam/v1/web/sessions";
import { useState } from "react";
import { Elapsed } from "./cards.tsx";
import type { Task } from "./contract.ts";
import styles from "./kurowire.module.css";
import { useKurowire } from "./kurowire.ts";
import { WORD } from "./links.tsx";

const STATE = { open: "Under way", done: "Answered", failed: "No answer", cancelled: "Taken back" } as const;

export function Activity({ onClose }: { readonly onClose: () => void }) {
	const { data } = useKurowire();
	const [shows, setShows] = useState<"tasks" | "all">("tasks");
	const open = data.tasks.filter((task) => task.state === "open");
	const over = data.tasks.filter((task) => task.state !== "open");
	return (
		<aside aria-label="Activity" className={styles.activity} data-kurowire-activity-panel="" data-kurowire-solid="">
			<header className={styles.activityHead}>
				<SegmentedControl.Root
					aria-label="What to show"
					density="compact"
					onValueChange={(value) => value[0] !== undefined && setShows(value[0] as typeof shows)}
					value={[shows]}
				>
					<SegmentedControl.Item value="tasks">Tasks</SegmentedControl.Item>
					<SegmentedControl.Item value="all">Everything</SegmentedControl.Item>
				</SegmentedControl.Root>
				<IconButton aria-label="Close the activity" onClick={onClose}>
					<CloseIcon />
				</IconButton>
			</header>
			<div className={styles.activityBody}>
				{shows === "all" ? (
					<Everything />
				) : data.tasks.length === 0 ? (
					<p className={styles.muted}>
						When an agent assigns a task to another, it shows here until the answer is back, and after.
					</p>
				) : (
					<>
						{open.length === 0 ? null : <h3>Under way</h3>}
						{open.map((task) => (
							<Row task={task} key={task.id} />
						))}
						{over.length === 0 ? null : <h3>Earlier</h3>}
						{over.map((task) => (
							<Row task={task} key={task.id} />
						))}
					</>
				)}
			</div>
		</aside>
	);
}

function Row({ task }: { readonly task: Task }) {
	const { acts, mayEdit, data } = useKurowire();
	const [unfolded, setUnfolded] = useState(false);
	const open = task.state === "open";
	return (
		<article className={styles.task} data-kurowire-task={task.title} data-state={task.state}>
			<button
				aria-expanded={unfolded}
				className={styles.taskTitle}
				onClick={() => setUnfolded(!unfolded)}
				type="button"
			>
				<span className={styles.dot} data-tone={open ? "working" : task.state === "done" ? "done" : "failed"} />
				<span>{task.title}</span>
			</button>
			<p className={styles.taskLine}>
				<Who id={task.from} /> to <Who id={task.to} />
				<span>{open ? <Elapsed since={task.at} /> : <TimeAgo at={task.endedAt ?? task.at} />}</span>
			</p>
			{unfolded ? (
				<div className={styles.taskBody}>
					<p>{task.details}</p>
					{open ? null : (
						<>
							<b>{STATE[task.state]}</b>
							<p>{task.result}</p>
						</>
					)}
				</div>
			) : null}
			{open && mayEdit && data.agents.some((agent) => agent.id === task.from) ? (
				<button
					className={styles.takeBack}
					onClick={() => void acts.run((edit, ctx) => edit.takeBack({ id: task.id }, ctx), "Task taken back")}
					type="button"
				>
					Take back
				</button>
			) : null}
		</article>
	);
}

function Everything() {
	const { data } = useKurowire();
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
	const { data, acts } = useKurowire();
	const agent = data.agents.find((each) => each.id === id);
	if (agent === undefined) return <span className={styles.muted}>a removed agent</span>;
	return (
		<button className={styles.whoLink} onClick={() => acts.show(agent.sector, agent.id)} type="button">
			{agent.name}
		</button>
	);
}
