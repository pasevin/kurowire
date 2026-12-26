// The rows of what stands on a grid: Pi's own, but a press leads to the card.

import { LanIcon, OpenInNewIcon } from "@earendil-works/pi-roam/v1/web";
import type { RailAction, RailModel, RailRow } from "@earendil-works/pi-roam/v1/web/coding";
import { folders, type GridRow } from "../folders.ts";
import { AgentIcon, NoteIcon, OperatorIcon } from "../icons.tsx";
import { messages } from "../messages.ts";
import { kurowirePlugin } from "../plugin.ts";

/**
 * The sidebar's model for the agents on `grid`: each row is Pi's for its session, but it has an agent's icon and leads
 * to its card on the grid; its session is in its menu.
 */
export function onGrid(model: RailModel, grid: GridRow, operators: ReadonlySet<string>): RailModel {
	const isAgent = (row: RailRow) => row.kind === "workspace";
	return {
		...model,
		linkOf: (row) => model.linkOf(isAgent(row) ? grid : row),
		look: (row) => {
			const look = model.look(row);
			// A note's in the colour of its card.
			if (!isAgent(row)) {
				return { ...look, icon: { kind: "kind", component: NoteIcon } };
			}
			const component = operators.has(row.workspace) ? OperatorIcon : AgentIcon;
			return { ...look, lead: look.lead === "none" ? "icon" : "fold", icon: { kind: "kind", component } };
		},
		// It would load the session ahead, which isn't what the press opens.
		press: (row, preHold) => (isAgent(row) ? undefined : model.press(row, preHold)),
		menus: {
			...model.menus,
			menu: (row, levels) => {
				const menu = model.menus.menu(row, levels);
				if (menu.kind !== "ready" || !isAgent(row)) {
					return menu;
				}
				return {
					...menu,
					items: [
						{
							id: kurowirePlugin.id("open-session"),
							title: messages.message("openSession"),
							icon: OpenInNewIcon,
							danger: false,
							kind: "link",
							href: model.linkOf(row),
						},
						...menu.items.filter((item) => item.id !== SHOW_ON_GRID.id),
					],
				};
			},
		},
	};
}

const idOf = (row: RailRow): string => (row.kind === "workspace" ? row.workspace : row.thing);

/** Opens the grid an agent or a note is on, with its card in view: where a press on its row opens itself. */
export const SHOW_ON_GRID: RailAction = {
	id: kurowirePlugin.id("show-on-grid"),
	title: messages.message("showOnGrid"),
	// After Open in.
	order: 12,
	icon: LanIcon,
	appliesTo: (row) => folders.cardOf(idOf(row)) !== undefined,
	run: async (row, _ctx, links) => {
		const on = folders.cardOf(idOf(row));
		if (on === undefined) {
			return;
		}
		folders.ask({ grid: on.grid.thing, card: on.card });
		links.open({ kind: "thing", workspace: on.grid.workspace, thing: on.grid.thing });
	},
};
