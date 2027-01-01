// Those that were put into a group or a cell, on their way there: each a plain sheet by then, which gets small and is gone. So one sees
// where they went.

import { type CSSProperties, useRef, useSyncExternalStore } from "react";
import { useKurowire, useStill } from "../kurowire.ts";
import type { Tint } from "../shapes.ts";
import { useUnzoom } from "../stores/unzoom.ts";
import styles from "./cards.module.css";
import { Stand } from "./stand.tsx";

export function Leaving() {
	const { boxes } = useStill();
	const { data } = useKurowire();
	const all = useSyncExternalStore(boxes.onDrawn, () => boxes.leaving());
	return all.map(({ id, w, h }) => (
		<Stand id={id} key={id}>
			<Sheet h={h} pin={data.pins.find((pin) => pin.id === id)} w={w} />
		</Stand>
	));
}

/** `pin`: the note it is; without one it is an agent. */
function Sheet({
	w,
	h,
	pin,
}: {
	readonly w: number;
	readonly h: number;
	readonly pin: { readonly tint?: Tint } | undefined;
}) {
	const { camera } = useStill();
	const sheet = useRef<HTMLDivElement>(null);
	useUnzoom(camera.unzoom, sheet);
	return (
		<div
			aria-hidden="true"
			className={`${styles.card} ${styles.leaves}`}
			data-kind={pin === undefined ? "agent" : "pin"}
			data-kurowire-leaves=""
			data-tint={pin?.tint}
			ref={sheet}
			style={{ width: w, height: h, "--w": w, "--h": h } as CSSProperties}
		/>
	);
}
