// The grid's dialogs: one frame, one at a time. Each asks for what can't be guessed and offers the rest filled in.

import { Button, Field, Input, Modal, SegmentedControl, Switch, TextArea } from "@earendil-works/elanor-react";
import type { EpochMs, SessionId, ThingId } from "@earendil-works/pi-roam/v1";
import type { ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { ErrorLine, useKindIcon, useThing, useThings, useWorkspace } from "@earendil-works/pi-roam/v1/web";
import { ModelPicker, useSessionModels } from "@earendil-works/pi-roam/v1/web/providers";
import { TimeAgo } from "@earendil-works/pi-roam/v1/web/sessions";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { branchName, calledFor, cellSize, freeName, NOTE, notesOf } from "./board.ts";
import { asOne } from "./briefing.ts";
import { useAllCollapsed } from "./collapsed.ts";
import {
	CORE,
	type Daemon,
	type DaemonRule,
	type GlobalNote,
	GridKind,
	type Hue,
	type NoteScope,
	type Protocol,
	type Role,
	type Settings,
	SHOWN_KINDS,
} from "./contract.ts";
import { moodOf } from "./kuro.ts";
import { Kuro } from "./kuro.tsx";
import styles from "./kurowire.module.css";
import { type Dialog, doing, type Edit, useKurowire } from "./kurowire.ts";
import { OPENS_SECTORS, ownFirst } from "./library.ts";
import { setNeon, useNeon } from "./look.ts";
import { SCOPE_ORDER, SCOPES, writersOf } from "./scope.tsx";
import { useStatuses } from "./stores.ts";
import { sure } from "./sure.ts";

type Context = Parameters<Edit["link"]>[1];

/** What a dialog's calls did: whether one is out, and why the last was refused. */
function useCalls(onDone: () => void) {
	const { acts } = useKurowire();
	const [pending, setPending] = useState(false);
	const [error, setError] = useState<string>();
	const run = async (
		call: (edit: Edit, context: Context) => Promise<unknown>,
		more: { readonly stay?: boolean; readonly say?: string } = {},
	) => {
		if (pending) {
			return false;
		}
		setPending(true);
		setError(undefined);
		let refusal: string | undefined;
		const done = await acts.run(async (edit, context) => {
			try {
				await call(edit, context);
			} catch (failure) {
				refusal = failure instanceof Error ? failure.message : String(failure);
				throw failure;
			}
		}, more.say);
		setPending(false);
		if (!done) {
			setError(worded(refusal));
		} else if (more.stay !== true) {
			onDone();
		}
		return done;
	};
	return { pending, error, run };
}

/** A refusal as a person reads it: without the name of who refused in front. */
export const worded = (text: string | undefined) => {
	const words = (text ?? "It didn't work").replace(/^(kurowire|args|forbidden|invalid): /, "");
	return `${words.slice(0, 1).toUpperCase()}${words.slice(1)}`;
};

function Frame({
	title,
	wide,
	onClose,
	children,
	name,
}: {
	readonly title: string;
	readonly wide?: boolean;
	readonly onClose: () => void;
	readonly children: ReactNode;
	readonly name: string;
}) {
	return (
		<Modal.Root onOpenChange={(open) => !open && onClose()} open={true}>
			<Modal.Portal>
				<Modal.Backdrop />
				<Modal.Viewport>
					<Modal.Popup
						className={wide === true ? styles.wide : styles.dialog}
						data-kurowire-dialog={name}
						data-kurowire-look=""
					>
						<Modal.Title>{title}</Modal.Title>
						<Modal.Body className={styles.dialogBody}>{children}</Modal.Body>
					</Modal.Popup>
				</Modal.Viewport>
			</Modal.Portal>
		</Modal.Root>
	);
}

function Toggle({
	label,
	hint,
	checked,
	onChange,
	name,
}: {
	readonly label: string;
	readonly hint?: string;
	readonly checked: boolean;
	readonly onChange: (checked: boolean) => void;
	readonly name?: string;
}) {
	return (
		// biome-ignore lint/a11y/noLabelWithoutControl: the switch inside is the control.
		<label className={styles.toggle} data-kurowire-toggle={name}>
			<span>
				{label}
				{hint === undefined ? null : <small>{hint}</small>}
			</span>
			<Switch.Root checked={checked} onCheckedChange={onChange}>
				<Switch.Thumb />
			</Switch.Root>
		</label>
	);
}

function Actions({
	onClose,
	children,
	error,
}: {
	readonly onClose: () => void;
	readonly children: ReactNode;
	readonly error: string | undefined;
}) {
	return (
		<>
			<ErrorLine text={error} />
			<Modal.Actions>
				<Button hierarchy="tertiary" onClick={onClose}>
					Cancel
				</Button>
				{children}
			</Modal.Actions>
		</>
	);
}

export function Dialogs({
	dialog,
	onClose,
	roles,
	protocols,
	saveRole,
	removeProtocol,
	write,
}: {
	readonly dialog: Dialog;
	readonly onClose: () => void;
	readonly roles: readonly Role[];
	readonly protocols: readonly Protocol[];
	readonly saveRole: ((role: Role) => Promise<unknown>) | undefined;
	readonly removeProtocol: ((id: string) => void) | undefined;
	/** Sends the person's own words to agents. */
	readonly write: (ids: readonly SessionId[], text: string) => Promise<void>;
}) {
	switch (dialog.kind) {
		case "agent":
			return (
				<AgentDialog
					dialog={dialog}
					key={dialog.id ?? "new"}
					onClose={onClose}
					roles={roles}
					saveRole={saveRole}
					write={write}
				/>
			);
		case "note":
			return <NoteDialog dialog={dialog} onClose={onClose} />;
		case "scope":
			return <ScopeDialog dialog={dialog} onClose={onClose} />;
		case "sector":
			return <SectorDialog protocols={protocols} onClose={onClose} />;
		case "merge":
			return <MergeDialog onClose={onClose} sector={dialog.sector} />;
		case "close":
			return <CloseDialog onClose={onClose} sector={dialog.sector} />;
		case "protocols":
			return (
				<ProtocolsDialog
					protocols={protocols}
					onClose={onClose}
					onRemove={removeProtocol}
					saving={dialog.saving === true}
				/>
			);
		case "daemons":
			return <DaemonsDialog onClose={onClose} to={dialog.to} />;
		case "settings":
			return <SettingsDialog onClose={onClose} />;
		case "write":
			return <WriteDialog cell={dialog.cell} ids={dialog.ids} onClose={onClose} write={write} />;
		case "cell":
			return <CellDialog dialog={dialog} onClose={onClose} roles={roles} />;
		case "existing":
			return <ExistingDialog dialog={dialog} onClose={onClose} />;
		case "find":
			return <FindDialog onClose={onClose} />;
	}
}

// Agents

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
function AgentDialog({
	dialog,
	onClose,
	roles,
	saveRole,
	write,
}: {
	readonly dialog: Extract<Dialog, { kind: "agent" }>;
	readonly onClose: () => void;
	readonly roles: readonly Role[];
	readonly saveRole: ((role: Role) => Promise<unknown>) | undefined;
	readonly write: (ids: readonly SessionId[], text: string) => Promise<void>;
}) {
	const { data, workspace, sector: shown, acts } = useKurowire();
	const { pending, error, run } = useCalls(onClose);
	const agent = data.agents.find((each) => each.id === dialog.id);
	const cell = data.cells.find((each) => each.id === (dialog.cell ?? agent?.cell));
	const sector = cell?.sector ?? shown;
	// Nobody in a cell spawns, so nobody in one is an operator.
	const offered = cell === undefined ? roles : roles.filter((each) => !each.operator);
	const taken = data.agents.map((each) => each.name);
	const start = offered.find(
		(each) =>
			each.name === (dialog.role ?? (data.agents.length === 0 && cell === undefined ? "Operator" : "Builder")),
	);
	const [role, setRole] = useState(agent?.role ?? start?.name ?? "");
	const [brief, setBrief] = useState(agent?.brief ?? start?.brief ?? "");
	const [operator, setOperator] = useState(agent?.operator ?? start?.operator ?? false);
	const [name, setName] = useState(agent?.name ?? calledFor(taken, start?.name ?? "Agent"));
	// A name the person typed stays; one the role gave goes with it.
	const [named, setNamed] = useState(agent !== undefined);
	const [first, setFirst] = useState("");
	const [model, setModel] = useState<ModelChoice | null>(null);
	const models = useSessionModels(agent === undefined ? workspace : undefined, "new");
	const known = roles.find((each) => each.name.toLowerCase() === role.trim().toLowerCase());
	const pick = (to: Role) => {
		setRole(to.name);
		setBrief(to.brief);
		setOperator(to.operator);
		if (!named) {
			setName(calledFor(taken, to.name));
		}
	};
	const save = async () => {
		if (agent !== undefined) {
			await run((edit, ctx) =>
				edit.updateAgent({ id: agent.id, name: name.trim(), role: role.trim(), brief, operator }, ctx),
			);
			return;
		}
		let made: SessionId | undefined;
		const done = await run(async (edit, ctx) => {
			({ id: made } = await edit.addAgent(
				{
					name: name.trim(),
					role: role.trim(),
					brief,
					operator,
					sector,
					...(cell === undefined ? {} : { cell: cell.id }),
					...(model === null ? {} : { model }),
					...(dialog.at ?? {}),
					...(dialog.linkTo === undefined ? {} : { linkTo: [dialog.linkTo] }),
				},
				ctx,
			));
		});
		if (!done || made === undefined) {
			return;
		}
		acts.show(sector, made);
		if (first.trim() !== "") {
			await write([made], first.trim());
		}
	};
	return (
		<Frame
			name="agent"
			onClose={onClose}
			title={
				agent !== undefined
					? `Edit ${agent.name}`
					: cell === undefined
						? "Spawn an agent"
						: `Spawn an agent in ${cell.name}`
			}
		>
			<form
				className={styles.form}
				onSubmit={(event) => {
					event.preventDefault();
					if (name.trim() !== "") {
						void save();
					}
				}}
			>
				<fieldset aria-label="Role" className={styles.chips}>
					{offered.map((each) => (
						<button
							aria-pressed={known?.id === each.id}
							className={styles.chip}
							data-kurowire-role={each.name}
							key={each.id}
							onClick={() => pick(each)}
							type="button"
						>
							{each.name}
						</button>
					))}
				</fieldset>
				<div className={styles.pair}>
					<Field.Root>
						<Field.Label>Name</Field.Label>
						<Input
							autoFocus={true}
							data-kurowire-field="name"
							maxLength={60}
							onFocus={(event) => event.target.select()}
							onValueChange={(value) => {
								setName(value);
								setNamed(true);
							}}
							value={name}
						/>
					</Field.Root>
					<Field.Root>
						<Field.Label>Role</Field.Label>
						<Input data-kurowire-field="role" maxLength={60} onValueChange={setRole} value={role} />
					</Field.Root>
				</div>
				<Field.Root>
					<Field.Label>Brief</Field.Label>
					<TextArea
						data-kurowire-field="brief"
						maxLength={8000}
						onValueChange={setBrief}
						placeholder="How it goes about things, in your words. It can stay empty."
						rows={5}
						value={brief}
					/>
				</Field.Root>
				{cell === undefined ? (
					<Toggle
						checked={operator}
						hint="Can spawn agents and arrange the grid: uplinks, cells, sectors. What it does with that is for its brief, and you, to say."
						label="Operator"
						name="operator"
						onChange={setOperator}
					/>
				) : (
					<p className={styles.muted}>
						It and the others in {cell.name} all reach each other. Nobody in a cell spawns agents.
					</p>
				)}
				{agent === undefined ? (
					<>
						<Field.Root>
							<Field.Label>First message (optional)</Field.Label>
							<TextArea
								data-kurowire-field="first"
								onKeyDown={(event) => {
									if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
										event.currentTarget.form?.requestSubmit();
									}
								}}
								onValueChange={setFirst}
								placeholder="What should it start on?"
								rows={2}
								value={first}
							/>
						</Field.Root>
						<div className={styles.inline}>
							<span>Model</span>
							<ModelPicker
								models={models.kind === "ready" ? models.rows : undefined}
								onChange={setModel}
								onNone={() => setModel(null)}
								value={model}
							/>
							<span className={styles.muted}>{model === null ? "The project's own" : ""}</span>
						</div>
					</>
				) : null}
				{saveRole !== undefined && role.trim() !== "" && (known === undefined || known.brief !== brief) ? (
					<button
						className={styles.textButton}
						onClick={() => {
							const mine =
								known !== undefined && !known.id.startsWith("kurowire:")
									? known.id
									: `role-${Date.now().toString(36)}`;
							void saveRole({ id: mine, name: role.trim(), brief, operator }).then(() =>
								acts.say(`${role.trim()} saved for every grid`),
							);
						}}
						type="button"
					>
						Save “{role.trim()}” with this brief for every grid
					</button>
				) : null}
				<Actions error={error} onClose={onClose}>
					<Button
						data-kurowire-submit=""
						disabled={name.trim() === ""}
						hierarchy="primary"
						pending={pending}
						type="submit"
					>
						{agent === undefined ? "Spawn agent" : "Save"}
					</Button>
				</Actions>
			</form>
		</Frame>
	);
}

