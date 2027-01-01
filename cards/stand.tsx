// Where a card stands on the stage: an element of its own, which moves and does nothing else. A card has colours and edges by the
// dozen, and each time its own style changes Chrome works all of them out anew. With hundreds on their way no picture came in time.

import { type ReactNode, useRef } from "react";
import { useStill } from "../kurowire.ts";
import { useStands } from "../stores/boxes.ts";
import styles from "./cards.module.css";

/** How far above the others one stands: selected, read in, or held by a finger (`grid/pointer.ts`). */
export type Above = "none" | "selected" | "read";

export function Stand({
	id,
	above = "none",
	children,
}: {
	readonly id: string;
	readonly above?: Above;
	readonly children: ReactNode;
}) {
	const { boxes } = useStill();
	const stand = useRef<HTMLDivElement>(null);
	useStands(boxes, id, stand);
	return (
		<div
			className={styles.stand}
			data-above={above === "none" ? undefined : above}
			data-kurowire-stand=""
			ref={stand}
		>
			{children}
		</div>
	);
}
