// An open folder: the grid's sectors, each with its cells and agents, then its notes.

import { SideNavigation } from "@earendil-works/elanor-react";
import { CallSplitIcon, HomeIcon, useLinks, useThing } from "@earendil-works/pi-roam/v1/web";
import { type RailModel, RailRowView } from "@earendil-works/pi-roam/v1/web/coding";
import { useMemo, useSyncExternalStore } from "react";
import { GridKind } from "../contract.ts";
import { type Ask, arranged, folders, type GridRow } from "../folders.ts";
import { CellIcon, NotesIcon } from "../icons.tsx";
import type { Agent } from "../shapes.ts";
import { sure } from "../sure.ts";
import { AgentItem, type SessionRow } from "./agent-item.tsx";
import { Below, Group, IN } from "./group.tsx";
import { onGrid } from "./on-grid.ts";
import { useOnPage } from "./pi.ts";
import styles from "./sidebar.module.css";

/** How an open folder groups it. */
const GROUPS = ["cells", "sectors"] as const;

export function Contents({
	row,
	model,
	agents,
	rows,
	notes,
	mayEdit,
}: {
	readonly row: GridRow;
	readonly model: RailModel;
	readonly agents: readonly Agent[];
	readonly rows: ReadonlyMap<string, SessionRow>;
	readonly notes: readonly GridRow[];
	readonly mayEdit: boolean;
}) {
	const { workspace, thing, path } = row;
	const hold = useThing(GridKind, workspace, thing as never, GROUPS);
	const links = useLinks();
	const operators = agents.flatMap(({ id, operator }) => (operator ? [id] : [])).join();
	const cards = useMemo(() => onGrid(model, row, new Set(operators.split(","))), [model, row, operators]);
	const onPage = useOnPage(model, row);
	const chosen = useSyncExternalStore(folders.subscribe, () => folders.chosen);
	if (hold.kind !== "ready") {
		return null;
	}
	const { cells, sectors } = hold.held.data;
	const there = arranged(
		agents.filter((agent) => rows.has(agent.id)),
		cells,
		sectors,
	);
	/** Has the grid do something, opened first where it isn't on the page. */
	const ask = (what: Omit<Ask, "grid" | "at">) => {
		folders.ask({ grid: thing, ...what });
		links.open({ kind: "thing", workspace, thing });
	};
	// Below the grid's row, which stands as deep as its level's: one step a place under the sidebar's root.
	const depth = path.length - model.rootPath.length + 1;
	const agentAt = (at: number) => (agent: Agent) => (
		<AgentItem
			chosen={onPage && chosen?.grid === thing && chosen.ids.has(agent.id)}
			depth={at}
			grid={thing}
			key={agent.id}
			model={cards}
			row={sure(rows.get(agent.id))}
		/>
	);
	return (
		<div className={styles.folder} data-kurowire-folder-of={row.name}>
			<Below depth={depth}>
				{there.map(({ sector, cells: inIt, agents: loose }) => (
					<Group
						Icon={sector.kind === "core" ? HomeIcon : CallSplitIcon}
						add={mayEdit && sector.state === "ready" ? () => ask({ sector: sector.id, add: "agent" }) : undefined}
						count={loose.length + inIt.reduce((sum, cell) => sum + cell.agents.length, 0)}
						depth={depth}
						empty={loose.length + inIt.length === 0}
						hue={sector.hue}
						key={sector.id}
						name={sector.name}
						of={`${thing} sector ${sector.id}`}
						onOpen={() => ask({ sector: sector.id })}
					>
						{loose.map(agentAt(depth + IN))}
						{inIt.map(({ cell, agents: members }) => (
							<Group
								Icon={CellIcon}
								add={mayEdit ? () => ask({ sector: sector.id, cell: cell.id, add: "agent" }) : undefined}
								count={members.length}
								depth={depth + IN}
								empty={members.length === 0}
								hue={cell.hue}
								key={cell.id}
								name={cell.name}
								of={`${thing} cell ${cell.id}`}
								onOpen={() => ask({ cell: cell.id })}
							>
								{members.map(agentAt(depth + IN * 2))}
							</Group>
						))}
					</Group>
				))}
				{notes.length === 0 ? null : (
					<Group
						Icon={NotesIcon}
						add={mayEdit ? () => ask({ add: "note" }) : undefined}
						adds="note"
						count={notes.length}
						depth={depth}
						empty={false}
						hue="amber"
						name="Notes"
						of={`${thing} notes`}
					>
						{notes.map((note) => (
							<SideNavigation.Item data-kurowire-folder-item={note.thing} key={note.thing}>
								<RailRowView model={cards} row={note} />
							</SideNavigation.Item>
						))}
					</Group>
				)}
			</Below>
		</div>
	);
}
