// One card in the middle of the page, as large as there is room: an agent's whole session, or a note.

import { SessionFrame } from "@earendil-works/pi-roam/v1/web/coding";
import { useState } from "react";
import { useKurowire } from "../kurowire.ts";
import { Hosted } from "../parts/hosted.tsx";
import type { Pin } from "../shapes.ts";
import styles from "./grid.module.css";
export function LargeCard({ id, onClose }: { readonly id: string | undefined; readonly onClose: () => void }) {
	const { data } = useKurowire();
	const agent = data.agents.find((each) => each.id === id);
	const pin = data.pins.find((each) => each.id === id);
	if (agent === undefined && pin === undefined) {
		return null;
	}
	return (
		<div
			className={styles.large}
			data-kurowire-large=""
			onPointerDown={(event) => {
				if (event.target === event.currentTarget) {
					onClose();
				}
			}}
		>
			<div className={styles.largeCard}>
				{agent === undefined ? null : <SessionFrame session={agent.id} />}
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
