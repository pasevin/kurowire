// The daemons of a grid: those there are, and a new one.

import { Button, Input, Switch, TextArea } from "@earendil-works/elanor-react";
import type { EpochMs, SessionId } from "@earendil-works/pi-roam/v1";
import { TimeAgo } from "@earendil-works/pi-roam/v1/web/sessions";
import { useState } from "react";
import { DAYS, ruleWords, WEEKDAYS } from "../board/daemons.ts";
import shared from "../kurowire.module.css";
import { useKurowire } from "../kurowire.ts";
import { type Daemon, type DaemonRule, NAME_MAX } from "../shapes.ts";
import styles from "./dialogs.module.css";
import { Actions, Choice, Form, Frame, Refusal, Submit, useCalls } from "./frame.tsx";

export function DaemonsDialog({ onClose, to }: { readonly onClose: () => void; readonly to: SessionId | undefined }) {
	const { data } = useKurowire();
	const [making, setMaking] = useState(to !== undefined || data.daemons.length === 0);
	const none = data.agents.length === 0;
	return (
		<Frame name="daemons" onClose={onClose} title="Daemons">
			<List />
			{making && !none ? <NewDaemon onClose={onClose} onMade={() => setMaking(false)} to={to} /> : null}
			{making && none ? (
				<>
					<p className={shared.muted}>A daemon sends an agent a prompt by the clock. Spawn an agent first.</p>
					<Actions onClose={onClose} />
				</>
			) : null}
			{making ? null : (
				<Actions onClose={onClose}>
					<Button disabled={none} hierarchy="secondary" onClick={() => setMaking(true)}>
						New daemon
					</Button>
				</Actions>
			)}
		</Frame>
	);
}

const nothing = () => undefined;

/** The daemons there are: each switched on and off, sent now, or deleted. */
function List() {
	const { data } = useKurowire();
	const { error, run } = useCalls(nothing);
	if (data.daemons.length === 0) {
		return null;
	}
	return (
		<>
			<ul className={styles.daemons}>
				{data.daemons.map((daemon) => (
					<Row daemon={daemon} key={daemon.id} run={run} />
				))}
			</ul>
			<Refusal error={error} />
		</>
	);
}

const CAME: Partial<Record<Daemon["outcome"], string>> = { failed: " failed", skipped: " skipped, it was busy" };

function Row({ daemon, run }: { readonly daemon: Daemon; readonly run: ReturnType<typeof useCalls>["run"] }) {
	const { data } = useKurowire();
	const { id, name, prompt, to, rule, skipBusy, on, last, outcome } = daemon;
	const agent = data.agents.find((each) => each.id === to);
	const change = (next: boolean) =>
		run((edit, ctx) => edit.putDaemon({ id, name, prompt, to, rule, skipBusy, on: next }, ctx), { stay: true });
	const send = () => run((edit, ctx) => edit.runDaemon({ id }, ctx), { stay: true, say: "Sent" });
	const remove = () => run((edit, ctx) => edit.removeDaemon({ id }, ctx), { stay: true });
	return (
		<li>
			<div>
				<strong>{name}</strong>
				<small>
					{[agent?.name ?? "?", ruleWords(rule), ...(last === null ? [] : ["last"])].join(" · ")}{" "}
					{last === null ? null : <TimeAgo at={last} />}
					{CAME[outcome]}
				</small>
			</div>
			<button className={shared.textButton} onClick={() => void send()} type="button">
				Run now
			</button>
			<button className={shared.textButton} onClick={() => void remove()} type="button">
				Delete
			</button>
			<Switch.Root aria-label={`${name} on`} checked={on} onCheckedChange={(next) => void change(next)}>
				<Switch.Thumb />
			</Switch.Root>
		</li>
	);
}

/** The most letters of a prompt a daemon is named by. */
const TITLE = 40;

