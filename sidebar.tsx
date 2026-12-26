// Pi's sidebar with a grid in it: the grid's row is a folder that holds its sectors, their cells and agents, and its
// notes, so a project lists its grids and not every agent of every grid. A press on one shows where it is on the grid.
//
// It is drawn with what Pi offers its sidebar's plugins: a look for the grid's row (its fold, its end) and a section,
// which has the sidebar's model and draws nothing of its own, but opens each folder in its grid's row. Every row in a
// folder is Pi's own (its menu, its mark, its pin, a drag). A row a folder lists is left out of the list around it, never
// one no folder lists: with a grid gone, its agents are in the list again.

import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { CodingRailRow, CodingRailSection, RailAction, RailModel } from "@earendil-works/pi-roam/v1/web/coding";
import { useEffect, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { GridKind } from "./contract.ts";
import { folders } from "./folders.ts";
import { kurowirePlugin } from "./plugin.ts";
import { Folder } from "./sidebar/folder.tsx";
import { GridEnd, GridIcon } from "./sidebar/grid-row.tsx";
import { useLeftOut } from "./sidebar/left-out.ts";
import { SHOW_ON_GRID } from "./sidebar/on-grid.ts";
import { useOpening } from "./sidebar/pi.ts";

/** The folders of every grid the sidebar shows, each in its grid's row. */
function Folders({ model }: { readonly model: RailModel }) {
	const places = useSyncExternalStore(folders.subscribe, () => folders.places);
	const awaited = useSyncExternalStore(folders.subscribe, () => folders.awaited);
	useLeftOut();
	return [
		...awaited.map((workspace) => <Awaited key={workspace} model={model} workspace={workspace as WorkspaceId} />),
		...places.map(({ key, item, row }) => createPortal(<Folder model={model} row={row} />, item, String(key))),
	];
}

/** How long a place that is open may take to list a grid it had. */
const PATIENCE = 2000;

/** Waits for the grids remembered at `workspace` while it is open, and forgets those that don't come; draws nothing. */
function Awaited({ workspace, model }: { readonly workspace: WorkspaceId; readonly model: RailModel }) {
	const opening = useOpening(model, workspace);
	const open = workspace === model.root || opening !== "folded";
	useEffect(() => {
		if (!open) {
			return;
		}
		const wait = setTimeout(() => folders.forget(workspace), PATIENCE);
		return () => clearTimeout(wait);
	}, [open, workspace]);
	return null;
}

export const RAIL_ROWS: readonly CodingRailRow[] = [{ kind: GridKind.name, icon: GridIcon, line: GridEnd }];
export const RAIL_ACTIONS: readonly RailAction[] = [SHOW_ON_GRID];
export const RAIL_SECTIONS: readonly CodingRailSection[] = [
	// In the header, where a section stands with no box around it: it draws nothing there.
	{ slot: "header", part: kurowirePlugin.id("folders"), order: 99, component: Folders },
];
