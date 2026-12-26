// An agent: spawned with a role, a brief and a first message, or changed.

import { Field, Input, TextArea } from "@earendil-works/elanor-react";
import type { SessionId } from "@earendil-works/pi-roam/v1";
import type { ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import { ModelPicker, useSessionModels } from "@earendil-works/pi-roam/v1/web/providers";
import { useState } from "react";
import { calledFor, folded } from "../board/names.ts";
import shared from "../kurowire.module.css";
import { type Dialog, useKurowire } from "../kurowire.ts";
import { isBuiltIn } from "../library.ts";
import { type Agent, BRIEF_MAX, type Cell, NAME_MAX, type Role } from "../shapes.ts";
import { newKey } from "../words.ts";
import styles from "./dialogs.module.css";
import { Actions, Form, Frame, Submit, sendOnEnter, Toggle, useCalls } from "./frame.tsx";

type Asked = Extract<Dialog, { kind: "agent" }>;
type SaveRole = ((role: Role) => Promise<unknown>) | undefined;
interface Given {
	readonly onClose: () => void;
	readonly roles: readonly Role[];
	readonly saveRole: SaveRole;
}

export function AgentDialog({
	dialog,
	write,
	...given
}: Given & {
	readonly dialog: Asked;
	readonly write: (ids: readonly SessionId[], text: string) => Promise<void>;
}) {
	const { data } = useKurowire();
	const agent = data.agents.find((each) => each.id === dialog.id);
	return agent === undefined ? <Spawn dialog={dialog} write={write} {...given} /> : <Edit agent={agent} {...given} />;
}

/** What one says of an agent. */
type Draft = Pick<Agent, "name" | "role" | "brief" | "operator">;

/** What is written so far; `typed`: whether its name is one the person gave. Another role brings another name otherwise. */
function useDraft(start: Draft, typed: boolean, taken: readonly string[]) {
	const [draft, setDraft] = useState(start);
	const [named, setNamed] = useState(typed);
	const change = (some: Partial<Draft>) => {
		setDraft({ ...draft, ...some });
		setNamed(named || some.name !== undefined);
	};
	const pick = ({ name: role, brief, operator }: Role) =>
		setDraft({ name: named ? draft.name : calledFor(taken, role), role, brief, operator });
	const said = { ...draft, name: draft.name.trim(), role: draft.role.trim() };
	return { draft, said, change, pick };
}

function Edit({ agent, onClose, roles, saveRole }: Given & { readonly agent: Agent }) {
	const { data } = useKurowire();
	const { pending, error, run } = useCalls(onClose);
	const { name, role, brief, operator } = agent;
	const { draft, said, change, pick } = useDraft({ name, role, brief, operator }, true, []);
	const cell = data.cells.find(({ id }) => id === agent.cell);
	const save = () => run((edit, ctx) => edit.updateAgent({ id: agent.id, ...said }, ctx));
	return (
		<Frame name="agent" onClose={onClose} title={`Edit ${name}`}>
			<Form onSend={() => void save()} ready={said.name !== ""}>
				<Fields cell={cell} draft={draft} onChange={change} onPick={pick} roles={roles} />
				<SaveAsRole draft={said} roles={roles} save={saveRole} />
				<Actions error={error} onClose={onClose}>
					<Submit disabled={said.name === ""} pending={pending}>
						Save
					</Submit>
				</Actions>
			</Form>
		</Frame>
	);
}

/** The role a new agent starts with: the one asked for, an operator on an empty grid, else a builder. */
const firstRole = ({ role, cell }: Asked, roles: readonly Role[], isFirst: boolean): Role | undefined => {
	const wanted = role ?? (isFirst && cell === undefined ? "Operator" : "Builder");
	return roles.find(({ name }) => name === wanted);
};

function Spawn({
	dialog,
	onClose,
	roles,
	saveRole,
	write,
}: Given & { readonly dialog: Asked; readonly write: (ids: readonly SessionId[], text: string) => Promise<void> }) {
	const { acts, data, sector: shown, workspace } = useKurowire();
	const { pending, error, run } = useCalls(onClose);
	const cell = data.cells.find(({ id }) => id === dialog.cell);
	const sector = cell?.sector ?? shown;
	const taken = data.agents.map(({ name }) => name);
	const start = firstRole(dialog, offeredIn(cell, roles), data.agents.length === 0);
	const { draft, said, change, pick } = useDraft(
		{
			name: calledFor(taken, start?.name ?? "Agent"),
			role: start?.name ?? "",
			brief: start?.brief ?? "",
			operator: start?.operator ?? false,
		},
		false,
		taken,
	);
	const [first, setFirst] = useState("");
	const [model, setModel] = useState<ModelChoice | null>(null);
	const models = useSessionModels(workspace, "new");
	const spawn = async () => {
		let made: SessionId | undefined;
		const done = await run(async (edit, ctx) => {
			({ id: made } = await edit.addAgent(
				{
					...said,
					sector,
					...(cell === undefined ? {} : { cell: cell.id }),
					...(model === null ? {} : { model }),
					...dialog.at,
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
		<Frame name="agent" onClose={onClose} title={`Spawn an agent${cell === undefined ? "" : ` in ${cell.name}`}`}>
			<Form onSend={() => void spawn()} ready={said.name !== ""}>
				<Fields cell={cell} draft={draft} onChange={change} onPick={pick} roles={roles} />
				<Field.Root>
					<Field.Label>First message (optional)</Field.Label>
					<TextArea
						data-kurowire-field="first"
						onKeyDown={sendOnEnter}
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
					<span className={shared.muted}>{model === null ? "The project's own" : ""}</span>
				</div>
				<SaveAsRole draft={said} roles={roles} save={saveRole} />
				<Actions error={error} onClose={onClose}>
					<Submit disabled={said.name === ""} pending={pending}>
						Spawn agent
					</Submit>
				</Actions>
			</Form>
		</Frame>
	);
}

/** The role `role` is written as, however it is written. */
const roleOf = (role: string, roles: readonly Role[]) => roles.find(({ name }) => folded(name) === folded(role));
/** Nobody in a cell spawns, so nobody in one is an operator. */
const offeredIn = (cell: Cell | undefined, roles: readonly Role[]) =>
	cell === undefined ? roles : roles.filter(({ operator }) => !operator);

/** Who an agent is: a role to pick or to write, its name, its brief, and whether it is an operator. */
function Fields({
	draft: { name, role, brief, operator },
	cell,
	roles,
	onChange,
	onPick,
}: {
	readonly draft: Draft;
	readonly cell: Cell | undefined;
	readonly roles: readonly Role[];
	readonly onChange: (some: Partial<Draft>) => void;
	readonly onPick: (role: Role) => void;
}) {
	const known = roleOf(role, roles);
	return (
		<>
			<fieldset aria-label="Role" className={styles.chips}>
				{offeredIn(cell, roles).map((each) => (
					<button
						aria-pressed={known?.id === each.id}
						className={styles.chip}
						data-kurowire-role={each.name}
						key={each.id}
						onClick={() => onPick(each)}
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
						maxLength={NAME_MAX}
						onFocus={(event) => event.target.select()}
						onValueChange={(next) => onChange({ name: next })}
						value={name}
					/>
				</Field.Root>
				<Field.Root>
					<Field.Label>Role</Field.Label>
					<Input
						data-kurowire-field="role"
						maxLength={NAME_MAX}
						onValueChange={(next) => onChange({ role: next })}
						value={role}
					/>
				</Field.Root>
			</div>
			<Field.Root>
				<Field.Label>Brief</Field.Label>
				<TextArea
					data-kurowire-field="brief"
					maxLength={BRIEF_MAX}
					onValueChange={(next) => onChange({ brief: next })}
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
					onChange={(next) => onChange({ operator: next })}
				/>
			) : (
				<p className={shared.muted}>
					It and the others in {cell.name} all reach each other. Nobody in a cell spawns agents.
				</p>
			)}
		</>
	);
}

/** Offers to keep a role that isn't in the library as it is written here. */
function SaveAsRole({
	draft: { role, brief, operator },
	roles,
	save,
}: {
	readonly draft: Draft;
	readonly roles: readonly Role[];
	readonly save: SaveRole;
}) {
	const { acts } = useKurowire();
	const known = roleOf(role, roles);
	if (save === undefined || role === "" || known?.brief === brief) {
		return null;
	}
	const keep = async () => {
		// One that comes with Kurowire stays as it is: this is another one of its name.
		const isOwn = known !== undefined && !isBuiltIn(known.id);
		await save({ id: isOwn ? known.id : `role-${newKey()}`, name: role, brief, operator });
		acts.say(`${role} saved for every grid`);
	};
	return (
		<button className={shared.textButton} onClick={() => void keep()} type="button">
			Save “{role}” with this brief for every grid
		</button>
	);
}
