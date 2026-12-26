// The menu behind three dots, on a card, a row or a sector.

import { IconButton, Menu } from "@earendil-works/elanor-react";
import { MoreHorizIcon } from "@earendil-works/pi-roam/v1/web";
import type { ReactNode } from "react";
import styles from "../kurowire.module.css";

export const DotsMenu = ({
	label,
	handle,
	value = "",
	align = "end",
	children,
}: {
	readonly label: string;
	/** What finds it, as `data-kurowire-…`, and what stands there. */
	readonly handle: string;
	readonly value?: string;
	readonly align?: "start" | "end";
	readonly children: ReactNode;
}) => (
	<Menu.Root>
		<Menu.Trigger
			render={
				<IconButton aria-label={label} {...{ [`data-kurowire-${handle}`]: value }}>
					<MoreHorizIcon />
				</IconButton>
			}
		/>
		<Menu.Portal>
			<Menu.Positioner align={align}>
				<Menu.Popup className={styles.menu} data-kurowire-look="">
					{children}
				</Menu.Popup>
			</Menu.Positioner>
		</Menu.Portal>
	</Menu.Root>
);
