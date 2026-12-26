// What is folded in the sidebar, as the person left it, and the icon that folds it.

import { bool, nullable, type ThingId } from "@earendil-works/pi-roam/v1";
import { KeyboardArrowDownIcon, plugin, usePageSlot } from "@earendil-works/pi-roam/v1/web";
import { type ComponentType, useSyncExternalStore } from "react";
import { type Facts, folders } from "../folders.ts";
import styles from "./sidebar.module.css";

const web = plugin("pasevin.kurowire");

/** How the person left each grid's folder; `null`: they never touched it. */
const Chosen = web.pageSlot<boolean | null>("sidebar-folder", {
	initial: null,
	stored: { version: 1, schema: nullable(bool()) },
});

/** The folders something in them was opened of, in this page: open unless the person folded them. */
const Reached = web.pageSlot<boolean>("sidebar-reached", { initial: false });

/** The cells and sectors the person folded in a folder. */
export const Folded = web.pageSlot<boolean>("sidebar-group", {
	initial: false,
	stored: { version: 1, schema: bool() },
});

export function useFolder(grid: ThingId): readonly [open: boolean, set: (open: boolean) => void, reach: () => void] {
	const [chosen, choose] = usePageSlot(Chosen, grid);
	const [reached, setReached] = usePageSlot(Reached, grid);
	return [chosen ?? reached, choose, () => setReached(true)];
}

export const useFacts = (grid: ThingId): Facts | undefined =>
	useSyncExternalStore(folders.subscribe, () => folders.factsOf(grid));

/** A line's icon as its fold: a chevron while the line is pointed at or this has the keys. */
export function FoldButton({
	Icon,
	name,
	open,
	onFold,
	...data
}: {
	readonly Icon: ComponentType;
	readonly name: string;
	readonly open: boolean;
	readonly onFold: (open: boolean) => void;
	readonly "data-kurowire-folder"?: string;
}) {
	return (
		<button
			aria-expanded={open}
			aria-label={open ? `Hide what is in ${name}` : `Show what is in ${name}`}
			className={styles.fold}
			onClick={() => onFold(!open)}
			type="button"
			{...data}
		>
			<span className={styles.rest}>
				<Icon />
			</span>
			<span aria-hidden="true" className={styles.chevron}>
				<KeyboardArrowDownIcon />
			</span>
		</button>
	);
}
