// A grid's own row in the sidebar: its icon, which folds what is on it, and at its end how many agents are there.

import type { ThingId } from "@earendil-works/pi-roam/v1";
import { LanIcon } from "@earendil-works/pi-roam/v1/web";
import type { RailRow } from "@earendil-works/pi-roam/v1/web/coding";
import { SessionMark } from "@earendil-works/pi-roam/v1/web/sessions";
import { WorkingMark } from "@earendil-works/pi-roam/v1/web/transcript";
import { useLayoutEffect, useRef, useState } from "react";
import { type Facts, folders, type GridRow } from "../folders.ts";
import { counted } from "../words.ts";
import { FoldButton, useFacts, useFolder } from "./fold.tsx";
import styles from "./sidebar.module.css";

/** A grid's row where a folder can open below it: living at the level that lists it, not one inherited there. */
const isFolder = (row: RailRow): row is GridRow =>
	row.kind === "thing" && row.from === null && row.inSession !== true && row.letIn;

/** A grid's icon; in the tree its folder's fold, as a project's: a chevron while the row is pointed at. */
export function GridIcon({ row }: { readonly row: RailRow }) {
	const here = useRef<HTMLSpanElement>(null);
	const [inTree, setInTree] = useState(false);
	useLayoutEffect(() => {
		// The icon is drawn in the row's sheet on a phone too, where nothing folds.
		const item = here.current?.closest<HTMLElement>("[data-coding-item]");
		if (!item || item.closest("[data-coding-places]") === null || !isFolder(row)) {
			return;
		}
		setInTree(true);
		return folders.put(item, row);
	}, [row]);
	return (
		<span className={styles.lead} ref={here}>
			{inTree && isFolder(row) ? <Fold row={row} /> : <LanIcon />}
		</span>
	);
}

function Fold({ row }: { readonly row: GridRow }) {
	const [open, setOpen] = useFolder(row.thing);
	const facts = useFacts(row.thing);
	if (facts === undefined) {
		return <LanIcon />;
	}
	return <FoldButton Icon={LanIcon} data-kurowire-folder={row.name} name={row.name} onFold={setOpen} open={open} />;
}

/** A grid's row's end: how many agents are on it, and folded, what most needs a look among them. */
export function GridEnd({ row }: { readonly row: RailRow }) {
	return isFolder(row) ? <End grid={row.thing} /> : null;
}

function End({ grid }: { readonly grid: ThingId }) {
	const [open] = useFolder(grid);
	const facts = useFacts(grid);
	if (facts === undefined || facts.agents.size === 0) {
		return null;
	}
	// Open, each agent's own row says how it does.
	const status = open ? "idle" : facts.status;
	const count = facts.agents.size;
	return (
		<span className={styles.end} data-kurowire-folder-status={status}>
			<StatusMark status={status} />
			<span aria-hidden="true">{count}</span>
			<span className={styles.unseen}>{counted(count, "agent")}</span>
		</span>
	);
}

/** Pi's own mark of how a session does, nothing while it rests. */
function StatusMark({ status }: { readonly status: Facts["status"] }) {
	if (status === "idle") {
		return null;
	}
	return status === "working" ? (
		<span aria-label="Working" className={styles.working} role="img">
			<WorkingMark working={true} />
		</span>
	) : (
		<SessionMark reason={undefined} status={status} />
	);
}
