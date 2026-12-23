// What an empty sector offers: a goal for an operator, who builds the crew; a crew saved before; or one agent.

import { Button } from "@earendil-works/elanor-react";
import type { SessionId } from "@earendil-works/pi-roam/v1";
import { useState } from "react";
import { calledFor } from "./board.ts";
import { CORE, type Protocol, type Settings } from "./contract.ts";
import { Sketch } from "./dialogs.tsx";
import styles from "./kurowire.module.css";
import { useKurowire } from "./kurowire.ts";

/** What agents here do without asking, in a sentence. */
const bounds = ({ operatorsSpawn, maxAgents, operatorsMerge, agentsPush }: Settings) => {
	const crew = operatorsSpawn
		? `The operator builds its own crew${maxAgents > 0 ? `, ${maxAgents} agents at most` : ""}`
		: "The operator asks you before it adds agents";
	const left = operatorsMerge
		? agentsPush
			? "merges and pushes finished work"
			: "merges finished work, and leaves pushing to you"
		: agentsPush
			? "opens pull requests, and leaves merging to you"
			: "leaves merging and pushing to you";
	return operatorsSpawn ? `${crew} and ${left}.` : `${crew}. It ${left}.`;
};

export function Welcome({
	protocols,
	write,
	onFollow,
}: {
	readonly protocols: readonly Protocol[];
	readonly write: (ids: readonly SessionId[], text: string) => Promise<void>;
	/** Keeps the crew in view while it grows. */
	readonly onFollow: () => void;
}) {
	const { acts, sector, data, mayEdit } = useKurowire();
	const [goal, setGoal] = useState("");
	const [applying, setApplying] = useState<string>();
	const core = sector === CORE;
	const here = data.sectors.find((each) => each.id === sector);
	if (!mayEdit) return <p className={styles.welcome}>There is nothing in this sector yet.</p>;
	const start = async () => {
		const words = goal.trim();
		if (words === "" || applying !== undefined) return;
		setApplying("goal");
		let made: SessionId | undefined;
		const done = await acts.run(async (edit, ctx) => {
			const name = calledFor(
				data.agents.map((each) => each.name),
				"Operator",
			);
			({ id: made } = await edit.addAgent({ name, role: "Operator", sector }, ctx));
		});
		setApplying(undefined);
		if (!done || made === undefined) return;
		onFollow();
		acts.show(sector, made);
		await write([made], words);
	};
	return (
		<section className={styles.welcome} data-kurowire-welcome="">
			<h2>{core ? "What should your crew work on?" : `What should be done in ${here?.name ?? "this sector"}?`}</h2>
			<p>
				{core
					? "Give an operator the goal. It plans the work, spawns the agents it needs and brings the results together. Step in whenever you like."
					: here?.kind === "worktree"
						? "This sector is a git worktree: its agents work on a branch and in a folder of their own, and touch nothing of yours until it is merged."
						: "Its agents work in the project's own folder."}
			</p>
			<form
				className={styles.goal}
				onSubmit={(event) => {
					event.preventDefault();
					void start();
				}}
			>
				<textarea
					aria-label="The goal"
					data-kurowire-goal=""
					onChange={(event) => setGoal(event.target.value)}
					onKeyDown={(event) => {
						if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
						event.preventDefault();
						void start();
					}}
					placeholder="Build it, fix it, find it out: say what you want at the end"
					rows={2}
					value={goal}
				/>
				<div>
					<p>
						{bounds(data.settings)}{" "}
						<button className={styles.textButton} onClick={() => acts.open({ kind: "settings" })} type="button">
							Guardrails
						</button>
					</p>
					<Button
						data-kurowire-start-goal=""
						disabled={goal.trim() === ""}
						hierarchy="primary"
						pending={applying === "goal"}
						type="submit"
					>
						Start
					</Button>
				</div>
			</form>
			<h3>Or start from a protocol, a crew that is ready</h3>
			<div className={styles.starters}>
				{protocols.slice(0, 4).map((plan) => (
					<button
						className={styles.planPress}
						data-kurowire-start={plan.name}
						disabled={applying !== undefined}
						key={plan.id}
						onClick={() => {
							setApplying(plan.id);
							void acts
								.run((edit, ctx) => edit.applyProtocol({ protocol: plan.id, sector }, ctx))
								.then(() => {
									setApplying(undefined);
									acts.fit();
								});
						}}
						type="button"
					>
						<Sketch plan={plan} />
						<strong>{applying === plan.id ? "Setting up…" : plan.name}</strong>
						<span>{plan.description}</span>
					</button>
				))}
			</div>
			<button className={styles.textButton} onClick={() => acts.open({ kind: "agent" })} type="button">
				Spawn a single agent
			</button>
		</section>
	);
}
