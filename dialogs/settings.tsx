// The grid's settings: how far its agents may go by themselves, and how this person sees it.

import { Button, Input, Modal } from "@earendil-works/elanor-react";
import { useState } from "react";
import { useAllCollapsed } from "../collapsed.ts";
import shared from "../kurowire.module.css";
import { useKurowire } from "../kurowire.ts";
import { setNeon, useNeon } from "../look.ts";
import type { Settings } from "../shapes.ts";
import styles from "./dialogs.module.css";
import { Frame, Refusal, Toggle, useCalls } from "./frame.tsx";

export function SettingsDialog({ onClose }: { readonly onClose: () => void }) {
	const { data, acts, mayEdit } = useKurowire();
	const { error, run } = useCalls(onClose);
	const collapsed = useAllCollapsed();
	const neon = useNeon();
	const set = (change: Partial<Settings>) => void run((edit, ctx) => edit.setSettings(change, ctx), { stay: true });
	return (
		<Frame name="settings" onClose={onClose} title="Grid settings">
			<div className={styles.form}>
				{mayEdit ? <Guardrails onChange={set} settings={data.settings} /> : null}
				<section className={styles.settings}>
					<h3>Only for you, on this device</h3>
					<Toggle
						checked={neon}
						hint="A dark grid with uplinks that glow."
						label="Neon theme"
						name="neon"
						onChange={setNeon}
					/>
					<Toggle
						checked={collapsed}
						hint="Cards say how their agents do instead of showing the conversation. Any card still opens by itself (C)."
						label="Collapse every agent"
						name="collapsed"
						onChange={acts.collapseAll}
					/>
				</section>
				<Refusal error={error} />
				<Modal.Actions>
					<Button hierarchy="primary" onClick={onClose}>
						Done
					</Button>
				</Modal.Actions>
			</div>
		</Frame>
	);
}

function Guardrails({
	settings,
	onChange,
}: {
	readonly settings: Settings;
	readonly onChange: (change: Partial<Settings>) => void;
}) {
	return (
		<section className={styles.settings}>
			<h3>Guardrails</h3>
			<p className={shared.muted}>
				What agents may do without asking you. You can step into any of them at any time, whatever is set here.
			</p>
			<Toggle
				checked={settings.operatorsSpawn}
				hint="They can add agents to the grid without you. Off: they can ask you to."
				label="Operators may spawn agents"
				name="operators-spawn"
				onChange={(operatorsSpawn) => onChange({ operatorsSpawn })}
			/>
			<Limit
				hint="Operators add no more once there are so many. You still can."
				label="Most agents on the grid"
				name="agents"
				onChange={(maxAgents) => onChange({ maxAgents })}
				value={settings.maxAgents}
			/>
			<Toggle
				checked={settings.operatorsMerge}
				hint="They can merge a sector whose work is committed, without conflicts, into the project's branch. Off: only you can."
				label="Operators may merge sectors"
				name="operators-merge"
				onChange={(operatorsMerge) => onChange({ operatorsMerge })}
			/>
			<Toggle
				checked={settings.agentsPush}
				hint="They can push branches and open pull requests, with your git sign-in. Off: they are told to leave that to you."
				label="Agents may push"
				name="agents-push"
				onChange={(agentsPush) => onChange({ agentsPush })}
			/>
			<Toggle
				checked={settings.agentsEditGlobals}
				hint="They can change what agents in every project read. Off: they read it, and only you edit it."
				label="Agents may edit global notes"
				name="agents-edit-globals"
				onChange={(agentsEditGlobals) => onChange({ agentsEditGlobals })}
			/>
			<Limit
				hint="Messages and tasks between agents. A stop for those that keep each other busy."
				label="Most messages an hour"
				name="hourly"
				onChange={(hourly) => onChange({ hourly })}
				value={settings.hourly}
			/>
			<Toggle
				checked={settings.frozen}
				hint="Holds messages, tasks and daemons. You can still write to every agent."
				label="Frozen"
				name="frozen"
				onChange={(frozen) => onChange({ frozen })}
			/>
		</section>
	);
}

/** A number as its field shows it: none is no limit. */
const shown = (value: number): string => (value === 0 ? "" : String(value));

/** A number a person may set, or leave open: written once they leave the field. */
function Limit({
	label,
	hint,
	name,
	value,
	onChange,
}: {
	readonly label: string;
	readonly hint: string;
	readonly name: string;
	readonly value: number;
	readonly onChange: (value: number) => void;
}) {
	const [text, setText] = useState(shown(value));
	const onBlur = () => {
		const said = Math.max(0, Math.round(Number(text)));
		// What isn't a number changes nothing.
		const next = Number.isFinite(said) ? said : value;
		setText(shown(next));
		if (next !== value) {
			onChange(next);
		}
	};
	return (
		// biome-ignore lint/a11y/noLabelWithoutControl: the field inside is the control.
		<label className={styles.toggle} data-kurowire-limit={name}>
			<span>
				{label}
				<small>{hint}</small>
			</span>
			<Input
				className={styles.limit}
				inputMode="numeric"
				onBlur={onBlur}
				onValueChange={setText}
				placeholder="No limit"
				value={text}
			/>
		</label>
	);
}
