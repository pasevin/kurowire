// What an agent, a note, a link or the grid offers: the same items in a card's own menu and in a right click's.

import type { ContextMenu, Menu } from "@earendil-works/elanor-react";
import {
	AddIcon,
	CallSplitIcon,
	CloseIcon,
	DeleteIcon,
	DescriptionIcon,
	EditIcon,
	HistoryIcon,
	InboxIcon,
	LanIcon,
	LayersIcon,
	OpenInFullIcon,
	OpenInNewIcon,
	StopCircleIcon,
	useCommandKeys,
	useLinks,
	ViewAgendaIcon,
} from "@earendil-works/pi-roam/v1/web";
import type { ReactNode } from "react";
import { crewsOf } from "./board.ts";
import { foldedCrews, isCollapsed, type Kind } from "./collapsed.ts";
import { COMMANDS } from "./commands.ts";
import type { Agent, Cell, Link, Pin } from "./contract.ts";
import type { Point } from "./geometry.ts";
import { CellIcon, CollapseIcon, ExpandIcon } from "./icons.tsx";
import styles from "./kurowire.module.css";
import { useKurowire } from "./kurowire.ts";

/** Elanor's menu or its context menu: both have these parts. */
type Parts = Pick<typeof Menu | typeof ContextMenu, "Item" | "Separator" | "Group" | "GroupLabel">;
type Of<T> = T & { readonly menu: Parts };

export function Keys({ of }: { readonly of: keyof typeof COMMANDS }) {
	const keys = useCommandKeys(COMMANDS[of]);
	return keys === null ? null : <kbd className={styles.keys}>{keys}</kbd>;
}

/** Collapses the cards `ids`, or opens them where all are collapsed. */
function CollapseItem({ ids, kind, menu: M }: Of<{ readonly ids: readonly string[]; readonly kind: Kind }>) {
	const { acts } = useKurowire();
	const open = !ids.every((id) => isCollapsed({ id, kind }));
	return (
		<M.Item
			endAdornment={<Keys of="collapse" />}
			icon={open ? <CollapseIcon /> : <ExpandIcon />}
			onClick={() => acts.collapse(ids, open)}
		>
			{open ? "Collapse" : "Open"}
			{ids.length > 1 ? ` ${ids.length} cards` : open ? "" : " the card"}
		</M.Item>
	);
}

export function AgentItems({ agent, menu: M }: Of<{ readonly agent: Agent }>) {
	const { acts, data, statuses, selected } = useKurowire();
	const links = useLinks();
	const crew = crewsOf(data).get(agent.id)?.length ?? 0;
	const folded = foldedCrews().includes(agent.id);
	// A menu on one of several selected agents is for them all.
	const ids = selected.has(agent.id)
		? data.agents.filter((each) => selected.has(each.id)).map((each) => each.id)
		: [agent.id];
	const many = ids.length > 1;
	const others = data.sectors.filter((sector) => sector.id !== agent.sector && sector.state === "ready");
	const what = many ? `${ids.length} agents` : agent.name;
	return (
		<>
			{many ? (
				<M.Item icon={<InboxIcon />} onClick={() => acts.open({ kind: "write", ids })}>
					Write to {what}…
				</M.Item>
			) : (
				<>
					<M.Item
						endAdornment={<Keys of="focus" />}
						icon={<OpenInFullIcon />}
						onClick={() => acts.focus(agent.id)}
					>
						Open large
					</M.Item>
					<M.Item icon={<EditIcon />} onClick={() => acts.open({ kind: "agent", id: agent.id })}>
						Edit role and brief…
					</M.Item>
					<M.Item icon={<HistoryIcon />} onClick={() => acts.open({ kind: "daemons", to: agent.id })}>
						Start a daemon…
					</M.Item>
					<M.Item icon={<OpenInNewIcon />} onClick={() => links.open({ kind: "workspace", workspace: agent.id })}>
						Go to its session
					</M.Item>
				</>
			)}
			<CollapseItem ids={ids} kind="agent" menu={M} />
			{crew === 0 ? null : (
				<M.Item icon={<LanIcon />} onClick={() => acts.foldCrew(agent.id, !folded)}>
					{folded ? "Show" : "Fold"} the {crew === 1 ? "agent" : `${crew} agents`} it leads
				</M.Item>
			)}
			{ids.some((id) => statuses.of(id).activity === "working") ? (
				<M.Item icon={<StopCircleIcon />} onClick={() => acts.stop(ids)}>
					Stop {what}
				</M.Item>
			) : null}
			<M.Separator />
			{many ? (
				<M.Item endAdornment={<Keys of="cell" />} icon={<CellIcon />} onClick={() => acts.cell(ids)}>
					Group into a cell
				</M.Item>
			) : null}
			{agent.cell === null ? null : (
				<M.Item
					icon={<CloseIcon />}
					onClick={() =>
						void acts.run(async (edit, ctx) => {
							for (const id of ids) await edit.updateAgent({ id, cell: null }, ctx);
						})
					}
				>
					Take out of its cell
				</M.Item>
			)}
			{others.length === 0 ? null : (
				<M.Group>
					<M.GroupLabel>Move to sector</M.GroupLabel>
					{others.slice(0, 8).map((sector) => (
						<M.Item icon={<CallSplitIcon />} key={sector.id} onClick={() => acts.move(ids, sector.id)}>
							{sector.name}
						</M.Item>
					))}
				</M.Group>
			)}
			<M.Separator />
			<M.Item endAdornment={<Keys of="remove" />} icon={<DeleteIcon />} onClick={() => acts.remove(ids)}>
				Remove {what}
			</M.Item>
			<M.Item icon={<CloseIcon />} onClick={() => acts.remove(ids, false)}>
				Take off the grid, keep {many ? "the sessions" : "the session"}
			</M.Item>
		</>
	);
}