const GLOBALS = ["globals"] as const;

function NoteDialog({
	dialog,
	onClose,
}: {
	readonly dialog: Extract<Dialog, { kind: "note" }>;
	readonly onClose: () => void;
}) {
	const { workspace, grid, sector, acts, data } = useKurowire();
	const { pending, error, run } = useCalls(onClose);
	const [name, setName] = useState(
		freeName(
			data.pins.map((pin) => pin.name),
			"Note",
		),
	);
	// One made for somebody is theirs.
	const [scope, setScope] = useState<NoteScope>(dialog.linkTo === undefined ? "grid" : "linked");
	// Read here alone: the grid itself has no use for those it doesn't show.
	const hold = useThing(GridKind, workspace, grid as never, GLOBALS);
	const shown = new Set(data.pins.filter((pin) => pin.sector === sector).map((pin) => pin.thing as string));
	const globals =
		hold.kind === "ready" ? hold.held.data.globals.filter(({ thing }: GlobalNote) => !shown.has(thing)) : [];
	/** Adds the note `add` makes, for whom it is asked, and shows it. */
	const put = async (add: (edit: Edit, context: Context) => Promise<{ readonly id: string }>) => {
		let made: string | undefined;
		const done = await run(async (edit, ctx) => {
			({ id: made } = await add(edit, ctx));
			if (dialog.linkTo !== undefined) {
				await edit.link({ a: made, b: dialog.linkTo }, ctx);
			}
		});
		if (done && made !== undefined) {
			acts.show(sector, made);
		}
	};
	const save = () =>
		put((edit, ctx) =>
			edit.addNote({ name: name.trim(), text: `# ${name.trim()}\n\n`, sector, scope, ...(dialog.at ?? {}) }, ctx),
		);
	const show = ({ thing, kind, name: called }: GlobalNote) =>
		put((edit, ctx) =>
			edit.pin({ thing, kind, name: called.slice(0, 200), sector, ...NOTE, ...(dialog.at ?? {}) }, ctx),
		);
	return (
		<Frame name="note" onClose={onClose} title="Add a note">
			<form
				className={styles.form}
				onSubmit={(event) => {
					event.preventDefault();
					if (name.trim() !== "") {
						void save();
					}
				}}
			>
				<p className={styles.muted}>
					Something the project should remember: context, a roadmap, tasks, ideas. You and the agents write in it
					together, live.
				</p>
				<Field.Root>
					<Field.Label>Name</Field.Label>
					<Input
						autoFocus={true}
						maxLength={60}
						onFocus={(event) => event.target.select()}
						onValueChange={setName}
						value={name}
					/>
				</Field.Root>
				<section className={styles.pick}>
					<b>Visible to</b>
					<SegmentedControl.Root
						aria-label="Visible to"
						onValueChange={(value) => value[0] !== undefined && setScope(value[0] as NoteScope)}
						value={[scope]}
					>
						{SCOPE_ORDER.map((each) => (
							<SegmentedControl.Item data-kurowire-scope-pick={each} key={each} value={each}>
								{SCOPES[each].label}
							</SegmentedControl.Item>
						))}
					</SegmentedControl.Root>
					<p className={styles.muted}>
						{SCOPES[scope].hint}.
						{scope === "global"
							? ` It lives in Pi's Global place, not in this project. ${writersOf(scope, data.settings)}`
							: ""}
					</p>
				</section>
				{globals.length === 0 ? null : (
					<section className={styles.pick}>
						<b>Or show a global note here</b>
						<div className={styles.chips}>
							{globals.map((each) => (
								<button
									className={styles.chip}
									data-kurowire-global={each.name}
									disabled={pending}
									key={each.thing}
									onClick={() => void show(each)}
									type="button"
								>
									{each.name}
								</button>
							))}
						</div>
						<p className={styles.muted}>Every agent on this grid sees them, shown or not.</p>
					</section>
				)}
				<Actions error={error} onClose={onClose}>
					<Button
						data-kurowire-submit=""
						disabled={name.trim() === ""}
						hierarchy="primary"
						pending={pending}
						type="submit"
					>
						Add note
					</Button>
				</Actions>
			</form>
		</Frame>
	);
}

