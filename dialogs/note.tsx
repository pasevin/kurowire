// A note: a new one, or a global one shown here; and one that stops being global.

import { Field, Input } from "@earendil-works/elanor-react";
import { useThing } from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import { freeName } from "../board/names.ts";
import { NOTE } from "../board/spots.ts";
import { GridKind } from "../contract.ts";
import shared from "../kurowire.module.css";
import { type Dialog, type Edit, useKurowire } from "../kurowire.ts";
import { SCOPE_ORDER, SCOPES, writersOf } from "../scope.tsx";
import { type GlobalNote, NAME_MAX, type NoteScope } from "../shapes.ts";
import styles from "./dialogs.module.css";
import { Actions, Choice, type Context, Form, Frame, Submit, useCalls } from "./frame.tsx";

const GLOBALS = ["globals"] as const;
/** The most letters of a note's title. */
const TITLE = 200;

type Asked = Extract<Dialog, { kind: "note" }>;

export function NoteDialog({ dialog, onClose }: { readonly dialog: Asked; readonly onClose: () => void }) {
	const { acts, data, sector } = useKurowire();
	const { pending, error, run } = useCalls(onClose);
	const [written, setName] = useState(() =>
		freeName(
			data.pins.map((pin) => pin.name),
			"Note",
		),
	);
	const name = written.trim();
	// One made for somebody is theirs.
	const [scope, setScope] = useState<NoteScope>(dialog.linkTo === undefined ? "grid" : "linked");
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
		put((edit, ctx) => edit.addNote({ name, text: `# ${name}\n\n`, sector, scope, ...dialog.at }, ctx));
	const show = ({ thing, kind, name: called }: GlobalNote) =>
		put((edit, ctx) => edit.pin({ thing, kind, name: called.slice(0, TITLE), sector, ...NOTE, ...dialog.at }, ctx));
	return (
		<Frame name="note" onClose={onClose} title="Add a note">
			<Form onSend={() => void save()} ready={name !== ""}>
				<p className={shared.muted}>
					Something the project should remember: context, a roadmap, tasks, ideas. You and the agents write in it
					together, live.
				</p>
				<Field.Root>
					<Field.Label>Name</Field.Label>
					<Input
						autoFocus={true}
						maxLength={NAME_MAX}
						onFocus={(event) => event.target.select()}
						onValueChange={setName}
						value={written}
					/>
				</Field.Root>
				<ScopePick onPick={setScope} scope={scope} />
				<GlobalPicks disabled={pending} onPick={(note) => void show(note)} />
				<Actions error={error} onClose={onClose}>
					<Submit disabled={name === ""} pending={pending}>
						Add note
					</Submit>
				</Actions>
			</Form>
		</Frame>
	);
}

/** Who is to see it. */
function ScopePick({ scope, onPick }: { readonly scope: NoteScope; readonly onPick: (scope: NoteScope) => void }) {
	const { data } = useKurowire();
	const where = ` It lives in Pi's Global place, not in this project. ${writersOf(scope, data.settings)}`;
	return (
		<section className={styles.pick}>
			<b>Visible to</b>
			<Choice
				handle="scope-pick"
				label="Visible to"
				of={SCOPE_ORDER.map((each) => [each, SCOPES[each].label])}
				onPick={onPick}
				value={scope}
			/>
			<p className={shared.muted}>
				{SCOPES[scope].hint}.{scope === "global" ? where : ""}
			</p>
		</section>
	);
}

/** The global notes that aren't shown in this sector: a press shows one. */
function GlobalPicks({
	disabled,
	onPick,
}: {
	readonly disabled: boolean;
	readonly onPick: (note: GlobalNote) => void;
}) {
	const { data, grid, sector, workspace } = useKurowire();
	// Read here alone: the grid itself has no use for those it doesn't show.
	const hold = useThing(GridKind, workspace, grid as never, GLOBALS);
	const all: readonly GlobalNote[] = hold.kind === "ready" ? hold.held.data.globals : [];
	const globals = all.filter(({ thing }) => !data.pins.some((pin) => pin.sector === sector && pin.thing === thing));
	if (globals.length === 0) {
		return null;
	}
	return (
		<section className={styles.pick}>
			<b>Or show a global note here</b>
			<div className={styles.chips}>
				{globals.map((note) => (
					<button
						className={styles.chip}
						data-kurowire-global={note.name}
						disabled={disabled}
						key={note.thing}
						onClick={() => onPick(note)}
						type="button"
					>
						{note.name}
					</button>
				))}
			</div>
			<p className={shared.muted}>Every agent on this grid sees them, shown or not.</p>
		</section>
	);
}

/** Before a global note is one grid's own again, and with that leaves the grids of other projects. */
export function ScopeDialog({
	dialog: { id, scope, others },
	onClose,
}: {
	readonly dialog: Extract<Dialog, { kind: "scope" }>;
	readonly onClose: () => void;
}) {
	const { acts, data } = useKurowire();
	const name = data.pins.find((pin) => pin.id === id)?.name ?? "This note";
	const [where, those] =
		others === 1 ? ["a grid in another project", "that grid"] : [`${others} grids in other projects`, "those"];
	return (
		<Frame name="scope" onClose={onClose} title={`Take ${name} back into this project?`}>
			<div className={styles.form}>
				<p className={shared.muted}>
					It is also on {where}. It leaves {those}, and agents there can't open it any more. Its text stays as it
					is.
				</p>
				<Actions onClose={onClose}>
					<Submit
						onClick={() => {
							onClose();
							acts.scope(id, scope, true);
						}}
					>
						Take it back
					</Submit>
				</Actions>
			</div>
		</Frame>
	);
}
