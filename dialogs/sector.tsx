// A new sector: what it is for, where its agents work, and who starts there.

import { Field, Input } from "@earendil-works/elanor-react";
import { type ReactNode, useState } from "react";
import { branchName } from "../board/names.ts";
import shared from "../kurowire.module.css";
import { useKurowire } from "../kurowire.ts";
import { OPENS_SECTORS, ownFirst } from "../library.ts";
import { CORE, NAME_MAX, type Protocol } from "../shapes.ts";
import { Sketch } from "../sketch.tsx";
import { counted } from "../words.ts";
import styles from "./dialogs.module.css";
import { Actions, Choice, Form, Frame, Submit, Toggle, useCalls } from "./frame.tsx";

type Where = "worktree" | "shared";
/** What one says of the branch, where the sector has one of its own. */
interface Branch {
	readonly name: string;
	/** What it starts from; `""`: the project's commit now. */
	readonly base: string;
	/** Whether the project's uncommitted changes come along. */
	readonly carry: boolean;
	/** Whether a repository without a commit gets an empty first one. */
	readonly seed: boolean;
}

export function SectorDialog({
	protocols,
	onClose,
}: {
	readonly protocols: readonly Protocol[];
	readonly onClose: () => void;
}) {
	const { acts, data, git } = useKurowire();
	const { pending, error, run } = useCalls(onClose);
	const [written, setName] = useState("");
	const [kind, setKind] = useState<Where>(git.get(CORE)?.repo === false ? "shared" : "worktree");
	const [branch, setBranch] = useState<Branch>({ name: "", base: "", carry: false, seed: false });
	const [plan, setPlan] = useState("");
	const name = written.trim();
	const open = async () => {
		const [called, base] = [branch.name.trim(), branch.base.trim()];
		let made: string | undefined;
		const done = await run(async (edit, ctx) => {
			({ id: made } = await edit.openSector(
				{
					name,
					kind,
					...(called === "" ? {} : { branch: called }),
					...(base === "" ? {} : { base }),
					carry: branch.carry,
					seed: branch.seed,
				},
				ctx,
			));
			if (plan !== "") {
				await edit.applyProtocol({ protocol: plan, sector: made }, ctx);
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
			<Form onSend={() => void open()} ready={name !== ""}>
				<Field.Root>
					<Field.Label>What is it for?</Field.Label>
					<Input
						autoFocus={true}
						data-kurowire-field="sector"
						maxLength={NAME_MAX}
						onValueChange={setName}
						placeholder="Fix the login redirect"
						value={written}
					/>
				</Field.Root>
				<Choice
					label="Where its agents work"
					of={[
						["worktree", "Its own git worktree"],
						["shared", "The project's folder"],
					]}
					onPick={setKind}
					value={kind}
				/>
				{kind === "worktree" ? (
					<>
						<WorktreeWords />
						<BranchFields
							branch={branch}
							onChange={setBranch}
							sector={name}
							unborn={error?.includes("no commit yet") === true}
						/>
					</>
				) : (
					<p className={shared.muted}>
						No worktree: only the grid is its own, and agents here change the same files as Core's. For example
						for research, writing, planning, a second crew, or a project without git.
					</p>
				)}
				<StartWith onPick={setPlan} picked={plan} protocols={protocols} />
				<Actions error={error} onClose={onClose}>
					<Submit disabled={name === ""} pending={pending}>
						{data.sectors.length > 1 ? "Open sector" : "Open the first sector"}
					</Submit>
				</Actions>
			</Form>
		</Frame>
	);
}

/** The branch of sector `sector`, and what comes along; `unborn`: the repository has no commit to start from. */
function BranchFields({
	branch,
	sector,
	unborn,
	onChange,
}: {
	readonly branch: Branch;
	readonly sector: string;
	readonly unborn: boolean;
	readonly onChange: (branch: Branch) => void;
}) {
	const { git } = useKurowire();
	const core = git.get(CORE);
	const { name, base, carry, seed } = branch;
	const dirty = core?.dirty ?? 0;
	const from = core?.branch || undefined;
	const own = sector === "" ? undefined : branchName(sector);
	return (
		<>
			<details className={styles.details} data-kurowire-branch="">
				<summary>
					Branch <code>{name.trim() || (own ?? "named after it")}</code>, from{" "}
					<code>{base.trim() || (from ?? "the project's commit")}</code>
				</summary>
				<div className={styles.pair}>
					<Field.Root>
						<Field.Label>Branch</Field.Label>
						<Input
							onValueChange={(next) => onChange({ ...branch, name: next })}
							placeholder={own ?? "from the name"}
							value={name}
						/>
					</Field.Root>
					<Field.Root>
						<Field.Label>Starts from</Field.Label>
						<Input
							onValueChange={(next) => onChange({ ...branch, base: next })}
							placeholder={from === undefined ? "the project's commit" : `${from}, as it is`}
							value={base}
						/>
					</Field.Root>
				</div>
			</details>
			{dirty > 0 ? (
				<Toggle
					checked={carry}
					hint={`${counted(dirty, "file")} in the project ${dirty === 1 ? "is" : "are"} not committed`}
					label="Copy uncommitted changes too"
					onChange={(next) => onChange({ ...branch, carry: next })}
				/>
			) : null}
			{unborn || seed ? (
				<Toggle
					checked={seed}
					hint="A branch starts from a commit, and this repository has none"
					label="Make an empty first commit"
					name="seed"
					onChange={(next) => onChange({ ...branch, seed: next })}
				/>
			) : null}
		</>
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
			<p className={shared.muted}>
				For example for features built at the same time, a risky refactor, a fix while something else is under way,
				two attempts at one problem, or a look at a pull request.
			</p>
		</div>
	);
}

const NOBODY = "Open it empty, and add whom you like.";
const wordsOf = ({ agents, description }: Protocol) => description || `${agents.length} agents, saved by you.`;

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
	const crew = crews.find(({ id }) => id === picked);
	return (
		<fieldset className={styles.startWith}>
			<legend>Start with</legend>
			<div className={styles.crews}>
				<CrewChoice crew="" name="Nobody yet" onPick={onPick} picked={picked === ""} words={NOBODY}>
					<span className={styles.nobodyYet}>+</span>
				</CrewChoice>
				{crews.map((plan) => (
					<CrewChoice
						crew={plan.id}
						key={plan.id}
						name={plan.name}
						onPick={onPick}
						picked={picked === plan.id}
						words={wordsOf(plan)}
					>
						<Sketch plan={plan} />
					</CrewChoice>
				))}
			</div>
			<p className={shared.muted} data-kurowire-start-words="">
				{crew === undefined ? NOBODY : wordsOf(crew)}
			</p>
		</fieldset>
	);
}

function CrewChoice({
	crew,
	name,
	words,
	picked,
	onPick,
	children,
}: {
	/** Its protocol's id; `""`: nobody. */
	readonly crew: string;
	readonly name: string;
	readonly words: string;
	readonly picked: boolean;
	readonly onPick: (id: string) => void;
	readonly children: ReactNode;
}) {
	return (
		<label
			className={styles.crewChoice}
			data-kurowire-start-with={name}
			data-picked={picked ? "" : undefined}
			title={words}
		>
			<input checked={picked} name="start-with" onChange={() => onPick(crew)} type="radio" value={crew} />
			{children}
			<strong>{name}</strong>
		</label>
	);
}
