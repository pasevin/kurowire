// What an empty track offers: a blueprint to start from, or one agent.

import { Button } from "@earendil-works/elanor-react";
import { AddIcon } from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import { type Blueprint, MAIN } from "./contract.ts";
import { Sketch } from "./dialogs.tsx";
import styles from "./relay.module.css";
import { useRelay } from "./relay.ts";

export function Welcome({ blueprints }: { readonly blueprints: readonly Blueprint[] }) {
	const { acts, track, data, mayEdit } = useRelay();
	const [applying, setApplying] = useState<string>();
	const main = track === MAIN;
	const name = data.tracks.find((each) => each.id === track)?.name ?? "";
	if (!mayEdit) return <p className={styles.welcome}>There is nothing on this track yet.</p>;
	return (
		<section className={styles.welcome} data-relay-welcome="">
			<h2>{main ? "Put your agents to work together" : `${name} is ready for agents`}</h2>
			<p>
				{main
					? "Each card is a live agent. Link two and they can hand work to each other; its answer comes back by itself."
					: "What you add here works on this track's own branch and folder. Agents on other tracks can still be linked to it."}
			</p>
			<div className={styles.starters}>
				{blueprints.slice(0, 4).map((plan) => (
					<button
						className={styles.planPress}
						data-relay-start={plan.name}
						disabled={applying !== undefined}
						key={plan.id}
						onClick={() => {
							setApplying(plan.id);
							void acts
								.run((edit, ctx) => edit.applyBlueprint({ blueprint: plan.id, track }, ctx))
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
				Or add a single agent
			</Button>
		</section>
	);
}
