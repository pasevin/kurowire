// What an empty sector offers: a protocol to start from, or one agent.

import { Button } from "@earendil-works/elanor-react";
import { AddIcon } from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import { CORE, type Protocol } from "./contract.ts";
import { Sketch } from "./dialogs.tsx";
import styles from "./kurowire.module.css";
import { useKurowire } from "./kurowire.ts";

export function Welcome({ protocols }: { readonly protocols: readonly Protocol[] }) {
	const { acts, sector, data, mayEdit } = useKurowire();
	const [applying, setApplying] = useState<string>();
	const core = sector === CORE;
	const name = data.sectors.find((each) => each.id === sector)?.name ?? "";
	if (!mayEdit) return <p className={styles.welcome}>There is nothing in this sector yet.</p>;
	return (
		<section className={styles.welcome} data-kurowire-welcome="">
			<h2>{core ? "Put your agents to work together" : `${name} is ready for agents`}</h2>
			<p>
				{core
					? "Each card is a live agent. Uplink two and they can give each other tasks; the answer comes back by itself."
					: data.sectors.find((each) => each.id === sector)?.kind === "worktree"
						? "This sector is a git worktree: its agents work on a branch and in a folder of their own, and touch nothing of yours until you merge. Agents in other sectors can still have uplinks to it."
						: "Its agents work in the project's own folder. Agents in other sectors can still have uplinks to it."}
			</p>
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
			<Button hierarchy="secondary" iconStart={<AddIcon />} onClick={() => acts.open({ kind: "agent" })}>
				Or spawn a single agent
			</Button>
		</section>
	);
}
