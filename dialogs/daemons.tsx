// The daemons of a grid: those there are, and a new one.

import { Button, Input, Switch, TextArea } from "@earendil-works/elanor-react";
import type { EpochMs, SessionId } from "@earendil-works/pi-roam/v1";
import { TimeAgo } from "@earendil-works/pi-roam/v1/web/sessions";
import { type ReactNode, useState } from "react";
import { Does } from "../action-icons.tsx";
import { cameOf, DAYS, isWaiting, ruleWords, WEEKDAYS } from "../board/daemons.ts";
import shared from "../kurowire.module.css";
import { useKurowire } from "../kurowire.ts";
import { Sign } from "../parts/sign.tsx";
import { usePhone } from "../phone/form.ts";
import { type Daemon, type DaemonRule, NAME_MAX } from "../shapes.ts";
import { SheetStep } from "../sheets/frame.tsx";
import { Beside, Row, Rows } from "../sheets/row.tsx";
import { DeleteDaemon } from "./delete.tsx";
import styles from "./dialogs.module.css";
import { Actions, Choice, Form, Frame, Refusal, Submit, useCalls, useCaretFirst } from "./frame.tsx";
import { LookField, Looks, lineOnPhone, lookedWords, useRunNow } from "./looking.tsx";

export function DaemonsDialog({ onClose, to }: { readonly onClose: () => void; readonly to: SessionId | undefined }) {
	const { data } = useKurowire();
	const [making, setMaking] = useState(to !== undefined || data.daemons.length === 0);
	const none = data.agents.length === 0;
	const isPhone = usePhone();
	/** A new one alone has the sheet: what one writes has to be above the keyboard. */
	const isAlone = isPhone && making && !none && data.daemons.length > 0;
	return (
		<Frame name="daemons" onClose={onClose} title={isPhone && making && !none ? "New daemon" : "Daemons"}>
			{isAlone ? <SheetStep onBack={() => setMaking(false)} title="New daemon" /> : <List />}
			{making && !none ? <NewDaemon onClose={onClose} onMade={() => setMaking(false)} to={to} /> : null}
			{making && none ? (
				<>
					<p className={shared.muted}>A daemon sends an agent a prompt by the clock. Spawn an agent first.</p>
					<Actions onClose={onClose} />
				</>
			) : null}
			{making ? null : (
				<Actions onClose={onClose}>
					<Button disabled={none} iconStart={<Does.Make />} hierarchy="secondary" onClick={() => setMaking(true)}>
						New daemon
					</Button>
				</Actions>
			)}
		</Frame>
	);
}

/** The daemons there are: each switched on and off, sent now, or deleted. */
function List() {
	const { data } = useKurowire();
	const { error, run } = useCalls();
	// It takes as long as its agent needs to start, and nothing else has to wait for that.
	const { error: unsent, run: send } = useCalls();
	const [deleting, setDeleting] = useState<Daemon>();
	const isPhone = usePhone();
	if (data.daemons.length === 0) {
		return null;
	}
	const each = (Drawn: typeof Item) =>
		data.daemons.map((daemon) => (
			<Drawn daemon={daemon} key={daemon.id} onDelete={() => setDeleting(daemon)} run={run} send={send} />
		));
	return (
		<>
			{isPhone ? <Rows>{each(ItemOnPhone)}</Rows> : <ul className={styles.daemons}>{each(Item)}</ul>}
			<Refusal error={error ?? unsent} />
			{deleting === undefined ? null : <DeleteDaemon daemon={deleting} onClose={() => setDeleting(undefined)} />}
		</>
	);
}

const CAME: Partial<Record<ReturnType<typeof cameOf>, string>> = {
	failed: " failed",
	skipped: " skipped, it was busy",
	missed: " missed, Pi was off or the grid frozen",
};

type Run = ReturnType<typeof useCalls>["run"];

interface Given {
	readonly daemon: Daemon;
	readonly run: Run;
	readonly send: Run;
	readonly onDelete: () => void;
}

/** What is said of a daemon, and what one does with it. */
function useDaemon({ daemon, run, send }: Given) {
	const { data } = useKurowire();
	const { id, name, prompt, to, rule, skipBusy, on, last } = daemon;
	const agent = data.agents.find((each) => each.id === to)?.name ?? "?";
	const looked = lookedWords(daemon, agent);
	const goesNow = useRunNow(daemon, agent);
	const change = (next: boolean) =>
		void run((edit, ctx) => edit.putDaemon({ id, name, prompt, to, rule, skipBusy, on: next }, ctx), { stay: true });
	return {
		name,
		prompt,
		line:
			looked === undefined ? (
				<>
					{[agent, ruleWords(rule), ...(last === null ? [] : ["last"])].join(" · ")}{" "}
					{last === null ? null : <TimeAgo at={last} />}
					{CAME[cameOf(daemon)]}
				</>
			) : (
				[agent, ruleWords(rule), looked].join(" · ")
			),
		onRun: () => void send(goesNow, { stay: true }),
		turns: (
			<Switch.Root aria-label={`${name} on`} checked={on} onCheckedChange={change}>
				<Switch.Thumb />
			</Switch.Root>
		),
	};
}