function NewDaemon({
	to,
	onClose,
	onMade,
}: {
	readonly to: SessionId | undefined;
	readonly onClose: () => void;
	readonly onMade: () => void;
}) {
	const { acts, data } = useKurowire();
	const { pending, error, run } = useCalls(onMade);
	const [agent, setAgent] = useState(to ?? data.agents[0]?.id);
	const [called, setCalled] = useState("");
	const [written, setPrompt] = useState("");
	const [when, setWhen] = useState<When>(DEFAULT);
	const prompt = written.trim();
	const rule = ruleOf(when);
	const start = async () => {
		if (rule === undefined || agent === undefined) {
			return;
		}
		const name = called.trim() || prompt.slice(0, TITLE);
		if (await run((edit, ctx) => edit.putDaemon({ name, prompt, to: agent, rule }, ctx), { say: "Daemon started" })) {
			acts.look();
		}
	};
	const ready = rule !== undefined && prompt !== "";
	return (
		<Form onSend={() => void start()} ready={ready}>
			<div className={styles.pair}>
				<label className={styles.inline}>
					Agent
					<select
						className={styles.select}
						onChange={({ target }) => setAgent(data.agents.find(({ id }) => id === target.value)?.id)}
						value={agent}
					>
						{data.agents.map(({ id, name }) => (
							<option key={id} value={id}>
								{name}
							</option>
						))}
					</select>
				</label>
				<Input
					aria-label="Name"
					maxLength={NAME_MAX}
					onValueChange={setCalled}
					placeholder="Name (optional)"
					value={called}
				/>
			</div>
			<TextArea
				aria-label="Prompt"
				autoFocus={true}
				onValueChange={setPrompt}
				placeholder="Summarize what changed since yesterday"
				rows={3}
				value={written}
			/>
			<WhenFields onChange={setWhen} when={when} />
			<p className={shared.muted}>Runs while Pi does, and skips a turn while its agent is busy.</p>
			<Actions error={error} onClose={onClose}>
				<Submit disabled={!ready} pending={pending}>
					Start daemon
				</Submit>
			</Actions>
		</Form>
	);
}

/** When it goes, as one writes it: each way keeps what was written for it. */
interface When {
	readonly kind: DaemonRule["kind"];
	readonly every: string;
	readonly days: readonly number[];
	readonly at: string;
	readonly once: string;
}
const DEFAULT: When = { kind: "weekly", every: "60", days: WEEKDAYS, at: "09:00", once: "" };
const A_WEEK = 10_080;
const TIME = /^\d\d:\d\d$/u;

/** The rule that is written; `undefined`: none yet. */
function ruleOf({ kind, every, days, at, once }: When): DaemonRule | undefined {
	switch (kind) {
		case "every": {
			const minutes = Math.round(Number(every));
			return minutes >= 1 && minutes <= A_WEEK ? { kind, minutes } : undefined;
		}
		case "weekly":
			return days.length > 0 && TIME.test(at) ? { kind, days: [...days], at } : undefined;
		case "once": {
			const time = new Date(once).getTime();
			return Number.isFinite(time) ? { kind, at: time as EpochMs } : undefined;
		}
	}
}

function WhenFields({ when, onChange }: { readonly when: When; readonly onChange: (when: When) => void }) {
	const { kind, every, days, at, once } = when;
	const toggled = (day: number) => (days.includes(day) ? days.filter((each) => each !== day) : [...days, day]);
	return (
		<>
			<Choice
				label="When"
				of={[
					["weekly", "On days"],
					["every", "Every so often"],
					["once", "Once"],
				]}
				onPick={(next) => onChange({ ...when, kind: next })}
				value={kind}
			/>
			{kind === "every" ? (
				<div className={styles.inline}>
					Every
					<Input aria-label="Minutes" onValueChange={(next) => onChange({ ...when, every: next })} value={every} />
					minutes
				</div>
			) : null}
			{kind === "weekly" ? (
				<div className={styles.inline}>
					<span className={styles.chips}>
						{DAYS.map(({ day, name }) => (
							<button
								aria-pressed={days.includes(day)}
								className={styles.chip}
								key={day}
								onClick={() => onChange({ ...when, days: toggled(day) })}
								type="button"
							>
								{name}
							</button>
						))}
					</span>
					<input
						aria-label="Time"
						className={styles.select}
						onChange={(event) => onChange({ ...when, at: event.target.value })}
						type="time"
						value={at}
					/>
				</div>
			) : null}
			{kind === "once" ? (
				<input
					aria-label="Day and time"
					className={styles.select}
					onChange={(event) => onChange({ ...when, once: event.target.value })}
					type="datetime-local"
					value={once}
				/>
			) : null}
		</>
	);
}
