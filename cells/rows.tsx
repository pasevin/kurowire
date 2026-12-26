// Who is in a cell: a row for each, on the line they talk over. Or nobody yet.

import { Button, Menu } from "@earendil-works/elanor-react";
import { AddIcon } from "@earendil-works/pi-roam/v1/web";
import { type CSSProperties, memo, type PointerEvent } from "react";
import { useGlimpse } from "../glance/ended.ts";
import { FaceOf, RoleTag } from "../glance/face.tsx";
import { JobTime } from "../glance/foot.tsx";
import { useJob } from "../glance/job.tsx";
import { StatusPill } from "../glance/pill.tsx";
import { MakerOf } from "../glance/runs.tsx";
import { useDoing, useStill } from "../kurowire.ts";
import { AgentItems } from "../menus.tsx";
import { DotsMenu } from "../parts/dots-menu.tsx";
import { useFresh } from "../parts/fresh.ts";
import { twiceIn } from "../press.ts";
import type { Agent, Cell } from "../shapes.ts";
import { useNow } from "../stores/now.ts";
import styles from "./cells.module.css";

export function Nobody({
	cell: { id, name },
	onGrab,
}: {
	readonly cell: Cell;
	readonly onGrab: (event: PointerEvent) => void;
}) {
	const { acts, mayEdit } = useStill();
	return (
		<div className={styles.nobody} onPointerDown={onGrab}>
			<span>{mayEdit ? "Drop agents here, or" : "Nobody is in it yet"}</span>
			{mayEdit ? (
				<Button
					data-kurowire-solid=""
					data-kurowire-spawn-in={name}
					density="compact"
					hierarchy="secondary"
					iconStart={<AddIcon />}
					onClick={() => acts.open({ kind: "agent", cell: id })}
				>
					Spawn one
				</Button>
			) : null}
		</div>
	);
}

/** How long a word between two of them is seen to go. */
const SPARKS = 1500;

/** `reading`: the agent whose conversation is open beside them. */
export function Rows({
	cell,
	members,
	reading,
}: {
	readonly cell: string;
	readonly members: readonly Agent[];
	readonly reading: string | undefined;
}) {
	const { now } = useStill();
	const traffic = useNow(now, ({ data }) => data.traffic);
	const rowOf = (id: string) => members.findIndex((agent) => agent.id === id);
	const sparks = useFresh(traffic, SPARKS)
		.map((said) => ({ ...said, start: rowOf(said.from), end: rowOf(said.to) }))
		.filter(({ start, end }) => start !== -1 && end !== -1);
	return (
		<ul className={styles.rows}>
			{sparks.map(({ id, start, end }) => (
				<i
					aria-hidden="true"
					className={styles.spark}
					data-kurowire-spark=""
					key={id}
					style={{ "--from": start, "--to": end } as CSSProperties}
				/>
			))}
			{members.map((agent) => (
				<Row
					agent={agent}
					cell={cell}
					key={agent.id}
					reading={agent.id === reading}
					talks={sparks.some(({ from, to }) => from === agent.id || to === agent.id)}
				/>
			))}
		</ul>
	);
}

/** One agent of the cell: who, on what, how it does. A press opens its conversation beside the rows. */
const Row = memo(function RowView({
	agent,
	cell,
	reading,
	talks,
}: {
	readonly agent: Agent;
	readonly cell: string;
	readonly reading: boolean;
	readonly talks: boolean;
}) {
	const { acts, mayEdit, now } = useStill();
	const { id, name, role } = agent;
	const selected = useNow(now, (value) => value.selected.has(id));
	const does = useDoing(id);
	const glimpse = useGlimpse(id);
	const job = useJob(agent);
	return (
		<li
			className={styles.row}
			data-kurowire-member={name}
			data-kurowire-member-id={id}
			data-reading={reading ? "" : undefined}
			data-selected={selected ? "" : undefined}
			data-talks={talks ? "" : undefined}
			data-tone={does.tone}
		>
			<button
				aria-expanded={reading}
				className={styles.press}
				onClick={() => acts.read(cell, reading ? undefined : id)}
				onDoubleClick={({ currentTarget }) => {
					if (twiceIn(currentTarget)) {
						acts.focus(id);
					}
				}}
				onPointerDown={(event) => acts.grab({ kind: "pull", id }, event)}
				title={[role, job].filter(Boolean).join(": ")}
				type="button"
			>
				<span className={styles.face}>
					<FaceOf id={id} tone={does.tone} />
				</span>
				<span className={styles.words}>
					<span className={styles.called}>
						<strong>{name}</strong>
						<MakerOf id={id} />
						<RoleTag agent={agent} />
					</span>
					<span className={styles.job} data-none={job === "" ? "" : undefined}>
						{job || "No task yet"}
					</span>
				</span>
				<JobTime id={id} tone={does.tone} />
				<StatusPill brief={true} does={does} id={id} now={glimpse.now} />
			</button>
			{mayEdit ? (
				<div className={styles.acts} onPointerDown={(event) => event.stopPropagation()}>
					<DotsMenu handle="menu" label={`${name}'s menu`}>
						<AgentItems agent={agent} menu={Menu} />
					</DotsMenu>
				</div>
			) : null}
		</li>
	);
});
