// A card in a glance: who its agent is, what it was asked to do and how that goes, never what it says. Collapsed, it is a
// small card of its own; zoomed out, any card says the same in letters that can still be read. It follows the agent live
// while it works. How one that rests ended is read once and kept on this device, so a grid of many wakes no sessions.

import { memo } from "react";
import type { Doing } from "../kurowire.ts";
import type { Agent } from "../shapes.ts";
import { Face } from "./face.tsx";
import { Foot } from "./foot.tsx";
import styles from "./glance.module.css";
import { Job } from "./job.tsx";

/** A card from far away: the same, as large as its card allows. */
export const Far = memo(function FarView({ agent, does }: { readonly agent: Agent; readonly does: Doing }) {
	return (
		<div className={styles.farIn}>
			<Face agent={agent} does={does} />
			<Job agent={agent} working={does.tone === "working"} />
			<Foot id={agent.id} tone={does.tone} />
		</div>
	);
});