/** Before a global note is one grid's own again, and with that leaves the grids of other projects. */
function ScopeDialog({
	dialog: { id, scope, others },
	onClose,
}: {
	readonly dialog: Extract<Dialog, { kind: "scope" }>;
	readonly onClose: () => void;
}) {
	const { acts, data } = useKurowire();
	const name = data.pins.find((pin) => pin.id === id)?.name ?? "This note";
	const one = others === 1;
	return (
		<Frame name="scope" onClose={onClose} title={`Take ${name} back into this project?`}>
			<div className={styles.form}>
				<p className={styles.muted}>
					It is also on {one ? "a grid in another project" : `${others} grids in other projects`}. It leaves{" "}
					{one ? "that grid" : "those"}, and agents there can't open it any more. Its text stays as it is.
				</p>
				<Actions error={undefined} onClose={onClose}>
					<Button
						data-kurowire-submit=""
						hierarchy="primary"
						onClick={() => {
							onClose();
							acts.scope(id, scope, true);
						}}
					>
						Take it back
					</Button>
				</Actions>
			</div>
		</Frame>
	);
}

/** The person's own words to several agents at once, each in its own conversation; to a cell: to all of it, or as one. */
function WriteDialog({
	ids,
	cell: of,
	onClose,
	write,
}: {
	readonly ids: readonly SessionId[];
	readonly cell: string | undefined;
	readonly onClose: () => void;
	readonly write: (ids: readonly SessionId[], text: string) => Promise<void>;
}) {
	const { data, acts, statuses } = useKurowire();
	const [text, setText] = useState("");
	const [way, setWay] = useState<"one" | "all">("one");
	const agents = data.agents.filter((agent) => ids.includes(agent.id));
	const cell = data.cells.find(({ id }) => id === of);
	const alone = cell !== undefined && way === "one";
	// A session that sleeps takes a while to take it: nobody waits here for that, and one not sent is told of (`write`).
	const send = () => {
		const words = text.trim();
		const voice = agents.find(({ id }) => statuses.of(id).activity !== "working") ?? agents[0];
		if (voice === undefined) {
			return;
		}
		if (alone) {
			const mates = agents.filter((agent) => agent !== voice).map(({ name }) => name);
			void write([voice.id], mates.length === 0 ? words : `${asOne(cell.name, mates)}\n\n${words}`);
			acts.say(`${voice.name} answers for ${cell.name}`, () => acts.show(voice.sector, voice.id), "Show");
		} else {
			void write(ids, words);
			acts.say(`Sent to ${agents.length} agents`);
		}
		onClose();
	};
	return (
		<Frame
			name="write"
			onClose={onClose}
			title={cell === undefined ? `Write to ${agents.length} agents` : `Something for ${cell.name}`}
		>
			<form
				className={styles.form}
				onSubmit={(event) => {
					event.preventDefault();
					if (text.trim() !== "") {
						send();
					}
				}}
			>
				{cell === undefined || agents.length < 2 ? null : (
					<SegmentedControl.Root
						aria-label="Who takes it"
						onValueChange={(value) => value[0] !== undefined && setWay(value[0] as typeof way)}
						value={[way]}
					>
						<SegmentedControl.Item value="one">A task for the cell</SegmentedControl.Item>
						<SegmentedControl.Item value="all">Tell everyone</SegmentedControl.Item>
					</SegmentedControl.Root>
				)}
				<p className={styles.muted}>
					{alone && agents.length > 1
						? "They work it out between them, and one of them answers for all."
						: `${agents.map((agent) => agent.name).join(", ")}. Each gets it as your own message.`}
				</p>
				<TextArea
					aria-label="Message"
					autoFocus={true}
					data-kurowire-field="write"
					onKeyDown={(event) => {
						if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
							event.currentTarget.form?.requestSubmit();
						}
					}}
					onValueChange={setText}
					rows={5}
					value={text}
				/>
				<Actions error={undefined} onClose={onClose}>
					<Button data-kurowire-submit="" disabled={text.trim() === ""} hierarchy="primary" type="submit">
						Send
					</Button>
				</Actions>
			</form>
		</Frame>
	);
}

const HUES = ["blue", "violet", "green", "amber", "teal", "red"] as const;

