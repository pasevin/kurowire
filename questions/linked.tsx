// The words of a question, in which a path or a link leads where it says, as in an answer: a page opens in a tab of its own,
// and a file by Pi's own links.

import { BACKGROUND_CONTEXT, type SessionId, until, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { Files } from "@earendil-works/pi-roam/v1/files";
import { useHost } from "@earendil-works/pi-roam/v1/web";
import { useFileLink } from "@earendil-works/pi-roam/v1/web/files";
import { useConversationLocation } from "@earendil-works/pi-roam/v1/web/sessions";
import { useEffect, useMemo, useState } from "react";
import { linkedLines } from "../paths.ts";
import styles from "./questions.module.css";

/** Whether `words` name a file. */
export const namesFile = (words: string): boolean =>
	linkedLines(words).some((piece) => typeof piece !== "string" && "file" in piece.to);

export function Linked({ words, session }: { readonly words: string; readonly session: SessionId }) {
	const pieces = useMemo(() => linkedLines(words), [words]);
	return pieces.map((piece, at) => {
		if (typeof piece === "string") {
			return piece;
		}
		const { words: said, to } = piece;
		if ("web" in to) {
			return (
				// biome-ignore lint/suspicious/noArrayIndexKey: what is asked stays as it is.
				<a className={styles.link} href={to.web} key={at} rel="noreferrer" target="_blank" title={to.web}>
					{said}
				</a>
			);
		}
		const One = to.file.startsWith("~/") ? FromHome : File;
		// biome-ignore lint/suspicious/noArrayIndexKey: what is asked stays as it is.
		return <One file={to.file} key={at} line={to.line} session={session} words={said} />;
	});
}

interface Named {
	readonly words: string;
	readonly file: string;
	readonly line: number | undefined;
	readonly session: SessionId;
}

/** Pi's links know no `~`: the home folder of the machine the agent works on stands for it. */
function FromHome({ file, session, ...more }: Named) {
	const host = useHost();
	const where = useConversationLocation(session, undefined);
	const machine = where.kind === "ready" ? where.chosen?.machine : undefined;
	const [home, setHome] = useState<string>();
	useEffect(() => {
		if (machine === undefined) {
			return;
		}
		let isOver = false;
		host
			.root(async (ctx) => {
				const files = await ctx.get(Files, { workspace: session as string as WorkspaceId, machine });
				return until(files.home, () => true, ctx);
			}, BACKGROUND_CONTEXT)
			.then(
				(now) => (isOver || now?.kind !== "found" ? undefined : setHome(now.home)),
				// Who may not read the machine's files reads the words.
				() => undefined,
			);
		return () => {
			isOver = true;
		};
	}, [host, machine, session]);
	return <File {...more} file={home === undefined ? file : `${home}${file.slice(1)}`} session={session} />;
}

/** Plain words where the session has no room beside it to open it in. */
function File({ words, file, line }: Named) {
	const open = useFileLink(file);
	return open === undefined ? (
		words
	) : (
		// biome-ignore lint/a11y/useSemanticElements: a button breaks no line, and a long path has to.
		<span
			className={styles.link}
			data-kurowire-file={file}
			onClick={({ currentTarget }) => open(line, currentTarget)}
			onKeyDown={(event) => {
				if (event.key === "Enter") {
					event.stopPropagation();
					open(line, event.currentTarget);
				}
			}}
			role="link"
			tabIndex={0}
			title={`Open ${file}`}
		>
			{words}
		</span>
	);
}
