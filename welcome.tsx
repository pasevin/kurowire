// What an empty sector offers: a word to an operator, a protocol to start from, or one agent. Nothing here says how one
// has to work: an operator does alone or with a crew what it is asked for.

import { Button } from "@earendil-works/elanor-react";
import type { SessionId } from "@earendil-works/pi-roam/v1";
import { useState } from "react";
import { calledFor } from "./board.ts";
import { CORE, type Protocol, type Settings } from "./contract.ts";
import { Sketch } from "./dialogs.tsx";
import { KuroWaiting } from "./kuro.tsx";
import styles from "./kurowire.module.css";
import { useKurowire } from "./kurowire.ts";
import { ownFirst } from "./library.ts";

/** What an operator here may do without asking, in two sentences. */
const bounds = ({ operatorsSpawn, maxAgents, operatorsMerge, agentsPush }: Settings) => {
	const crew = operatorsSpawn
		? `Operators can spawn agents here${maxAgents > 0 ? `, up to ${maxAgents} on the grid` : ""}.`
		: "Only you add agents here.";
	const left = operatorsMerge
		? agentsPush
			? "Operators may merge and push."
			: "Operators may merge. Pushing is yours."
		: agentsPush
			? "Agents may open pull requests. Merging is yours."
			: "Merging and pushing are yours.";
	return `${crew} ${left}`;
};

/** What one might ask for: another each time, so nobody takes one of them for the way it is done. */
const IDEAS = [
	"read this project, and tell me what you would do first",
	"spawn three agents on different models, ask all of them the same question, and show me where they differ",
	"open two sectors, and try two ways to make the tests faster",
	"put a builder and a reviewer in a cell, and give them the oldest open issue",
	"wake up every morning, read what was committed the day before, and keep a note of it",
	"plan the next release with me before you spawn anybody",
] as const;

/** About how many letters a line of the goal holds. */
const LINE = 80;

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
	const [idea] = useState(() => IDEAS[Math.floor(Math.random() * IDEAS.length)]);
	const core = sector === CORE;
	const here = data.sectors.find((each) => each.id === sector);
	if (!mayEdit) {
		return (
			<div className={styles.welcome}>
				<KuroWaiting />
				<p>There is nothing in this sector yet.</p>
			</div>
		);
	}
	const start = async () => {
		const words = goal.trim();
		if (words === "" || applying !== undefined) {
			return;
		}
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
		if (!done || made === undefined) {
			return;
		}
		onFollow();
		acts.show(sector, made);
		await write([made], words);
	};
	const offered = ownFirst(protocols);
	return (
		<section className={styles.welcome} data-kurowire-welcome="">
			<h2>{core ? "What do you want to do?" : `What should be done in ${here?.name ?? "this sector"}?`}</h2>
			<p>
				{core
					? "Write to an operator, an agent that can spawn others. It works alone, or with a crew you put together with it."
					: here?.kind === "worktree"
						? "This sector is a git worktree: a branch, in a folder of its own. What agents change here touches nothing of yours until it is merged."
						: "Agents here work in the project's own folder."}
			</p>
			<form
				className={styles.goal}
				onSubmit={(event) => {
					event.preventDefault();
					void start();
				}}
			>
				{/* It stands on what one writes, and reads along. */}
				<KuroWaiting
					mood={applying === undefined ? undefined : "glad"}
					reads={goal === "" ? undefined : ((goal.length - 1) % LINE) / LINE}
				/>
				<textarea
					aria-label="The goal"
					data-kurowire-goal=""
					onChange={(event) => setGoal(event.target.value)}
					onKeyDown={(event) => {
						if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) {
							return;
						}
						event.preventDefault();
						void start();
					}}
					placeholder={`For example: ${idea}`}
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
			<h3>Or start from an example, and change what you like</h3>
			<div className={styles.starters}>
				{offered.slice(0, 4).map((plan) => (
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
			<div className={styles.otherStarts}>
				<button className={styles.textButton} onClick={() => acts.open({ kind: "agent" })} type="button">
					Spawn a single agent
				</button>
				{offered.length > 4 ? (
					<button className={styles.textButton} onClick={() => acts.open({ kind: "protocols" })} type="button">
						All {offered.length} protocols
					</button>
				) : null}
			</div>
		</section>
	);
}
