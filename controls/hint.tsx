// What a control is called, and its keys, where it is pointed at.

import { Tooltip } from "@earendil-works/elanor-react";
import { useCommandKeys } from "@earendil-works/pi-roam/v1/web";
import type { ReactElement } from "react";
import { COMMANDS } from "../commands.ts";
import styles from "../kurowire.module.css";

/** A control with its name and keys on hover. */
export function Hint({
	of,
	label,
	children,
}: {
	readonly of?: keyof typeof COMMANDS;
	readonly label: string;
	readonly children: ReactElement<Record<string, unknown>>;
}) {
	const keys = useCommandKeys(COMMANDS[of ?? "clear"]);
	return (
		<Tooltip.Root>
			<Tooltip.Trigger render={children} />
			<Tooltip.Portal>
				<Tooltip.Positioner>
					<Tooltip.Popup data-kurowire-look="">
						{label}
						{of === undefined || keys === null ? null : <kbd className={styles.keys}>{keys}</kbd>}
					</Tooltip.Popup>
				</Tooltip.Positioner>
			</Tooltip.Portal>
		</Tooltip.Root>
	);
}
