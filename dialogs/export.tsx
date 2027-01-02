// Notes out of Pi, as Markdown files in a folder one chooses with Pi's own picker. They are read and written as the person
// by Pi's documents and Pi's files; what is there already is named before it is replaced.

import { BACKGROUND_CONTEXT, type Ctx, type WorkspaceId, withTicks } from "@earendil-works/pi-roam/v1";
import { Files } from "@earendil-works/pi-roam/v1/files";
import type { Location } from "@earendil-works/pi-roam/v1/harness";
import { DocumentKind } from "@earendil-works/pi-roam/v1/markdown-documents";
import { useHost } from "@earendil-works/pi-roam/v1/web";
import { LocationPicker, useNearestDefaults } from "@earendil-works/pi-roam/v1/web/sessions";
import { useEffect, useState } from "react";
import { Does } from "../action-icons.tsx";
import { filesOf, inFolder, type NoteFile } from "../exporting.ts";
import shared from "../kurowire.module.css";
import { useKurowire } from "../kurowire.ts";
import { inTurn } from "../lists.ts";
import { sure } from "../sure.ts";
import { counted, firstOf, problemOf, worded } from "../words.ts";
import { Over } from "./ask.tsx";
import styles from "./dialogs.module.css";
import { Actions, Form, Frame, Submit } from "./frame.tsx";

/** Which files go where. */
interface Target {
	readonly files: readonly NoteFile[];
	readonly at: Location;
	readonly workspace: WorkspaceId;
}
const pathOf = ({ folder, name }: NoteFile): string => (folder === "" ? name : `${folder}/${name}`);

/** Which of the files are there already. */
async function thereIn({ files, at, workspace }: Target, ctx: Ctx): Promise<readonly NoteFile[]> {
	const pi = await ctx.get(Files, { workspace, machine: at.machine });
	const there: NoteFile[] = [];
	await inTurn(new Set(files.map(({ folder }) => folder)), async (folder) => {
		const path = inFolder(at.folder, folder);
		const { missing } = await pi.nearestFolder({ path }, ctx);
		const here = missing.length > 0 ? [] : files.filter((file) => file.folder === folder);
		await inTurn(here, async (file) => {
			if ((await pi.entry({ folder: path, name: file.name }, ctx)).kind === "present") {
				there.push(file);
			}
		});
	});
	return there;
}

/** Writes note `file` there, with its words now. */
async function put({ thing, folder, name }: NoteFile, { at, workspace }: Target, ctx: Ctx): Promise<void> {
	const pi = await ctx.get(Files, { workspace, machine: at.machine });
	const document = withTicks(await ctx.get(DocumentKind.contract, { workspace, thing: thing as never }), "read");
	const { markdown } = await sure(document).readText({}, ctx);
	const into = await pi.makeFolder({ path: inFolder(at.folder, folder) }, ctx);
	const { url } = await pi.upload({ folder: into, name }, ctx);
	const { ok, status } = await fetch(url, { method: "PUT", body: new Blob([markdown], { type: "text/markdown" }) });
	if (!ok) {
		throw new Error(`${name} couldn't be written there (${status})`);
	}
}

interface Looked {
	readonly of: string;
	readonly there: readonly NoteFile[];
	/** Why it couldn't be looked, or written. */
	readonly error?: string;
}

/** What it takes to write `files` into `at`: which are there already, and doing it, as the person and through Pi. */
function useExport(files: readonly NoteFile[], at: Location | null, onDone: (folder: string) => void) {
	const { workspace } = useKurowire();
	const host = useHost();
	const [looked, setLooked] = useState<Looked>();
	const [pending, setPending] = useState(false);
	const { machine, folder } = at ?? {};
	const of = `${machine} ${folder}`;
	useEffect(() => {
		if (machine === undefined || folder === undefined) {
			return;
		}
		let isOver = false;
		const look = async (): Promise<Looked> => {
			const target = { files, at: { machine, folder }, workspace };
			try {
				return { of, there: await host.root((ctx) => thereIn(target, ctx), BACKGROUND_CONTEXT) };
			} catch (problem) {
				return { of, there: [], error: worded(problemOf(problem)) };
			}
		};
		void look().then((found) => (isOver ? undefined : setLooked(found)));
		return () => {
			isOver = true;
		};
	}, [host, workspace, files, machine, folder, of]);
	const now = looked?.of === of ? looked : undefined;
	const save = async (): Promise<void> => {
		if (at === null || now === undefined || pending) {
			return;
		}
		setPending(true);
		const target = { files, at, workspace };
		let error: string | undefined;
		try {
			await host.root(async (ctx) => {
				// Somebody may have put one there since it was looked: about that one nobody was asked.
				const there = await thereIn(target, ctx);
				setLooked({ of, there });
				if (there.every((file) => now.there.includes(file))) {
					await inTurn(files, (file) => put(file, target, ctx));
					onDone(at.folder);
				}
			}, BACKGROUND_CONTEXT);
		} catch (problem) {
			error = worded(problemOf(problem));
		}
		setPending(false);
		if (error !== undefined) {
			setLooked({ ...now, error });
		}
	};
	return { there: now?.there, error: now?.error, pending, save };
}

export function ExportDialog({ ids, onClose }: { readonly ids: readonly string[]; readonly onClose: () => void }) {
	const { acts, data, workspace } = useKurowire();
	const nearest = useNearestDefaults(workspace);
	const usual = nearest.kind === "ready" ? nearest.defaults?.location : undefined;
	const [picked, setPicked] = useState<Location | null>();
	const at = picked ?? (usual?.kind === "folder" ? usual.location : null);
	// As they were when it was asked for: what is put into a group meanwhile isn't meant.
	const [{ files, left }] = useState(() => filesOf(data, ids));
	const { there, error, pending, save } = useExport(files, at, (folder) => {
		onClose();
		acts.say(`${counted(files.length, "note")} exported to ${folder}`);
	});
	if (files.length === 0) {
		return <Over name="export" onClose={onClose} title="Export" words={leftWords(left)} />;
	}
	const replaces = there?.length ?? 0;
	return (
		<Frame low={true} name="export" onClose={onClose} title={`Export ${counted(files.length, "note")}`}>
			<Form onSend={() => void save()} ready={there !== undefined && !pending}>
				<p className={shared.muted}>As Markdown files. The notes stay where they are.</p>
				<section className={styles.pick}>
					<b>Into the folder</b>
					<div className={styles.place}>
						<LocationPicker look="row" onChange={setPicked} value={at} workspace={workspace} />
					</div>
				</section>
				<div className={styles.explained}>
					<ul data-kurowire-files="">
						<li>{firstOf(files.map(pathOf))}</li>
						{left.length === 0 ? null : <li>{leftWords(left)}</li>}
						{there === undefined || replaces === 0 ? null : (
							<li data-kurowire-replaces="">
								There already: {firstOf(there.map(pathOf))}. Exporting replaces{" "}
								{replaces === 1 ? "that" : "those"}.
							</li>
						)}
					</ul>
				</div>
				<Actions error={error} onClose={onClose}>
					<Submit
						disabled={there === undefined}
						icon={<Does.Export />}
						pending={pending}
						{...(replaces === 0 ? {} : { semantic: "negative" as const })}
					>
						{replaces === 0 ? "Export" : `Replace ${counted(replaces, "file")}`}
					</Submit>
				</Actions>
			</Form>
		</Frame>
	);
}

const leftWords = (left: readonly { readonly name: string }[]): string =>
	`Left out: ${firstOf(left.map(({ name }) => name))}. Only documents can be exported: Pi gives out no file of a board or a widget.`;
