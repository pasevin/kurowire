// Where an uplink is drawn from: a card's sides.

import type { Side } from "../geometry.ts";
import { useStill } from "../kurowire.ts";
import styles from "./cards.module.css";

const SIDES: readonly Side[] = ["left", "right", "top", "bottom"];

export function Ports({ id, name }: { readonly id: string; readonly name: string }) {
	const { acts } = useStill();
	return SIDES.map((side) => (
		<button
			aria-label={`Uplink ${name} from its ${side} side`}
			className={styles.port}
			data-kurowire-port={side}
			key={side}
			onPointerDown={(event) => acts.grab({ kind: "link", id, side }, event)}
			tabIndex={-1}
			title="Drag to add an uplink"
			type="button"
		/>
	));
}
