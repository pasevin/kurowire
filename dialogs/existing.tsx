// A session or a thing the project has already, put on the grid.

import { Input } from "@earendil-works/elanor-react";
import type { SessionId, ThingId } from "@earendil-works/pi-roam/v1";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { useKindIcon, useThings, useWorkspace } from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import { folded } from "../board/names.ts";
import shared from "../kurowire.module.css";
import { type Dialog, useKurowire } from "../kurowire.ts";
import { NAME_MAX, SHOWN_KINDS } from "../shapes.ts";
import styles from "./dialogs.module.css";
import { Actions, Frame, useCalls } from "./frame.tsx";
import { PickRow } from "./pick-row.tsx";

/** The project's things that show something worth a place on a grid. */
const SHOWN = new Set(Object.keys(SHOWN_KINDS));
/** How large one of them is there. */
const SIZE = { w: 420, h: 360 };

export function ExistingDialog({
	dialog: { at },
	onClose,
}: {
	readonly dialog: Extract<Dialog, { kind: "existing" }>;
	readonly onClose: () => void;
}) {
	const { sector } = useKurowire();
	const { error, run } = useCalls(onClose);
	const icon = useKindIcon();
	const [query, setQuery] = useState("");
	const { sessions, things } = useFound(query);
	const Session = icon(SessionWorkspace.name);
	const adopt = ({ workspace, name }: (typeof sessions)[number]) =>
		run((edit, ctx) =>
			edit.adopt(
				{
					session: workspace as string as SessionId,
					name: name.slice(0, NAME_MAX) || "Session",
					sector,
					...at,
				},
				ctx,
			),
		);
	const pin = ({ thing, kind, name }: (typeof things)[number]) =>
		run((edit, ctx) => edit.pin({ thing: thing as ThingId, kind, name, sector, ...SIZE, ...at }, ctx));
	return (
		<Frame name="existing" onClose={onClose} title="Add something already here">
			<Input
				aria-label="Search"
				autoFocus={true}
				onValueChange={setQuery}
				placeholder="Search this project"
				value={query}
			/>
			<div className={styles.pickList}>
				{sessions.length === 0 ? null : <h3>Sessions</h3>}
				{sessions.map((row) => (
					<PickRow key={row.workspace} onPick={() => void adopt(row)}>
						<Session />
						<span>{row.name}</span>
					</PickRow>
				))}
				{things.length === 0 ? null : <h3>Things</h3>}
				{things.map((row) => {
					const Icon = icon(row.kind);
					return (
						<PickRow key={row.thing} onPick={() => void pin(row)}>
							<Icon />
							<span>{row.name}</span>
						</PickRow>
					);
				})}
				{sessions.length + things.length === 0 ? (
					<p className={shared.muted}>Nothing else in this project{query === "" ? "" : " by that name"}.</p>
				) : null}
			</div>
			<Actions error={error} onClose={onClose} />
		</Frame>
	);
}

/** The project's sessions and things that aren't here yet and have `query` in their names. */
function useFound(query: string) {
	const { workspace, data, sector } = useKurowire();
	const place = useWorkspace(workspace, ["children"] as const);
	const listed = useThings(workspace);
	const has = ({ name }: { readonly name: string }) => name.toLowerCase().includes(folded(query));
	const agents = new Set<string>(data.agents.map(({ id }) => id));
	const pinned = new Set<string>(data.pins.filter((pin) => pin.sector === sector).map(({ thing }) => thing));
	const rows = place.kind === "ready" ? place.held.data.children.rows : [];
	const all = listed.kind === "ready" ? listed.rows : [];
	return {
		sessions: rows.filter((row) => row.kind === SessionWorkspace.name && !agents.has(row.workspace) && has(row)),
		things: all.filter((row) => row.from === null && SHOWN.has(row.kind) && !pinned.has(row.thing) && has(row)),
	};
}