/** A cell to make, with who is in it from the start, or one there is: what it is for, who leads it, what it reads. */
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
function CellDialog({
	dialog,
	onClose,
	roles,
}: {
	readonly dialog: Extract<Dialog, { kind: "cell" }>;
	readonly onClose: () => void;
	readonly roles: readonly Role[];
}) {
	const { data, sector: shown, acts } = useKurowire();
	const { pending, error, run } = useCalls(onClose);
	const cell = data.cells.find(({ id }) => id === dialog.id);
	const sector = cell?.sector ?? shown;
	const [name, setName] = useState(
		cell?.name ??
			freeName(
				data.cells.map((each) => each.name),
				"Cell",
			),
	);
	const [goal, setGoal] = useState(cell?.goal ?? "");
	const [hue, setHue] = useState<Hue>(cell?.hue ?? sure(HUES[(data.cells.length + 1) % HUES.length]));
	const operators = data.agents.filter((agent) => agent.operator);
	const [lead, setLead] = useState<string>(
		cell === undefined ? (operators.find((agent) => agent.sector === sector)?.id ?? "") : (cell.spawner ?? ""),
	);
	const [spawned, setSpawned] = useState<Readonly<Record<string, number>>>({});
	const [joins, setJoins] = useState<readonly SessionId[]>([]);
	const pins = data.pins.filter((pin) => pin.sector === sector);
	const had = cell === undefined ? [] : notesOf(data, cell.id).map(({ id }) => id);
	const [notes, setNotes] = useState<readonly string[]>(had);
	const free = data.agents.filter((agent) => agent.sector === sector && agent.cell === null && !agent.operator);
	const toggled = <T extends string>(all: readonly T[], one: T) =>
		all.includes(one) ? all.filter((each) => each !== one) : [...all, one];
	const spawner = operators.find(({ id }) => id === lead)?.id ?? null;
	const save = async () => {
		const said = { name: name.trim(), hue, goal: goal.trim() };
		if (cell !== undefined) {
			// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
			await run(async (edit, ctx) => {
				await edit.updateCell({ id: cell.id, ...said, ...(spawner === cell.spawner ? {} : { spawner }) }, ctx);
				for (const { id } of pins) {
					const [was, is] = [had.includes(id), notes.includes(id)];
					if (is && !was) {
						await edit.link({ a: id, b: cell.id }, ctx);
					}
					if (was && !is) {
						await edit.unlink({ a: id, b: cell.id }, ctx);
					}
				}
			});
			return;
		}
		let made: string | undefined;
		const done = await run(async (edit, ctx) => {
			({ id: made } = await edit.makeCell(
				{
					...said,
					members: [...joins],
					notes: [...notes],
					sector,
					...(spawner === null ? {} : { spawner }),
					...(dialog.at ?? {}),
				},
				ctx,
			));
			const taken = data.agents.map((agent) => agent.name);
			for (const role of roles) {
				for (let left = spawned[role.id] ?? 0; left > 0; left--) {
					const called = calledFor(taken, role.name);
					taken.push(called);
					await edit.addAgent({ name: called, role: role.name, brief: role.brief, sector, cell: made }, ctx);
				}
			}
		});
		if (done && made !== undefined) {
			acts.show(sector, made);
		}
	};
	const count = joins.length + Object.values(spawned).reduce((sum, each) => sum + each, 0);
	return (
		<Frame name="cell" onClose={onClose} title={cell === undefined ? "New cell" : `Edit ${cell.name}`}>
			<form
				className={styles.form}
				onSubmit={(event) => {
					event.preventDefault();
					if (name.trim() !== "") {
						void save();
					}
				}}
			>
				{cell === undefined ? (
					<p className={styles.muted}>
						Agents who all reach each other, and whoever leads them. They can talk, and don't have to. A task you
						give the cell is answered by one of them for all.
					</p>
				) : null}
				<div className={styles.pair}>
					<Field.Root>
						<Field.Label>Name</Field.Label>
						<Input
							autoFocus={true}
							data-kurowire-field="cell"
							maxLength={60}
							onFocus={(event) => event.target.select()}
							onValueChange={setName}
							value={name}
						/>
					</Field.Root>
					<Field.Root>
						<Field.Label>Led by</Field.Label>
						<select
							className={styles.select}
							data-kurowire-field="lead"
							onChange={(event) => setLead(event.target.value)}
							value={lead}
						>
							<option value="">You alone</option>
							{operators.map((agent) => (
								<option key={agent.id} value={agent.id}>
									{agent.name}
								</option>
							))}
						</select>
					</Field.Root>
				</div>
				<Field.Root>
					<Field.Label>What it is for</Field.Label>
					<TextArea
						data-kurowire-field="goal"
						maxLength={400}
						onValueChange={setGoal}
						placeholder="Find out why checkout is slow, and fix it"
						rows={2}
						value={goal}
					/>
				</Field.Root>
				{cell === undefined ? (
					<section className={styles.pick}>
						<b>Spawn in it</b>
						<div className={styles.chips}>
							{roles
								.filter((role) => !role.operator)
								.map((role) => {
									const many = spawned[role.id] ?? 0;
									return (
										<span className={styles.counted} data-on={many > 0 ? "" : undefined} key={role.id}>
											<button
												aria-label={`Add a ${role.name}`}
												className={styles.chip}
												data-kurowire-cell-role={role.name}
												onClick={() => setSpawned({ ...spawned, [role.id]: many + 1 })}
												type="button"
											>
												{role.name}
												{many > 0 ? <b>×{many}</b> : null}
											</button>
											{many > 0 ? (
												<button
													aria-label={`One ${role.name} less`}
													className={styles.less}
													onClick={() => setSpawned({ ...spawned, [role.id]: many - 1 })}
													type="button"
												>
													−
												</button>
											) : null}
										</span>
									);
								})}
						</div>
					</section>
				) : null}
				{cell !== undefined || free.length === 0 ? null : (
					<section className={styles.pick}>
						<b>Take in from the grid</b>
						<div className={styles.chips}>
							{free.map((agent) => (
								<button
									aria-pressed={joins.includes(agent.id)}
									className={styles.chip}
									data-kurowire-cell-joins={agent.name}
									key={agent.id}
									onClick={() => setJoins(toggled(joins, agent.id))}
									type="button"
								>
									{agent.name}
								</button>
							))}
						</div>
					</section>
				)}
				{pins.length === 0 ? null : (
					<section className={styles.pick}>
						<b>Notes all of it reads and edits</b>
						<div className={styles.chips}>
							{pins.map((pin) => (
								<button
									aria-pressed={notes.includes(pin.id)}
									className={styles.chip}
									data-kurowire-cell-pin={pin.name}
									key={pin.id}
									onClick={() => setNotes(toggled(notes, pin.id))}
									type="button"
								>
									{pin.name}
								</button>
							))}
						</div>
					</section>
				)}
				<fieldset aria-label="Colour" className={styles.hues}>
					{HUES.map((each) => (
						<button
							aria-label={each}
							aria-pressed={hue === each}
							data-hue={each}
							key={each}
							onClick={() => setHue(each)}
							type="button"
						/>
					))}
				</fieldset>
				<Actions error={error} onClose={onClose}>
					<Button
						data-kurowire-submit=""
						disabled={name.trim() === ""}
						hierarchy="primary"
						pending={pending}
						type="submit"
					>
						{cell !== undefined ? "Save" : count === 0 ? "Make an empty cell" : `Make a cell of ${count}`}
					</Button>
				</Actions>
			</form>
		</Frame>
	);
}

/** A session or a thing the project has already, put on the grid. */
function ExistingDialog({
	dialog,
	onClose,
}: {
	readonly dialog: Extract<Dialog, { kind: "existing" }>;
	readonly onClose: () => void;
}) {
	const { workspace, data, sector } = useKurowire();
	const { error, run } = useCalls(onClose);
	const place = useWorkspace(workspace, ["children"] as const);
	const listed = useThings(workspace);
	const icon = useKindIcon();
	const [query, setQuery] = useState("");
	const has = (name: string) => name.toLowerCase().includes(query.trim().toLowerCase());
	const here = new Set(data.agents.map((agent) => agent.id as string));
	const pinned = new Set(data.pins.filter((pin) => pin.sector === sector).map((pin) => pin.thing as string));
	const sessions =
		place.kind === "ready"
			? place.held.data.children.rows.filter(
					(row) => row.kind === SessionWorkspace.name && !here.has(row.workspace) && has(row.name),
				)
			: [];
	const things =
		listed.kind === "ready"
			? listed.rows.filter(
					(row) => row.from === null && SHOWN.has(row.kind) && !pinned.has(row.thing) && has(row.name),
				)
			: [];
	const Session = icon(SessionWorkspace.name);
	return (
		<Frame name="existing" onClose={onClose} title="Add something already here">
			<Input
				aria-label="Search"
				autoFocus={true}
				onValueChange={setQuery}
				placeholder="Search this project"
				value={query}
			/>
			<div className={styles.pickList}>
				{sessions.length === 0 ? null : <h3>Sessions</h3>}
				{sessions.map((row) => (
					<button
						className={styles.pickRow}
						key={row.workspace}
						onClick={() =>
							void run((edit, ctx) =>
								edit.adopt(
									{
										session: row.workspace as string as SessionId,
										name: row.name.slice(0, 60) || "Session",
										sector,
										...(dialog.at ?? {}),
									},
									ctx,
								),
							)
						}
						type="button"
					>
						<Session />
						<span>{row.name}</span>
					</button>
				))}
				{things.length === 0 ? null : <h3>Things</h3>}
				{things.map((row) => {
					const Icon = icon(row.kind);
					return (
						<button
							className={styles.pickRow}
							key={row.thing}
							onClick={() =>
								void run((edit, ctx) =>
									edit.pin(
										{
											thing: row.thing as ThingId,
											kind: row.kind,
											name: row.name,
											sector,
											w: 420,
											h: 360,
											...(dialog.at ?? {}),
										},
										ctx,
									),
								)
							}
							type="button"
						>
							<Icon />
							<span>{row.name}</span>
						</button>
					);
				})}
				{sessions.length + things.length === 0 ? (
					<p className={styles.muted}>Nothing else in this project{query === "" ? "" : " by that name"}.</p>
				) : null}
			</div>
			<Actions error={error} onClose={onClose}>
				{null}
			</Actions>
		</Frame>
	);
}

/** The project's things that show something worth a place on a grid. */
const SHOWN = new Set(Object.keys(SHOWN_KINDS));