export function PinItems({ pin, menu: M }: Of<{ readonly pin: Pin }>) {
	const { acts, workspace } = useKurowire();
	const links = useLinks();
	return (
		<>
			<M.Item endAdornment={<Keys of="focus" />} icon={<OpenInFullIcon />} onClick={() => acts.focus(pin.id)}>
				Open large
			</M.Item>
			<M.Item icon={<OpenInNewIcon />} onClick={() => links.open({ kind: "thing", workspace, thing: pin.thing })}>
				Go to it
			</M.Item>
			<CollapseItem ids={[pin.id]} kind="pin" menu={M} />
			<M.Separator />
			<M.Item endAdornment={<Keys of="remove" />} icon={<CloseIcon />} onClick={() => acts.remove([pin.id])}>
				Take off the grid
			</M.Item>
		</>
	);
}

export function LinkItems({ link, menu: M }: Of<{ readonly link: Link }>) {
	const { acts } = useKurowire();
	return (
		<M.Item icon={<CloseIcon />} onClick={() => acts.unlink(link.a, link.b)}>
			Cut the uplink
		</M.Item>
	);
}

export function CellItems({ cell, menu: M }: Of<{ readonly cell: Cell }>) {
	const { acts, data } = useKurowire();
	const members = data.agents.filter((agent) => agent.cell === cell.id).map((agent) => agent.id);
	return (
		<>
			<M.Item icon={<AddIcon />} onClick={() => acts.open({ kind: "agent", cell: cell.id })}>
				Spawn agent in it…
			</M.Item>
			{members.length === 0 ? null : (
				<>
					<M.Item icon={<InboxIcon />} onClick={() => acts.open({ kind: "write", ids: members })}>
						Write to the cell…
					</M.Item>
					<CollapseItem ids={members} kind="agent" menu={M} />
					<M.Item icon={<StopCircleIcon />} onClick={() => acts.stop(members)}>
						Stop the cell
					</M.Item>
				</>
			)}
			<M.Separator />
			<M.Item endAdornment={<Keys of="ungroup" />} icon={<CloseIcon />} onClick={() => acts.ungroup(cell.id)}>
				Dissolve the cell
			</M.Item>
		</>
	);
}

/** The empty grid's, at the point pressed. */
export function GridItems({ at, menu: M, extra }: Of<{ readonly at: Point; readonly extra: ReactNode }>) {
	const { acts } = useKurowire();
	return (
		<>
			<M.Item
				endAdornment={<Keys of="addAgent" />}
				icon={<AddIcon />}
				onClick={() => acts.open({ kind: "agent", at })}
			>
				Spawn agent…
			</M.Item>
			<M.Item
				endAdornment={<Keys of="addNote" />}
				icon={<DescriptionIcon />}
				onClick={() => acts.open({ kind: "note", at })}
			>
				Add note…
			</M.Item>
			<M.Item icon={<CellIcon />} onClick={() => acts.newCell(at)}>
				New cell
			</M.Item>
			<M.Item icon={<LayersIcon />} onClick={() => acts.open({ kind: "existing", at })}>
				Add something already here…
			</M.Item>
			<M.Item
				endAdornment={<Keys of="protocols" />}
				icon={<ViewAgendaIcon />}
				onClick={() => acts.open({ kind: "protocols" })}
			>
				Protocols…
			</M.Item>
			<M.Separator />
			{extra}
		</>
	);
}
