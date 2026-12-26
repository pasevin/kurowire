// A sector whose work goes into the project's branch.

import { Button, Field, Input } from "@earendil-works/elanor-react";
import { useEffect, useState } from "react";
import shared from "../kurowire.module.css";
import { useKurowire } from "../kurowire.ts";
import { CORE, type GitState, type Sector } from "../shapes.ts";
import { useStatuses } from "../stores/statuses.ts";
import { counted } from "../words.ts";
import styles from "./dialogs.module.css";
import { Actions, Frame, Submit, Toggle, useCalls } from "./frame.tsx";

/** How often the sectors' git state is read again while a dialog about it is open. */
const FRESH = 3000;
/** The most files that are listed by name. */
const LISTED = 8;

/** Reads the sectors' git state again as a dialog about it opens, and while it is: files change outside Pi too. */
export function useFreshGit(): void {
	const { acts } = useKurowire();
	useEffect(() => {
		acts.look();
		const timer = setInterval(acts.look, FRESH);
		return () => clearInterval(timer);
	}, [acts]);
}

/** What of a sector's git state is worth saying, in a few words each. */
function factsOf(state: GitState | undefined, into: string): string[] {
	if (state === undefined) {
		return ["no commits yet"];
	}
	const { added, ahead, behind, removed } = state;
	return [
		ahead > 0 ? counted(ahead, "commit") : "no commits yet",
		`+${added} −${removed} lines`,
		...(behind > 0 ? [`${behind} behind ${into}`] : []),
	];
}

const isReady = (state: GitState | undefined): boolean =>
	state !== undefined && state.ahead > 0 && state.dirty === 0 && state.conflicts.length === 0;

export function MergeDialog({ sector: id, onClose }: { readonly sector: string; readonly onClose: () => void }) {
	const { data } = useKurowire();
	useFreshGit();
	const sector = data.sectors.find((each) => each.id === id);
	return sector === undefined ? null : <Merge onClose={onClose} sector={sector} />;
}

function Merge({ sector, onClose }: { readonly sector: Sector; readonly onClose: () => void }) {
	const { acts, git } = useKurowire();
	const { pending, error, run } = useCalls(onClose);
	const { id, name, branch } = sector;
	const state = git.get(id);
	const into = state?.base ?? "the project's branch";
	const [written, setMessage] = useState("");
	const [squash, setSquash] = useState(false);
	const [close, setClose] = useState(true);
	const message = written.trim();
	const merge = () =>
		run(
			async (edit, ctx) => {
				const { closed } = await edit.mergeSector(
					{ id, squash, close, ...(message === "" ? {} : { message }) },
					ctx,
				);
				if (closed) {
					acts.show(CORE);
				}
			},
			{ say: `${name} merged into ${into}` },
		);
	const commit = async (words: string) => {
		await run((edit, ctx) => edit.commitSector({ id, message: words }, ctx), { stay: true, say: "Committed" });
		acts.look();
	};
	return (
		<Frame name="merge" onClose={onClose} title={`Merge ${name}`}>
			<div className={styles.form}>
				<p>
					Merges the branch <code>{branch}</code>, this sector's worktree, into <code>{into}</code> on this
					machine. Nothing is pushed.
				</p>
				<p className={shared.muted}>{factsOf(state, into).join(" · ")}</p>
				<Working sector={id} />
				{state === undefined ? null : (
					<Uncommitted
						onCommit={(words) => void commit(words)}
						pending={pending}
						proposed={sector.report?.text ?? name}
						state={state}
					/>
				)}
				{state === undefined ? null : <Conflicts paths={state.conflicts} into={into} />}
				<ProjectChanges />
				<Field.Root>
					<Field.Label>Message</Field.Label>
					<Input onValueChange={setMessage} placeholder={`Merge ${name}`} value={written} />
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
					<Submit disabled={!isReady(state)} onClick={() => void merge()} pending={pending}>
						Merge into {into}
					</Submit>
				</Actions>
			</div>
		</Frame>
	);
}

/** Who still works in the sector. */
function Working({ sector }: { readonly sector: string }) {
	const { data, statuses } = useKurowire();
	useStatuses(statuses);
	const busy = data.agents.filter((agent) => agent.sector === sector && statuses.of(agent.id).activity === "working");
	return busy.length === 0 ? null : (
		<p className={styles.warning}>
			{busy.map(({ name }) => name).join(", ")} {busy.length === 1 ? "is" : "are"} still working on it.
		</p>
	);
}

/** What isn't committed yet, and the way to commit it. */
function Uncommitted({
	state: { dirty, files },
	proposed,
	pending,
	onCommit,
}: {
	readonly state: GitState;
	/** What the commit may be called. */
	readonly proposed: string;
	readonly pending: boolean;
	readonly onCommit: (message: string) => void;
}) {
	const [message, setMessage] = useState(proposed);
	if (dirty === 0) {
		return null;
	}
	return (
		<section className={styles.block}>
			<b>{counted(dirty, "file")} not committed yet</b>
			<ul className={styles.files}>
				{files.slice(0, LISTED).map(({ path, status }) => (
					<li key={path}>
						<code>{status}</code> {path}
					</li>
				))}
				{files.length > LISTED ? <li>and {dirty - LISTED} more</li> : null}
			</ul>
			<Input aria-label="Commit message" onValueChange={setMessage} placeholder="What changed" value={message} />
			<Button
				data-kurowire-commit=""
				disabled={message.trim() === ""}
				hierarchy="secondary"
				onClick={() => onCommit(message.trim())}
				pending={pending}
			>
				Commit them
			</Button>
		</section>
	);
}

function Conflicts({ paths, into }: { readonly paths: readonly string[]; readonly into: string }) {
	return paths.length === 0 ? null : (
		<section className={styles.block}>
			<b>It would conflict with {into}</b>
			<ul className={styles.files}>
				{paths.slice(0, LISTED).map((path) => (
					<li key={path}>{path}</li>
				))}
			</ul>
			<p className={shared.muted}>
				Ask an agent in this sector to merge <code>{into}</code> into it and resolve them, then merge.
			</p>
		</section>
	);
}

/** That the project itself has changes of its own, which may be in the way. */
function ProjectChanges() {
	const { git } = useKurowire();
	const dirty = git.get(CORE)?.dirty ?? 0;
	return dirty === 0 ? null : (
		<p className={shared.muted}>
			The project itself has {counted(dirty, "uncommitted file")}. Merging is refused if they are changes to files
			git knows.
		</p>
	);
}
