// Top left, in a sector with a branch of its own: how it stands, and its merging.

import { Button } from "@earendil-works/elanor-react";
import { PublishedWithChangesIcon } from "@earendil-works/pi-roam/v1/web";
import shared from "../kurowire.module.css";
import { useKurowire } from "../kurowire.ts";
import type { GitState } from "../shapes.ts";
import { counted } from "../words.ts";
import styles from "./controls.module.css";

/** What of a branch is worth saying, in a few words each. */
const factsOf = ({ ahead, base, behind, dirty }: GitState): readonly string[] => [
	ahead === 0 ? "nothing to merge yet" : `${counted(ahead, "commit")} to merge`,
	...(dirty === 0 ? [] : [`${dirty} uncommitted`]),
	...(behind === 0 ? [] : [`${behind} behind ${base}`]),
];

export function SectorBar() {
	const { data, sector: shown, git, acts, mayEdit } = useKurowire();
	const sector = data.sectors.find(({ id }) => id === shown);
	const state = git.get(shown);
	if (sector?.kind !== "worktree" || sector.state !== "ready") {
		return null;
	}
	const { branch, folder, problem } = sector;
	return (
		<div className={styles.sectorBar} data-kurowire-sector-bar="" data-kurowire-solid="">
			<code title={`This sector is a git worktree, on this branch, in ${folder}`}>{branch}</code>
			<span className={shared.muted}>git worktree</span>
			<span className={shared.muted}>{state === undefined ? null : factsOf(state).join(" · ")}</span>
			{state === undefined ? null : <Changes state={state} />}
			{mayEdit ? (
				<Button
					data-kurowire-merge=""
					density="compact"
					hierarchy={state !== undefined && state.ahead > 0 ? "primary" : "secondary"}
					iconStart={<PublishedWithChangesIcon />}
					onClick={() => acts.open({ kind: "merge", sector: sector.id })}
				>
					Merge…
				</Button>
			) : null}
			{problem === "" ? null : <span className={styles.conflict}>{problem}</span>}
		</div>
	);
}

/** How many lines changed, and whether they would conflict. */
function Changes({ state: { added, base, conflicts, removed } }: { readonly state: GitState }) {
	return (
		<>
			{added + removed === 0 ? null : (
				<span className={styles.lineCount}>
					<ins>+{added}</ins> <del>−{removed}</del>
				</span>
			)}
			{conflicts.length === 0 ? null : (
				<span className={styles.conflict} title={conflicts.join("\n")}>
					Conflicts with {base}
				</span>
			)}
		</>
	);
}
