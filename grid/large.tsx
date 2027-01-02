// One card in the middle of the page, as large as there is room: an agent's whole session, or a note.

import { SessionFrame } from "@earendil-works/pi-roam/v1/web/coding";
import { useRef, useState } from "react";
import { useKurowire } from "../kurowire.ts";
import { isOfWord } from "../parts/composing.ts";
import { Hosted } from "../parts/hosted.tsx";
import type { Pin } from "../shapes.ts";
import { hasDraft } from "../writing.ts";
import { useCaretIn } from "./caret.ts";
import styles from "./grid.module.css";
import { WithLines } from "./with-lines.tsx";

export function LargeCard({
	id,
	off,
	onClose,
}: {
	readonly id: string | undefined;
	/** A note somebody took off the grid while one writes in it: it stays until one is through. */
	readonly off: Pin | undefined;
	readonly onClose: () => void;
}) {
	const { data } = useKurowire();
	const agent = data.agents.find((each) => each.id === id);
	const card = useRef<HTMLDivElement>(null);
	useCaretIn(card, agent?.id);
	const pin = data.pins.find((each) => each.id === id) ?? (off?.id === id ? off : undefined);
	if (agent === undefined && pin === undefined) {
		return null;
	}
	return (
		// biome-ignore lint/a11y/noStaticElementInteractions: what takes the keys is the message box in it.
		// biome-ignore lint/a11y/noNoninteractiveElementInteractions: the same.
		<div
			className={styles.large}
			data-kurowire-large=""
			onKeyDown={(event) => {
				// In its message box too, once nothing is written there. Pi's own comes first: that stops its run.
				const isInBox = event.target instanceof Element && event.target.closest("[data-composer-field]") !== null;
				if (event.key === "Escape" && isInBox && !(event.defaultPrevented || isOfWord(event) || hasDraft())) {
					onClose();
				}
			}}
			onPointerDown={(event) => {
				if (event.target === event.currentTarget) {
					onClose();
				}
			}}
		>
			<div className={styles.largeCard} data-kurowire-note={pin?.id} ref={card}>
				{agent === undefined ? null : (
					<WithLines id={agent.id}>
						<SessionFrame session={agent.id} />
					</WithLines>
				)}
				{pin === undefined ? null : <LargePin pin={pin} />}
			</div>
		</div>
	);
}

/** What is pinned, enlarged: it opens at its first part again. */
function LargePin({ pin: { thing } }: { readonly pin: Pin }) {
	const { workspace } = useKurowire();
	const [piece, setPiece] = useState<readonly string[]>([]);
	return <Hosted onPiece={setPiece} piece={piece} thing={thing} workspace={workspace} />;
}
