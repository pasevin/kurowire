// An agent's row: it shows the agent's card on the grid.

import { SideNavigation } from "@earendil-works/elanor-react";
import type { ThingId } from "@earendil-works/pi-roam/v1";
import { type RailModel, type RailRow, RailRowView } from "@earendil-works/pi-roam/v1/web/coding";
import { type MouseEvent, memo } from "react";
import { folders } from "../folders.ts";
import { Below, IN } from "./group.tsx";
import { useOpening, useSessionThings } from "./pi.ts";
import styles from "./sidebar.module.css";

/** An agent's row, which shows its card on the grid; with its session's own things below while they show and it is open. */
export const AgentItem = memo(function AgentItemView({
	row,
	model,
	grid,
	chosen,
	depth,
}: {
	readonly row: SessionRow;
	readonly model: RailModel;
	readonly grid: ThingId;
	/** Whether its card is selected on the grid shown. */
	readonly chosen: boolean;
	readonly depth: number;
}) {
	const opening = useOpening(model, row.workspace);
	const onPress = (event: MouseEvent) => {
		const plain = event.button === 0 && !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey);
		// The row's link opens the grid; which card is told beside it, as it may be the grid's page already.
		if (plain && (event.target as Element).closest("a[data-coding-row]") !== null) {
			folders.ask({ grid, card: row.workspace });
		}
	};
	return (
		<SideNavigation.Item
			data-chosen={chosen ? "" : undefined}
			data-kurowire-folder-item={row.workspace}
			onClickCapture={onPress}
		>
			<div className={styles.agent}>
				<RailRowView model={model} row={row} />
			</div>
			{model.folds(row) && opening !== "folded" ? (
				<Below depth={depth + IN}>
					<AgentThings model={model} row={row} />
				</Below>
			) : null}
		</SideNavigation.Item>
	);
});

function AgentThings({ row, model }: { readonly row: SessionRow; readonly model: RailModel }) {
	const things = useSessionThings(model, row.workspace, row.path);
	if (things.kind !== "ready") {
		return null;
	}
	const all = [...things.content, ...things.here.flatMap((group) => group.rows)];
	if (all.length === 0) {
		return (
			<SideNavigation.Item>
				<span className={styles.quiet}>No things</span>
			</SideNavigation.Item>
		);
	}
	return all.map((each) => (
		<SideNavigation.Item key={each.thing}>
			<RailRowView model={model} row={each} />
		</SideNavigation.Item>
	));
}

export type SessionRow = Extract<RailRow, { readonly kind: "workspace" }>;
