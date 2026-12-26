// The sectors, down the grid's side: each with where its work stands, who is on it and how its branch does. A press
// shows one; a card dropped on one moves there, and a link held over one goes on there.

import { Button, IconButton } from "@earendil-works/elanor-react";
import { AddIcon, DockToRightIcon } from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import { keyOf } from "./kept.ts";
import { useKurowire } from "./kurowire.ts";
import { Keys } from "./menus.tsx";
import styles from "./rail/rail.module.css";
import { SectorRow } from "./rail/sector-row.tsx";

/** From this width of the page on the sectors are open until somebody folds them: on a narrower one the grid needs the room. */
const WIDE = 700;
/** Whether the sectors are folded: as the person left them. */
function wasFolded(): boolean {
	const kept = localStorage.getItem(keyOf("rail"));
	return kept === null ? innerWidth < WIDE : kept === "folded";
}

/** `over`: the sector a drag is over. */
export function Rail({ over }: { readonly over: string | undefined }) {
	const { data, mayEdit } = useKurowire();
	const [folded, setFolded] = useState(wasFolded);
	const onFold = () => {
		localStorage.setItem(keyOf("rail"), folded ? "" : "folded");
		setFolded(!folded);
	};
	return (
		<nav aria-label="Sectors" className={styles.rail} data-folded={folded ? "" : undefined} data-kurowire-rail="">
			<header className={styles.railHead}>
				{folded ? null : (
					<h2 title="Each is a grid of its own in this project. It can have a git worktree, a branch in a folder of its own: what agents change there touches nothing of yours until you merge">
						Sectors<small>git worktrees</small>
					</h2>
				)}
				<IconButton
					aria-expanded={!folded}
					aria-label={folded ? "Show the sectors" : "Fold the sectors"}
					onClick={onFold}
				>
					<DockToRightIcon />
				</IconButton>
			</header>
			<ul className={styles.sectors}>
				{data.sectors.map((sector) => (
					<SectorRow folded={folded} key={sector.id} over={over === sector.id} sector={sector} />
				))}
			</ul>
			{mayEdit ? <NewSector folded={folded} /> : null}
		</nav>
	);
}

function NewSector({ folded }: { readonly folded: boolean }) {
	const { acts } = useKurowire();
	const onClick = () => acts.open({ kind: "sector" });
	return folded ? (
		<IconButton aria-label="New sector" className={styles.newSector} onClick={onClick}>
			<AddIcon />
		</IconButton>
	) : (
		<Button
			className={styles.newSector}
			data-kurowire-new-sector=""
			hierarchy="tertiary"
			iconStart={<AddIcon />}
			onClick={onClick}
		>
			New sector <Keys of="openSector" />
		</Button>
	);
}