function FindDialog({ onClose }: { readonly onClose: () => void }) {
	const kurowire = useKurowire();
	useStatuses(kurowire.statuses);
	const { data, acts } = kurowire;
	const [query, setQuery] = useState("");
	const [at, setAt] = useState(0);
	const words = query.trim().toLowerCase();
	const found = data.agents.filter((agent) => `${agent.name} ${agent.role}`.toLowerCase().includes(words));
	const go = (index: number) => {
		const agent = found[index];
		if (agent === undefined) {
			return;
		}
		onClose();
		acts.show(agent.sector, agent.id);
	};
	return (
		<Frame name="find" onClose={onClose} title="Find an agent">
			<Input
				aria-label="Agent"
				autoFocus={true}
				onKeyDown={(event) => {
					if (event.key === "ArrowDown") {
						setAt((now) => Math.min(now + 1, found.length - 1));
					} else if (event.key === "ArrowUp") {
						setAt((now) => Math.max(now - 1, 0));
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
				{found.map((agent, index) => {
					const { tone, words: state } = doing(kurowire, agent.id);
					return (
						<button
							aria-current={index === at ? "true" : undefined}
							className={styles.pickRow}
							key={agent.id}
							onClick={() => go(index)}
							type="button"
						>
							<Kuro mood={moodOf(tone, kurowire.statuses.of(agent.id).answeredAt > 0)} />
							<span>
								{agent.name} <small>{state}</small>
							</span>
							<small>{data.sectors.find((sector) => sector.id === agent.sector)?.name}</small>
						</button>
					);
				})}
				{found.length === 0 ? <p className={styles.muted}>No agent by that name.</p> : null}
			</div>
		</Frame>
	);
}

// Sectors

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
function SectorDialog({
	protocols,
	onClose,
}: {
	readonly protocols: readonly Protocol[];
	readonly onClose: () => void;
}) {
	const { acts, git, data } = useKurowire();
	const { pending, error, run } = useCalls(onClose);
	const core = git.get(CORE);
	const [name, setName] = useState("");
	const [kind, setKind] = useState<"worktree" | "shared">(core?.repo === false ? "shared" : "worktree");
	const [branch, setBranch] = useState<string>();
	const [base, setBase] = useState("");
	const [carry, setCarry] = useState(false);
	const [seed, setSeed] = useState(false);
	const [plan, setPlan] = useState("");
	const unborn = error?.includes("no commit yet") === true;
	const open = async () => {
		let made: string | undefined;
		const done = await run(async (edit, ctx) => {
			const sector = await edit.openSector(
				{
					name: name.trim(),
					kind,
					...(branch === undefined || branch.trim() === "" ? {} : { branch: branch.trim() }),
					...(base.trim() === "" ? {} : { base: base.trim() }),
					carry,
					seed,
				},
				ctx,
			);
			made = sector.id;
			if (plan !== "") {
				await edit.applyProtocol({ protocol: plan, sector: sector.id }, ctx);
			}
		});
		if (!done || made === undefined) {
			return;
		}
		acts.show(made);
		if (plan !== "") {
			acts.fit();
		}
	};
	return (
		<Frame name="sector" onClose={onClose} title="New sector">
			<form
				className={styles.form}
				onSubmit={(event) => {
					event.preventDefault();
					if (name.trim() !== "") {
						void open();
					}
				}}
			>
				<Field.Root>
					<Field.Label>What is it for?</Field.Label>
					<Input
						autoFocus={true}
						data-kurowire-field="sector"
						maxLength={60}
						onValueChange={setName}
						placeholder="Fix the login redirect"
						value={name}
					/>
				</Field.Root>
				<SegmentedControl.Root
					aria-label="Where its agents work"
					onValueChange={(value) => value[0] !== undefined && setKind(value[0] as typeof kind)}
					value={[kind]}
				>
					<SegmentedControl.Item value="worktree">Its own git worktree</SegmentedControl.Item>
					<SegmentedControl.Item value="shared">The project's folder</SegmentedControl.Item>
				</SegmentedControl.Root>
				{kind === "worktree" ? (
					<>
						<WorktreeWords />
						<details className={styles.details} data-kurowire-branch="">
							<summary>
								Branch{" "}
								<code>
									{(branch ?? "").trim() || (name.trim() === "" ? "named after it" : branchName(name))}
								</code>
								, from <code>{base.trim() || core?.branch || "the project's commit"}</code>
							</summary>
							<div className={styles.pair}>
								<Field.Root>
									<Field.Label>Branch</Field.Label>
									<Input
										onValueChange={setBranch}
										placeholder={name.trim() === "" ? "from the name" : branchName(name)}
										value={branch ?? ""}
									/>
								</Field.Root>
								<Field.Root>
									<Field.Label>Starts from</Field.Label>
									<Input
										onValueChange={setBase}
										placeholder={core?.branch ? `${core.branch}, as it is` : "the project's commit"}
										value={base}
									/>
								</Field.Root>
							</div>
						</details>
						{(core?.dirty ?? 0) > 0 ? (
							<Toggle
								checked={carry}
								hint={`${sure(core).dirty} file${sure(core).dirty === 1 ? "" : "s"} in the project ${sure(core).dirty === 1 ? "is" : "are"} not committed`}
								label="Copy uncommitted changes too"
								onChange={setCarry}
							/>
						) : null}
						{unborn || seed ? (
							<Toggle
								checked={seed}
								hint="A branch starts from a commit, and this repository has none"
								label="Make an empty first commit"
								name="seed"
								onChange={setSeed}
							/>
						) : null}
					</>
				) : (
					<p className={styles.muted}>
						No worktree: only the grid is its own, and agents here change the same files as Core's. For example
						for research, writing, planning, a second crew, or a project without git.
					</p>
				)}
				<StartWith onPick={setPlan} picked={plan} protocols={protocols} />
				<Actions error={error} onClose={onClose}>
					<Button
						data-kurowire-submit=""
						disabled={name.trim() === ""}
						hierarchy="primary"
						pending={pending}
						type="submit"
					>
						{data.sectors.length > 1 ? "Open sector" : "Open the first sector"}
					</Button>
				</Actions>
			</form>
		</Frame>
	);
}

/** Who works in a new sector from the start: each crew drawn, and what the one picked is for; nobody, to begin with. */
function StartWith({
	protocols,
	picked,
	onPick,
}: {
	readonly protocols: readonly Protocol[];
	readonly picked: string;
	readonly onPick: (id: string) => void;
}) {
	const crews = ownFirst(protocols).filter(({ id }) => !OPENS_SECTORS.has(id));
	const wordsOf = (plan: Protocol) => plan.description || `${plan.agents.length} agents, saved by you.`;
	const choice = (id: string, name: string, words: string, plan?: Protocol) => (
		<label
			className={styles.crewChoice}
			data-kurowire-start-with={name}
			data-picked={picked === id ? "" : undefined}
			key={id}
			title={words}
		>
			<input checked={picked === id} name="start-with" onChange={() => onPick(id)} type="radio" value={id} />
			{plan === undefined ? <span className={styles.nobodyYet}>+</span> : <Sketch plan={plan} />}
			<strong>{name}</strong>
		</label>
	);
	const nobody = "Open it empty, and add whom you like.";
	const plan = crews.find(({ id }) => id === picked);
	return (
		<fieldset className={styles.startWith}>
			<legend>Start with</legend>
			<div className={styles.crews}>
				{choice("", "Nobody yet", nobody)}
				{crews.map((each) => choice(each.id, each.name, wordsOf(each), each))}
			</div>
			<p className={styles.muted} data-kurowire-start-words="">
				{plan === undefined ? nobody : wordsOf(plan)}
			</p>
		</fieldset>
	);
}

/** What a sector is to who knows git: a worktree, what that gives, and when to want one. */
function WorktreeWords() {
	return (
		<div className={styles.explained} data-kurowire-worktree="">
			<p>
				This sector gets a <b>git worktree</b>: a second checkout of this repository, in a folder of its own, on a
				branch of its own.
			</p>
			<ul>
				<li>What agents change there touches neither your files nor another sector's.</li>
				<li>
					It is ready to run: dependencies and local settings such as <code>.env</code> are copied along.
				</li>
				<li>You see its diff, and merge it into your branch when it is good. Or close it, and nothing happened.</li>
			</ul>
			<p className={styles.muted}>
				For example for features built at the same time, a risky refactor, a fix while something else is under way,
				two attempts at one problem, or a look at a pull request.
			</p>
		</div>
	);
}

/** Reads the sectors' git state again as a dialog about it opens, and while it is: files change outside Pi too. */
function useFreshGit() {
	const { acts } = useKurowire();
	useEffect(() => {
		acts.look();
		const timer = setInterval(acts.look, 3000);
		return () => clearInterval(timer);
	}, [acts]);
}

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
function MergeDialog({ sector: id, onClose }: { readonly sector: string; readonly onClose: () => void }) {
	const { data, git, acts, statuses } = useKurowire();
	useFreshGit();
	const { pending, error, run } = useCalls(onClose);
	const sector = data.sectors.find((each) => each.id === id);
	const state = git.get(id);
	const core = git.get(CORE);
	const [commit, setCommit] = useState(sector?.report?.text ?? sector?.name ?? "");
	const [message, setMessage] = useState("");
	const [squash, setSquash] = useState(false);
	const [close, setClose] = useState(true);
	if (sector === undefined) {
		return null;
	}
	const busy = data.agents.filter((agent) => agent.sector === id && statuses.of(agent.id).activity === "working");
	const into = state?.base ?? "the project's branch";
	const ready = state !== undefined && state.ahead > 0 && state.dirty === 0 && state.conflicts.length === 0;
	const facts = [
		state !== undefined && state.ahead > 0
			? `${state.ahead} commit${state.ahead === 1 ? "" : "s"}`
			: "no commits yet",
		state === undefined ? "" : `+${state.added} −${state.removed} lines`,
		state !== undefined && state.behind > 0 ? `${state.behind} behind ${into}` : "",
	].filter((fact) => fact !== "");
	return (
		<Frame name="merge" onClose={onClose} title={`Merge ${sector.name}`}>
			<div className={styles.form}>
				<p>
					Merges the branch <code>{sector.branch}</code>, this sector's worktree, into <code>{into}</code> on this
					machine. Nothing is pushed.
				</p>
				<p className={styles.muted}>{facts.join(" · ")}</p>
				{busy.length === 0 ? null : (
					<p className={styles.warning}>
						{busy.map((agent) => agent.name).join(", ")} {busy.length === 1 ? "is" : "are"} still working on it.
					</p>
				)}
				{state !== undefined && state.dirty > 0 ? (
					<section className={styles.block}>
						<b>
							{state.dirty} file{state.dirty === 1 ? "" : "s"} not committed yet
						</b>
						<ul className={styles.files}>
							{state.files.slice(0, 8).map((file) => (
								<li key={file.path}>
									<code>{file.status}</code> {file.path}
								</li>
							))}
							{state.files.length > 8 ? <li>and {state.dirty - 8} more</li> : null}
						</ul>
						<Input
							aria-label="Commit message"
							onValueChange={setCommit}
							placeholder="What changed"
							value={commit}
						/>
						<Button
							data-kurowire-commit=""
							disabled={commit.trim() === ""}
							hierarchy="secondary"
							onClick={() =>
								void run((edit, ctx) => edit.commitSector({ id, message: commit.trim() }, ctx), {
									stay: true,
									say: "Committed",
								}).then(() => acts.look())
							}
							pending={pending}
						>
							Commit them
						</Button>
					</section>
				) : null}
				{state !== undefined && state.conflicts.length > 0 ? (
					<section className={styles.block}>
						<b>It would conflict with {into}</b>
						<ul className={styles.files}>
							{state.conflicts.slice(0, 8).map((path) => (
								<li key={path}>{path}</li>
							))}
						</ul>
						<p className={styles.muted}>
							Ask an agent in this sector to merge <code>{into}</code> into it and resolve them, then merge.
						</p>
					</section>
				) : null}
				{(core?.dirty ?? 0) > 0 ? (
					<p className={styles.muted}>
						The project itself has {sure(core).dirty} uncommitted file{sure(core).dirty === 1 ? "" : "s"}. Merging
						is refused if they are changes to files git knows.
					</p>
				) : null}
				<Field.Root>
					<Field.Label>Message</Field.Label>
					<Input onValueChange={setMessage} placeholder={`Merge ${sector.name}`} value={message} />
				</Field.Root>
				<Toggle checked={squash} label="As a single commit" onChange={setSquash} />
				<Toggle
					checked={close}
					hint="Its worktree and branch go, its agents are archived"
					label="Close the sector after"
					name="close"
					onChange={setClose}
				/>
				<Actions error={error} onClose={onClose}>
					<Button
						data-kurowire-submit=""
						disabled={!ready}
						hierarchy="primary"
						onClick={() =>
							void run(
								async (edit, ctx) => {
									const merged = await edit.mergeSector(
										{ id, squash, close, ...(message.trim() === "" ? {} : { message: message.trim() }) },
										ctx,
									);
									if (merged.closed) {
										acts.show(CORE);
									}
								},
								{ say: `${sector.name} merged into ${into}` },
							)
						}
						pending={pending}
					>
						Merge into {into}
					</Button>
				</Actions>
			</div>
		</Frame>
	);
}

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
function CloseDialog({ sector: id, onClose }: { readonly sector: string; readonly onClose: () => void }) {
	const { data, git, acts } = useKurowire();
	useFreshGit();
	const { pending, error, run } = useCalls(onClose);
	const sector = data.sectors.find((each) => each.id === id);
	const state = git.get(id);
	if (sector === undefined) {
		return null;
	}
	const agents = data.agents.filter((agent) => agent.sector === id).length;
	const unmerged = sector.kind === "worktree" && ((state?.ahead ?? 0) > 0 || (state?.dirty ?? 0) > 0);
	return (
		<Frame name="close" onClose={onClose} title={`Close ${sector.name}?`}>
			<div className={styles.form}>
				<p>
					{agents === 0
						? ""
						: `Its ${agents === 1 ? "agent is" : `${agents} agents are`} archived; you can restore ${agents === 1 ? "it" : "them"} from Archive. `}
					{sector.kind === "worktree"
						? "Its folder and branch are deleted."
						: "The project's files stay as they are."}
				</p>
				{unmerged ? (
					<p className={styles.warning}>
						It has work that isn't merged
						{state === undefined
							? ""
							: ` (${[state.ahead > 0 ? `${state.ahead} commits` : "", state.dirty > 0 ? `${state.dirty} uncommitted files` : ""].filter(Boolean).join(", ")})`}
						. Kurowire keeps a copy in git under <code>refs/kurowire/closed</code>.
					</p>
				) : null}
				<Actions error={error} onClose={onClose}>
					<Button
						data-kurowire-submit=""
						hierarchy="primary"
						onClick={() =>
							void run(async (edit, ctx) => {
								const { recovery } = await edit.closeSector({ id, discard: unmerged }, ctx);
								acts.show(CORE);
								acts.say(
									recovery === ""
										? `${sector.name} closed`
										: `${sector.name} closed. Its work is kept at ${recovery}`,
								);
							})
						}
						pending={pending}
						semantic="negative"
					>
						{unmerged ? "Close without merging" : "Close sector"}
					</Button>
				</Actions>
			</div>
		</Frame>
	);
}

// Protocols

function ProtocolsDialog({
	protocols,
	onClose,
	onRemove,
	saving,
}: {
	readonly protocols: readonly Protocol[];
	readonly onClose: () => void;
	readonly onRemove: ((id: string) => void) | undefined;
	readonly saving: boolean;
}) {
	const { data, sector, selected, acts } = useKurowire();
	const { pending, error, run } = useCalls(onClose);
	const [save, setSave] = useState(saving);
	const [name, setName] = useState("");
	const [description, setDescription] = useState("");
	const here = [...data.agents, ...data.pins]
		.filter((each) => each.sector === sector)
		.map((each) => each.id as string);
	const picked = here.filter((id) => selected.has(id));
	const ids = picked.length > 1 ? picked : here;
	const [applying, setApplying] = useState<string>();
	const apply = async (plan: Protocol) => {
		setApplying(plan.id);
		let first: string | undefined;
		const done = await run(async (edit, ctx) => {
			const { agents } = await edit.applyProtocol({ protocol: plan.id, sector }, ctx);
			first = agents[0]?.id;
		});
		setApplying(undefined);
		if (!done) {
			return;
		}
		if (here.length === 0) {
			acts.fit();
		} else {
			acts.show(sector, first);
		}
	};
	if (save) {
		return (
			<Frame name="save-protocol" onClose={onClose} title="Save as protocol">
				<form
					className={styles.form}
					onSubmit={(event) => {
						event.preventDefault();
						if (name.trim() !== "") {
							void run(
								(edit, ctx) =>
									edit.saveProtocol({ name: name.trim(), description: description.trim(), ids }, ctx),
								{
									say: `${name.trim()} saved for every grid`,
								},
							);
						}
					}}
				>
					<p className={styles.muted}>
						{picked.length > 1 ? `The ${picked.length} cards you selected` : "Everything in this sector"}: roles,
						briefs, cells, notes with their words, uplinks and layout. Not conversations.
					</p>
					<Field.Root>
						<Field.Label>Name</Field.Label>
						<Input autoFocus={true} maxLength={60} onValueChange={setName} value={name} />
					</Field.Root>
					<Field.Root>
						<Field.Label>What it is for (optional)</Field.Label>
						<Input maxLength={400} onValueChange={setDescription} value={description} />
					</Field.Root>
					<Actions error={ids.length === 0 ? "There is nothing in this sector to save" : error} onClose={onClose}>
						<Button
							data-kurowire-submit=""
							disabled={name.trim() === "" || ids.length === 0}
							hierarchy="primary"
							pending={pending}
							type="submit"
						>
							Save
						</Button>
					</Actions>
				</form>
			</Frame>
		);
	}
	return (
		<Frame name="protocols" onClose={onClose} title="Protocols" wide={true}>
			<div className={styles.gallery}>
				{ownFirst(protocols).map((plan) => (
					<article className={styles.plan} key={plan.id}>
						<button
							aria-label={`Put ${plan.name} on the grid`}
							className={styles.planPress}
							data-kurowire-protocol={plan.name}
							disabled={pending}
							onClick={() => void apply(plan)}
							type="button"
						>
							<Sketch plan={plan} />
							<strong>{applying === plan.id ? "Setting up…" : plan.name}</strong>
							<span>{plan.description}</span>
						</button>
						{plan.id.startsWith("kurowire:") || onRemove === undefined ? null : (
							<button className={styles.textButton} onClick={() => onRemove(plan.id)} type="button">
								Delete
							</button>
						)}
					</article>
				))}
			</div>
			<Actions error={error} onClose={onClose}>
				<Button disabled={here.length === 0} hierarchy="secondary" onClick={() => setSave(true)}>
					Save this sector as one…
				</Button>
			</Actions>
		</Frame>
	);
}

/** A protocol's shape: its cards and links, small. */
export function Sketch({ plan }: { readonly plan: Protocol }) {
	// A cell is one card, its agents in it.
	const cells = plan.cells.map(({ key, name, hue, goal, x = 0, y = 0 }) => {
		const members = plan.agents.filter(({ cell }) => cell === key).length;
		const size = cellSize(members, goal !== undefined);
		return { key, name, hue, members, x, y, w: size.w, h: size.h, operator: false, note: false, cell: null };
	});
	const boxes = [
		...plan.agents
			.filter(({ cell }) => !cells.some(({ key }) => key === cell))
			// By their roles: their names say nothing before they are there.
			.map((agent) => ({ ...agent, name: agent.role || agent.name, note: false, members: 0, hue: undefined })),
		...plan.notes.map((note) => ({ ...note, operator: false, note: true, cell: null, members: 0, hue: undefined })),
		...cells,
	];
	if (boxes.length === 0) {
		return null;
	}
	const [left, top] = [Math.min(...boxes.map((box) => box.x)), Math.min(...boxes.map((box) => box.y))];
	const [w, h] = [
		Math.max(...boxes.map((box) => box.x + box.w)) - left,
		Math.max(...boxes.map((box) => box.y + box.h)) - top,
	];
	const middle = (key: string) => {
		const inside = plan.agents.find((agent) => agent.key === key)?.cell;
		const ends = boxes.filter((box) => box.key === key || box.key === inside);
		if (ends.length === 0) {
			return undefined;
		}
		return {
			x: ends.reduce((sum, box) => sum + box.x + box.w / 2, 0) / ends.length - left,
			y: ends.reduce((sum, box) => sum + box.y + box.h / 2, 0) / ends.length - top,
		};
	};
	return (
		<svg aria-hidden="true" className={styles.sketch} viewBox={`-60 -60 ${w + 120} ${h + 120}`}>
			{plan.links.map(({ a, b }) => {
				const [from, to] = [middle(a), middle(b)];
				return from === undefined || to === undefined ? null : (
					<path d={`M ${from.x} ${from.y} H ${(from.x + to.x) / 2} V ${to.y} H ${to.x}`} key={`${a} ${b}`} />
				);
			})}
			{boxes.map((box) => (
				<g key={box.key} transform={`translate(${box.x - left} ${box.y - top})`}>
					<rect
						data-hue={box.hue}
						data-operator={box.operator ? "" : undefined}
						data-note={box.note ? "" : undefined}
						height={box.h}
						rx="26"
						width={box.w}
					/>
					{Array.from({ length: Math.min(box.members, 5) }, (_, at) => (
						<circle
							cx={box.w / 2 + (at - (Math.min(box.members, 5) - 1) / 2) * 62}
							cy={box.h / 2 + 62}
							data-hue={box.hue}
							// biome-ignore lint/suspicious/noArrayIndexKey: they are all alike.
							key={at}
							r="20"
						/>
					))}
					<text x={box.w / 2} y={box.h / 2 + (box.members > 0 ? 0 : 22)}>
						{box.name.length > 12 ? `${box.name.slice(0, 11)}…` : box.name}
					</text>
				</g>
			))}
		</svg>
	);
}

// Daemons and settings

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

/** A daemon's rule in words. */
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
export function ruleWords(rule: DaemonRule): string {
	switch (rule.kind) {
		case "every":
			return rule.minutes % 1440 === 0
				? `Every ${rule.minutes === 1440 ? "day" : `${rule.minutes / 1440} days`}`
				: rule.minutes % 60 === 0
					? `Every ${rule.minutes === 60 ? "hour" : `${rule.minutes / 60} hours`}`
					: `Every ${rule.minutes} minutes`;
		case "weekly": {
			const days = [...rule.days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
			const words =
				days.length === 7
					? "Every day"
					: days.join() === "1,2,3,4,5"
						? "Weekdays"
						: days.map((day) => DAYS[day]).join(", ");
			return `${words} at ${rule.at}`;
		}
		case "once":
			return `Once, ${new Date(rule.at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}`;
	}
}

function DaemonsDialog({ onClose, to }: { readonly onClose: () => void; readonly to: SessionId | undefined }) {
	const { data, acts } = useKurowire();
	const { pending, error, run } = useCalls(onClose);
	const [making, setMaking] = useState(to !== undefined || data.daemons.length === 0);
	const [agent, setAgent] = useState<string>(to ?? data.agents[0]?.id ?? "");
	const [name, setName] = useState("");
	const [prompt, setPrompt] = useState("");
	const [kind, setKind] = useState<DaemonRule["kind"]>("weekly");
	const [every, setEvery] = useState("60");
	const [days, setDays] = useState<readonly number[]>([1, 2, 3, 4, 5]);
	const [at, setAt] = useState("09:00");
	const [once, setOnce] = useState("");
	const nameOf = (id: string) => data.agents.find((each) => each.id === id)?.name ?? "?";
	const rule = useMemo((): DaemonRule | undefined => {
		if (kind === "every") {
			const minutes = Math.round(Number(every));
			return minutes >= 1 && minutes <= 10_080 ? { kind, minutes } : undefined;
		}
		if (kind === "weekly") {
			return days.length > 0 && /^\d\d:\d\d$/.test(at) ? { kind, days: [...days], at } : undefined;
		}
		const time = new Date(once).getTime();
		return Number.isFinite(time) ? { kind, at: time as EpochMs } : undefined;
	}, [kind, every, days, at, once]);
	const change = (daemon: Daemon, on: boolean) => {
		const { id, name: called, prompt: words, to: target, rule: when, skipBusy } = daemon;
		void run(
			(edit, ctx) => edit.putDaemon({ id, name: called, prompt: words, to: target, rule: when, skipBusy, on }, ctx),
			{ stay: true },
		);
	};
	return (
		<Frame name="daemons" onClose={onClose} title="Daemons">
			{data.daemons.length === 0 ? null : (
				<ul className={styles.daemons}>
					{data.daemons.map((daemon) => (
						<li key={daemon.id}>
							<div>
								<strong>{daemon.name}</strong>
								<small>
									{nameOf(daemon.to)} · {ruleWords(daemon.rule)}
									{daemon.last === null ? "" : " · last "}
									{daemon.last === null ? null : <TimeAgo at={daemon.last} />}
									{daemon.outcome === "failed"
										? " failed"
										: daemon.outcome === "skipped"
											? " skipped, it was busy"
											: ""}
								</small>
							</div>
							<button
								className={styles.textButton}
								onClick={() =>
									void run((edit, ctx) => edit.runDaemon({ id: daemon.id }, ctx), {
										stay: true,
										say: "Sent",
									})
								}
								type="button"
							>
								Run now
							</button>
							<button
								className={styles.textButton}
								onClick={() =>
									void run((edit, ctx) => edit.removeDaemon({ id: daemon.id }, ctx), { stay: true })
								}
								type="button"
							>
								Delete
							</button>
							<Switch.Root
								aria-label={`${daemon.name} on`}
								checked={daemon.on}
								onCheckedChange={(on) => change(daemon, on)}
							>
								<Switch.Thumb />
							</Switch.Root>
						</li>
					))}
				</ul>
			)}
			{making ? (
				data.agents.length === 0 ? (
					<>
						<p className={styles.muted}>A daemon sends an agent a prompt by the clock. Spawn an agent first.</p>
						<Actions error={error} onClose={onClose}>
							{null}
						</Actions>
					</>
				) : (
					<form
						className={styles.form}
						onSubmit={(event) => {
							event.preventDefault();
							if (rule === undefined || prompt.trim() === "") {
								return;
							}
							const called = name.trim() === "" ? prompt.trim().slice(0, 40) : name.trim();
							void run(
								(edit, ctx) =>
									edit.putDaemon({ name: called, prompt: prompt.trim(), to: agent as SessionId, rule }, ctx),
								{
									stay: true,
									say: "Daemon started",
								},
							).then((done) => {
								if (!done) {
									return;
								}
								setMaking(false);
								setPrompt("");
								setName("");
								acts.look();
							});
						}}
					>
						<div className={styles.pair}>
							<label className={styles.inline}>
								Agent
								<select
									className={styles.select}
									onChange={(event) => setAgent(event.target.value)}
									value={agent}
								>
									{data.agents.map((each) => (
										<option key={each.id} value={each.id}>
											{each.name}
										</option>
									))}
								</select>
							</label>
							<Input
								aria-label="Name"
								maxLength={60}
								onValueChange={setName}
								placeholder="Name (optional)"
								value={name}
							/>
						</div>
						<TextArea
							aria-label="Prompt"
							autoFocus={true}
							onValueChange={setPrompt}
							placeholder="Summarize what changed since yesterday"
							rows={3}
							value={prompt}
						/>
						<SegmentedControl.Root
							aria-label="When"
							onValueChange={(value) => value[0] !== undefined && setKind(value[0] as typeof kind)}
							value={[kind]}
						>
							<SegmentedControl.Item value="weekly">On days</SegmentedControl.Item>
							<SegmentedControl.Item value="every">Every so often</SegmentedControl.Item>
							<SegmentedControl.Item value="once">Once</SegmentedControl.Item>
						</SegmentedControl.Root>
						{kind === "every" ? (
							<div className={styles.inline}>
								Every
								<Input aria-label="Minutes" onValueChange={setEvery} value={every} />
								minutes
							</div>
						) : kind === "weekly" ? (
							<div className={styles.inline}>
								<span className={styles.chips}>
									{[1, 2, 3, 4, 5, 6, 0].map((day) => (
										<button
											aria-pressed={days.includes(day)}
											className={styles.chip}
											key={day}
											onClick={() =>
												setDays((now) =>
													now.includes(day) ? now.filter((each) => each !== day) : [...now, day],
												)
											}
											type="button"
										>
											{DAYS[day]}
										</button>
									))}
								</span>
								<input
									aria-label="Time"
									className={styles.select}
									onChange={(event) => setAt(event.target.value)}
									type="time"
									value={at}
								/>
							</div>
						) : (
							<input
								aria-label="Day and time"
								className={styles.select}
								onChange={(event) => setOnce(event.target.value)}
								type="datetime-local"
								value={once}
							/>
						)}
						<p className={styles.muted}>Runs while Pi does, and skips a turn while its agent is busy.</p>
						<Actions error={error} onClose={onClose}>
							<Button
								data-kurowire-submit=""
								disabled={rule === undefined || prompt.trim() === ""}
								hierarchy="primary"
								pending={pending}
								type="submit"
							>
								Start daemon
							</Button>
						</Actions>
					</form>
				)
			) : (
				<Actions error={error} onClose={onClose}>
					<Button disabled={data.agents.length === 0} hierarchy="secondary" onClick={() => setMaking(true)}>
						New daemon
					</Button>
				</Actions>
			)}
		</Frame>
	);
}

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
	const [text, setText] = useState(value === 0 ? "" : String(value));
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
				onBlur={() => {
					const next = text.trim() === "" ? 0 : Math.max(0, Math.round(Number(text)));
					if (!Number.isFinite(next)) {
						return setText(value === 0 ? "" : String(value));
					}
					setText(next === 0 ? "" : String(next));
					if (next !== value) {
						onChange(next);
					}
				}}
				onValueChange={setText}
				placeholder="No limit"
				value={text}
			/>
		</label>
	);
}

function SettingsDialog({ onClose }: { readonly onClose: () => void }) {
	const { data, acts, mayEdit } = useKurowire();
	const collapsed = useAllCollapsed();
	const { error, run } = useCalls(onClose);
	const { settings } = data;
	const neon = useNeon();
	const set = (change: Partial<Settings>) => void run((edit, ctx) => edit.setSettings(change, ctx), { stay: true });
	return (
		<Frame name="settings" onClose={onClose} title="Grid settings">
			<div className={styles.form}>
				{mayEdit ? (
					<section className={styles.settings}>
						<h3>Guardrails</h3>
						<p className={styles.muted}>
							What agents may do without asking you. You can step into any of them at any time, whatever is set
							here.
						</p>
						<Toggle
							checked={settings.operatorsSpawn}
							hint="They can add agents to the grid without you. Off: they can ask you to."
							label="Operators may spawn agents"
							name="operators-spawn"
							onChange={(operatorsSpawn) => set({ operatorsSpawn })}
						/>
						<Limit
							hint="Operators add no more once there are so many. You still can."
							label="Most agents on the grid"
							name="agents"
							onChange={(maxAgents) => set({ maxAgents })}
							value={settings.maxAgents}
						/>
						<Toggle
							checked={settings.operatorsMerge}
							hint="They can merge a sector whose work is committed, without conflicts, into the project's branch. Off: only you can."
							label="Operators may merge sectors"
							name="operators-merge"
							onChange={(operatorsMerge) => set({ operatorsMerge })}
						/>
						<Toggle
							checked={settings.agentsPush}
							hint="They can push branches and open pull requests, with your git sign-in. Off: they are told to leave that to you."
							label="Agents may push"
							name="agents-push"
							onChange={(agentsPush) => set({ agentsPush })}
						/>
						<Toggle
							checked={settings.agentsEditGlobals}
							hint="They can change what agents in every project read. Off: they read it, and only you edit it."
							label="Agents may edit global notes"
							name="agents-edit-globals"
							onChange={(agentsEditGlobals) => set({ agentsEditGlobals })}
						/>
						<Limit
							hint="Messages and tasks between agents. A stop for those that keep each other busy."
							label="Most messages an hour"
							name="hourly"
							onChange={(hourly) => set({ hourly })}
							value={settings.hourly}
						/>
						<Toggle
							checked={settings.frozen}
							hint="Holds messages, tasks and daemons. You can still write to every agent."
							label="Frozen"
							name="frozen"
							onChange={(frozen) => set({ frozen })}
						/>
					</section>
				) : null}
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
				<ErrorLine text={error} />
				<Modal.Actions>
					<Button hierarchy="primary" onClick={onClose}>
						Done
					</Button>
				</Modal.Actions>
			</div>
		</Frame>
	);
}
