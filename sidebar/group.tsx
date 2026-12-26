// A line in a folder with more below it, one step further in.

import { SideNavigation } from "@earendil-works/elanor-react";
import { AddIcon, usePageSlot } from "@earendil-works/pi-roam/v1/web";
import type { ComponentType, CSSProperties, ReactNode } from "react";
import { FoldButton, Folded } from "./fold.tsx";
import styles from "./sidebar.module.css";

/** How much further in what is inside a line stands, in the sidebar's steps: a grid goes deeper than a project does. */
export const IN = 0.62;

/** Rows one level in: `--rail-depth` is what Pi's rows indent themselves by. */
export function Below({ depth, children }: { readonly depth: number; readonly children: ReactNode }) {
	return (
		<SideNavigation.Root className={styles.level} style={{ "--rail-depth": depth } as CSSProperties}>
			<SideNavigation.List className={styles.level}>{children}</SideNavigation.List>
		</SideNavigation.Root>
	);
}

/** A sector, a cell or the notes: a line that opens it on the grid, its icon folding what is in it. */
export function Group({
	of,
	name,
	Icon,
	hue,
	count,
	empty,
	depth,
	onOpen,
	add,
	adds = "agent",
	children,
}: {
	/** What its fold is kept by. */
	readonly of: string;
	readonly name: string;
	readonly Icon: ComponentType;
	readonly hue?: string;
	readonly count: number;
	/** Whether there is nothing to fold. */
	readonly empty: boolean;
	readonly depth: number;
	/** Left out: a press folds it. */
	readonly onOpen?: () => void;
	readonly add: (() => void) | undefined;
	readonly adds?: "agent" | "note";
	readonly children: ReactNode;
}) {
	const [folded, setFolded] = usePageSlot(Folded, of);
	return (
		<SideNavigation.Item data-kurowire-folder-group={name}>
			<div className={styles.group} data-hue={hue}>
				<span className={styles.lead}>
					{empty ? (
						<Icon />
					) : (
						<FoldButton Icon={Icon} name={name} onFold={(open) => setFolded(!open)} open={!folded} />
					)}
				</span>
				<button className={styles.name} onClick={onOpen ?? (() => setFolded(!folded))} title={name} type="button">
					{name}
				</button>
				<span className={styles.groupEnd}>
					<span className={styles.count}>{count}</span>
					{add === undefined ? null : (
						<button
							aria-label={`New ${adds} in ${name}`}
							className={styles.add}
							data-kurowire-add-in={name}
							onClick={add}
							title={`New ${adds} in ${name}`}
							type="button"
						>
							<AddIcon />
						</button>
					)}
				</span>
			</div>
			{folded || empty ? null : <Below depth={depth + IN}>{children}</Below>}
		</SideNavigation.Item>
	);
}
