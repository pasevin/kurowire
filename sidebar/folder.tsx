// One grid's folder: what is read for it, folded or open.

import { useThing } from "@earendil-works/pi-roam/v1/web";
import type { RailModel, RailRow } from "@earendil-works/pi-roam/v1/web/coding";
import { markOf } from "@earendil-works/pi-roam/v1/web/sessions";
import { useEffect, useEffectEvent, useLayoutEffect, useMemo } from "react";

import { GridKind } from "../contract.ts";
import { type Facts, folders, type GridRow, mostUrgent } from "../folders.ts";
import type { SessionRow } from "./agent-item.tsx";
import { Contents } from "./contents.tsx";
import { useFolder } from "./fold.tsx";
import { useLevel, useOnPage, usePlaceThings } from "./pi.ts";

/** What is on a grid: all a folded one reads. */
const ON_IT = ["agents", "pins"] as const;

/** The coding app's own mark on a session the person pinned: Pinned lists it then, and the tree doesn't. */
const PINNED = "pi.coding.pinned";

export function Folder({ row, model }: { readonly row: GridRow; readonly model: RailModel }) {
	const { workspace, thing, path } = row;
	const hold = useThing(GridKind, workspace, thing as never, ON_IT);
	const data = hold.kind === "ready" ? hold.held.data : undefined;
	const level = useLevel(model, workspace, path);
	const things = usePlaceThings(model, workspace, path);
	const [open, , reach] = useFolder(thing);

	const sessions = level.kind === "ready" ? model.level(level.value).sessions : undefined;
	const agents = data?.agents;
	const rows = useMemo(() => {
		const on = new Set<string>(agents?.map((agent) => agent.id));
		return new Map(
			sessions?.flatMap((each) =>
				each.kind === "workspace" && on.has(each.workspace) && !isPinned(each)
					? [[each.workspace as string, each] as const]
					: [],
			),
		);
	}, [agents, sessions]);
	const content = things.kind === "ready" ? things.content : undefined;
	const above = things.kind === "ready" ? things.above : undefined;
	const pins = data?.pins;
	/** Its notes: of the project, and the global ones it shows, which live above it. */
	const notes = useMemo(() => {
		const all = [...(content ?? []), ...(above ?? []).flatMap((group) => group.rows)];
		return all.filter((each) => pins?.some((pin) => pin.thing === each.thing));
	}, [content, above, pins]);

	const facts = useMemo((): Facts | undefined => {
		// All of it at once: with only some of it there, what it lists would seem to be less.
		if (agents === undefined || sessions === undefined || content === undefined) {
			return undefined;
		}
		return {
			agents: new Set(agents.map((agent) => agent.id)),
			pins: new Map(pins?.map((pin) => [pin.thing as string, pin.id])),
			// A global note's own row is where it lives, and stays there: any grid may show it.
			listed: new Set([...rows.keys(), ...notes.flatMap((note) => (note.from === null ? [note.thing] : []))]),
			status: mostUrgent(
				[...rows.values()].map((each) => (each.presence.kind === "present" ? markOf(each.presence) : "idle")),
			),
		};
	}, [agents, pins, sessions, content, rows, notes]);
	useLayoutEffect(() => {
		if (facts !== undefined) {
			folders.tellFacts(row, facts);
		}
	}, [row, facts]);
	useLayoutEffect(() => () => folders.leave(thing), [thing]);

	if (hold.kind !== "ready" || data === undefined || facts === undefined) {
		return null;
	}
	if (!open) {
		return [...notes, ...rows.values()].map((each) => (
			<Reach key={each.kind === "thing" ? each.thing : each.workspace} model={model} onReach={reach} row={each} />
		));
	}
	return (
		<Contents
			agents={data.agents}
			mayEdit={hold.held.can.edit !== undefined}
			model={model}
			notes={notes}
			row={row}
			rows={rows}
		/>
	);
}

const isPinned = (row: SessionRow) =>
	row.presence.kind === "present" && (row.presence.marks as Readonly<Record<string, unknown>>)[PINNED] === true;

/** Opens the folder once the page shows `row`, which it holds; draws nothing. */
function Reach({
	row,
	model,
	onReach,
}: {
	readonly row: RailRow;
	readonly model: RailModel;
	readonly onReach: () => void;
}) {
	const shown = useOnPage(model, row);
	const reach = useEffectEvent(onReach);
	useEffect(() => {
		if (shown) {
			reach();
		}
	}, [shown]);
	return null;
}