function Item(given: Given) {
	const { name, line, onRun, turns } = useDaemon(given);
	return (
		<li data-kurowire-daemon={name}>
			<div>
				<strong>{name}</strong>
				<small>{line}</small>
			</div>
			<span>
				<Sign disabled={isWaiting(given.daemon)} Icon={Does.Run} label="Run now" of={name} onClick={onRun} />
				<Sign ends={true} Icon={Does.Delete} label="Delete…" of={name} onClick={given.onDelete} />
			</span>
			{turns}
			<Looks daemon={given.daemon} />
		</li>
	);
}

/** One row, and one press: it opens what one can do with it. */
function ItemOnPhone(given: Given) {
	const { name, prompt, line, onRun, turns } = useDaemon(given);
	const { daemon } = given;
	const [isOpen, setOpen] = useState(false);
	const close = () => setOpen(false);
	const does = (then: () => void) => () => {
		close();
		then();
	};
	return (
		<>
			<Beside end={turns}>
				<Row
					handle={{ "data-kurowire-daemon": name }}
					line={lineOnPhone(daemon, line)}
					name={name}
					onPress={() => setOpen(true)}
				/>
			</Beside>
			{isOpen ? (
				<Frame low={true} name="daemon" onClose={close} title={name}>
					<p className={shared.muted}>{prompt}</p>
					{daemon.look === undefined ? null : <p className={shared.muted}>{line}</p>}
					<Looks daemon={daemon} />
					<Rows>
						<Row disabled={isWaiting(daemon)} icon={<Does.Run />} name="Run now" onPress={does(onRun)} />
						<Row ends={true} icon={<Does.Delete />} name="Delete…" onPress={does(given.onDelete)} />
					</Rows>
				</Frame>
			) : null}
		</>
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
	const hasCaret = useCaretFirst();
	const { acts, data } = useKurowire();
	const { pending, error, run } = useCalls(onMade);
	const [agent, setAgent] = useState(to ?? data.agents[0]?.id);
	const [called, setCalled] = useState("");
	const [written, setPrompt] = useState("");
	const [look, setLook] = useState("");
	const [when, setWhen] = useState<When>(DEFAULT);
	const prompt = written.trim();
	const rule = ruleOf(when);
	const start = async () => {
		if (rule === undefined || agent === undefined) {
			return;
		}
		const name = called.trim() || prompt.slice(0, TITLE);
		if (
			await run((edit, ctx) => edit.putDaemon({ name, prompt, to: agent, rule, look }, ctx), {
				say: "Daemon started",
			})
		) {
			void acts.look();
		}
	};
	const ready = rule !== undefined && prompt !== "";
	const isPhone = usePhone();
	const whom = (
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
	);
	const its = (
		<Input
			aria-label="Name"
			maxLength={NAME_MAX}
			onValueChange={setCalled}
			placeholder={isPhone ? "" : "Name (optional)"}
			value={called}
		/>
	);
	const what = (
		<TextArea
			aria-label="Prompt"
			autoFocus={hasCaret}
			data-kurowire-field="daemon"
			onValueChange={setPrompt}
			placeholder="Summarize what changed since yesterday"
			rows={3}
			value={written}
		/>
	);
	const asked = data.agents.find(({ id }) => id === agent);
	const looks =
		asked === undefined ? null : <LookField name={asked.name} onChange={setLook} to={asked.id} value={look} />;
	return (
		<Form onSend={() => void start()} ready={ready}>
			{isPhone ? (
				<>
					<Named words="What should it do?">{what}</Named>
					<Named words="Look first (it can be left out)">{looks}</Named>
					<Named words="Name (it can wait)">{its}</Named>
					<Named words="Agent">{whom}</Named>
					<Named words="When">
						<WhenFields onChange={setWhen} when={when} />
					</Named>
				</>
			) : (
				<>
					<div className={styles.pair}>
						{/* biome-ignore lint/a11y/noLabelWithoutControl: the select in it is the control. */}
						<label className={styles.inline}>Agent {whom}</label>
						{its}
					</div>
					{what}
					{looks}
					<WhenFields onChange={setWhen} when={when} />
				</>
			)}
			<p className={shared.muted}>Runs while Pi does, and skips a turn while its agent is busy.</p>
			<Actions error={error} onClose={onClose}>
				<Submit icon={<Does.Make />} disabled={!ready} pending={pending}>
					Start daemon
				</Submit>
			</Actions>
		</Form>
	);
}
/** What one is asked for, with its name over it: once something is written there, nothing else says what that is. */
const Named = ({ words, children }: { readonly words: string; readonly children: ReactNode }) => (
	<section className={styles.pick}>
		<b>{words}</b>
		{children}
	</section>
);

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
					<span className={`${styles.chips} ${styles.days}`}>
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
