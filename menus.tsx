// What an agent, a note, a link or the canvas offers: the same items in a card's own menu and in a right click's.

import type { ContextMenu, Menu } from "@earendil-works/elanor-react";
import {
	AddIcon,
	CallSplitIcon,
	CloseIcon,
	DeleteIcon,
	DescriptionIcon,
	EditIcon,
	GroupIcon,
	HistoryIcon,
	InboxIcon,
	LayersIcon,
	OpenInFullIcon,
	OpenInNewIcon,
	StopCircleIcon,
	useCommandKeys,
	useLinks,
	ViewAgendaIcon,
} from "@earendil-works/pi-roam/v1/web";
import type { ReactNode } from "react";
import { COMMANDS } from "./commands.ts";
import type { Agent, Link, Pin, Team } from "./contract.ts";
import type { Point } from "./geometry.ts";
import styles from "./relay.module.css";
import { useRelay } from "./relay.ts";

/** Elanor's menu or its context menu: both have these parts. */
type Parts = Pick<typeof Menu | typeof ContextMenu, "Item" | "Separator" | "Group" | "GroupLabel">;
type Of<T> = T & { readonly menu: Parts };

export function Keys({ of }: { readonly of: keyof typeof COMMANDS }) {
	const keys = useCommandKeys(COMMANDS[of]);
	return keys === null ? null : <kbd className={styles.keys}>{keys}</kbd>;
}

export function AgentItems({ agent, menu: M }: Of<{ readonly agent: Agent }>) {
	const { acts, data, statuses, selected } = useRelay();
	const links = useLinks();
	// A menu on one of several selected agents is for them all.
	const ids = selected.has(agent.id)
		? data.agents.filter((each) => selected.has(each.id)).map((each) => each.id)
		: [agent.id];
	const many = ids.length > 1;
	const others = data.tracks.filter((track) => track.id !== agent.track && track.state === "ready");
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
					<M.Item icon={<HistoryIcon />} onClick={() => acts.open({ kind: "schedules", to: agent.id })}>
						Schedule a prompt…
					</M.Item>
					<M.Item icon={<OpenInNewIcon />} onClick={() => links.open({ kind: "workspace", workspace: agent.id })}>
						Go to its session
					</M.Item>
				</>
			)}
			{ids.some((id) => statuses.of(id).activity === "working") ? (
				<M.Item icon={<StopCircleIcon />} onClick={() => acts.stop(ids)}>
					Stop {what}
				</M.Item>
			) : null}
			<M.Separator />
			{many ? (
				<M.Item endAdornment={<Keys of="team" />} icon={<GroupIcon />} onClick={() => acts.team(ids)}>
					Group into a team
				</M.Item>
			) : null}
			{agent.team === null ? null : (
				<M.Item
					icon={<CloseIcon />}
					onClick={() =>
						void acts.run(async (edit, ctx) => {
							for (const id of ids) await edit.updateAgent({ id, team: null }, ctx);
						})
					}
				>
					Take out of its team
				</M.Item>
			)}
			{others.length === 0 ? null : (
				<M.Group>
					<M.GroupLabel>Move to track</M.GroupLabel>
					{others.slice(0, 8).map((track) => (
						<M.Item icon={<CallSplitIcon />} key={track.id} onClick={() => acts.move(ids, track.id)}>
							{track.name}
						</M.Item>
					))}
				</M.Group>
			)}
			<M.Separator />
			<M.Item endAdornment={<Keys of="remove" />} icon={<DeleteIcon />} onClick={() => acts.remove(ids)}>
				Remove {what}
			</M.Item>
			<M.Item icon={<CloseIcon />} onClick={() => acts.remove(ids, false)}>
				Take off the canvas, keep {many ? "the sessions" : "the session"}
			</M.Item>
		</>
	);
}

export function PinItems({ pin, menu: M }: Of<{ readonly pin: Pin }>) {
	const { acts, workspace } = useRelay();
	const links = useLinks();
	return (
		<>
			<M.Item endAdornment={<Keys of="focus" />} icon={<OpenInFullIcon />} onClick={() => acts.focus(pin.id)}>
				Open large
			</M.Item>
			<M.Item icon={<OpenInNewIcon />} onClick={() => links.open({ kind: "thing", workspace, thing: pin.thing })}>
				Go to it
			</M.Item>
			<M.Separator />
			<M.Item endAdornment={<Keys of="remove" />} icon={<CloseIcon />} onClick={() => acts.remove([pin.id])}>
				Take off the canvas
			</M.Item>
		</>
	);
}

export function LinkItems({ link, menu: M }: Of<{ readonly link: Link }>) {
	const { acts } = useRelay();
	return (
		<M.Item icon={<CloseIcon />} onClick={() => acts.unlink(link.a, link.b)}>
			Remove the link
		</M.Item>
	);
}

export function TeamItems({ team, menu: M }: Of<{ readonly team: Team }>) {
	const { acts, data } = useRelay();
	const members = data.agents.filter((agent) => agent.team === team.id).map((agent) => agent.id);
	return (
		<>
			<M.Item icon={<InboxIcon />} onClick={() => acts.open({ kind: "write", ids: members })}>
				Write to the team…
			</M.Item>
			<M.Item icon={<StopCircleIcon />} onClick={() => acts.stop(members)}>
				Stop the team
			</M.Item>
			<M.Separator />
			<M.Item endAdornment={<Keys of="ungroup" />} icon={<CloseIcon />} onClick={() => acts.ungroup(team.id)}>
				Dissolve the team
			</M.Item>
		</>
	);
}

/** The empty canvas's, at the point pressed. */
export function CanvasItems({ at, menu: M, extra }: Of<{ readonly at: Point; readonly extra: ReactNode }>) {
	const { acts } = useRelay();
	return (
		<>
			<M.Item
				endAdornment={<Keys of="addAgent" />}
				icon={<AddIcon />}
				onClick={() => acts.open({ kind: "agent", at })}
			>
				Add agent…
			</M.Item>
			<M.Item
				endAdornment={<Keys of="addNote" />}
				icon={<DescriptionIcon />}
				onClick={() => acts.open({ kind: "note", at })}
			>
				Add note…
			</M.Item>
			<M.Item icon={<LayersIcon />} onClick={() => acts.open({ kind: "existing", at })}>
				Add something already here…
			</M.Item>
			<M.Item
				endAdornment={<Keys of="blueprints" />}
				icon={<ViewAgendaIcon />}
				onClick={() => acts.open({ kind: "blueprints" })}
			>
				Blueprints…
			</M.Item>
			<M.Separator />
			{extra}
		</>
	);
}
