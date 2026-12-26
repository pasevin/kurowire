// Something to pick from a list one searches.

import type { ReactNode } from "react";
import styles from "./dialogs.module.css";

/** One of the list: its icon, its name and what is said of it at the end. */
export const PickRow = ({
	current = false,
	children,
	onPick,
}: {
	readonly current?: boolean;
	readonly children: ReactNode;
	readonly onPick: () => void;
}) => (
	<button aria-current={current ? "true" : undefined} className={styles.pickRow} onClick={onPick} type="button">
		{children}
	</button>
);
