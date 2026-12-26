// The crew of an agent that leads others, counted, and folded away behind its card.

import type { SessionId } from "@earendil-works/pi-roam/v1";
import { KeyboardArrowDownIcon } from "@earendil-works/pi-roam/v1/web";
import { memo, useSyncExternalStore } from "react";
import { foldedCrews, onCollapse } from "../collapsed.ts";
import { useStill } from "../kurowire.ts";
import { useNow } from "../stores/now.ts";
import styles from "./glance.module.css";

/** How many agents one leads: a press folds them away behind it, with what most needs a look among them. */
export const CrewFold = memo(function CrewFoldView({ id }: { readonly id: SessionId }) {
	const { now, acts, statuses } = useStill();
	const crew = useNow(now, ({ crews }) => crews.get(id)?.join() ?? "");
	const folded = useSyncExternalStore(onCollapse, () => foldedCrews().includes(id));
	const tone = useSyncExternalStore(statuses.subscribe, () => {
		if (!folded || crew === "") {
			return "";
		}
		const all = new Set(crew.split(",").map((each) => statuses.of(each).activity));
		return ["failed", "needs-you", "working"].find((each) => all.has(each as never)) ?? "";
	});
	if (crew === "") {
		return null;
	}
	const count = crew.split(",").length;
	const words = `${count === 1 ? "agent" : `${count} agents`} it leads`;
	const shown = folded ? `+${count}` : String(count);
	return (
		<button
			aria-expanded={!folded}
			aria-label={folded ? `Show the ${words}` : `Fold the ${words}`}
			className={styles.crew}
			data-kurowire-crew={count}
			data-tone={tone}
			onBlur={() => acts.hint(undefined)}
			onClick={() => acts.foldCrew(id, !folded)}
			onDoubleClick={(event) => event.stopPropagation()}
			// What it would fold away lights up, with its uplinks.
			onFocus={() => acts.hint(folded ? undefined : id)}
			onPointerEnter={() => acts.hint(folded ? undefined : id)}
			onPointerLeave={() => acts.hint(undefined)}
			onPointerDown={(event) => event.stopPropagation()}
			title={folded ? `Show the ${words}` : `Fold the ${words}`}
			type="button"
		>
			{shown}
			<KeyboardArrowDownIcon />
		</button>
	);
});
