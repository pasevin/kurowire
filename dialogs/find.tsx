// An agent found by its name or its role, wherever on the grid it is.

import { Input } from "@earendil-works/elanor-react";
import { useState } from "react";
import { folded } from "../board/names.ts";
import { moodOf } from "../kuro.ts";
import { Kuro } from "../kuro.tsx";
import shared from "../kurowire.module.css";
import { doing, useKurowire } from "../kurowire.ts";
import { useStatuses } from "../stores/statuses.ts";
import styles from "./dialogs.module.css";
import { Frame } from "./frame.tsx";
import { PickRow } from "./pick-row.tsx";

/** How far down the list a key goes. */
const STEPS: Readonly<Record<string, number>> = { ArrowDown: 1, ArrowUp: -1 };

export function FindDialog({ onClose }: { readonly onClose: () => void }) {
	const kurowire = useKurowire();
	useStatuses(kurowire.statuses);
	const { data, acts } = kurowire;
	const [query, setQuery] = useState("");
	const [at, setAt] = useState(0);
	const found = data.agents.filter(({ name, role }) => `${name} ${role}`.toLowerCase().includes(folded(query)));
	const go = (index: number) => {
		const agent = found[index];
		if (agent !== undefined) {
			onClose();
			acts.show(agent.sector, agent.id);
		}
	};
	return (
		<Frame name="find" onClose={onClose} title="Find an agent">
			<Input
				aria-label="Agent"
				autoFocus={true}
				onKeyDown={(event) => {
					const step = STEPS[event.key];
					if (step !== undefined) {
						setAt((now) => Math.max(Math.min(now + step, found.length - 1), 0));
					} else if (event.key === "Enter") {
						go(at);
					} else {
						return;
					}
					event.preventDefault();
				}}
				onValueChange={(value) => {
					setQuery(value);
					setAt(0);
				}}
				placeholder="Name or role"
				value={query}
			/>
			<div className={styles.pickList}>
				{found.map(({ id, name, sector }, index) => {
					const { tone, words } = doing(kurowire, id);
					return (
						<PickRow current={index === at} key={id} onPick={() => go(index)}>
							<Kuro mood={moodOf(tone, kurowire.statuses.of(id).answeredAt > 0)} />
							<span>
								{name} <small>{words}</small>
							</span>
							<small>{data.sectors.find((each) => each.id === sector)?.name}</small>
						</PickRow>
					);
				})}
				{found.length === 0 ? <p className={shared.muted}>No agent by that name.</p> : null}
			</div>
		</Frame>
	);
}
