// The teams: a frame around each one's cards, moving with them. A card dropped in it joins; one dragged out leaves.

import { IconButton, Menu } from "@earendil-works/elanor-react";
import { MoreHorizIcon } from "@earendil-works/pi-roam/v1/web";
import { useMemo, useState } from "react";
import type { Agent, Team } from "./contract.ts";
import { boundsOf, type Placed } from "./geometry.ts";
import { TeamItems } from "./menus.tsx";
import styles from "./relay.module.css";
import { useRelay } from "./relay.ts";
import { useBoxes } from "./stores.ts";

/** How far a frame stands off its cards, and its head's height. */
const PAD = 24;
const HEAD = 44;

/** Each team's frame, from where its cards are; `without`: cards that don't count (being dragged out). */
export function teamBoxes(
	teams: readonly Team[],
	agents: readonly Agent[],
	boxes: readonly Placed[],
	without: ReadonlySet<string> = new Set(),
): Placed[] {
	const byId = new Map(boxes.map((box) => [box.id, box]));
	return teams.flatMap((team) => {
		const members = agents.filter((agent) => agent.team === team.id);
		// The whole team on the move takes its frame along.
		const staying = members.filter((agent) => !without.has(agent.id));
		const inside = (staying.length === 0 ? members : staying)
			.map((agent) => byId.get(agent.id))
			.filter((box) => box !== undefined);
		const bounds = boundsOf(inside);
		if (bounds === undefined) return [];
		return [
			{
				id: team.id,
				x: bounds.x - PAD,
				y: bounds.y - PAD - HEAD,
				w: bounds.w + PAD * 2,
				h: bounds.h + PAD * 2 + HEAD,
			},
		];
	});
}

export function Teams({
	leaving,
	target,
}: {
	readonly leaving: ReadonlySet<string>;
	readonly target: string | undefined;
}) {
	const { data, boxes, track, mayEdit } = useRelay();
	const version = useBoxes(boxes);
	const teams = useMemo(() => data.teams.filter((team) => team.track === track), [data.teams, track]);
	// biome-ignore lint/correctness/useExhaustiveDependencies: `version` stands for what `boxes` holds.
	const frames = useMemo(
		() => teamBoxes(teams, data.agents, boxes.all(), leaving),
		[teams, data.agents, boxes, version, leaving],
	);
	return frames.map((frame) => {
		const team = teams.find((each) => each.id === frame.id)!;
		const size = data.agents.filter((agent) => agent.team === team.id).length;
		return (
			<Frame frame={frame} key={team.id} mayEdit={mayEdit} size={size} target={target === team.id} team={team} />
		);
	});
}

function Frame({
	team,
	frame,
	size,
	target,
	mayEdit,
}: {
	readonly team: Team;
	readonly frame: Placed;
	readonly size: number;
	readonly target: boolean;
	readonly mayEdit: boolean;
}) {
	const { acts } = useRelay();
	const [naming, setNaming] = useState(false);
	return (
		<div
			className={styles.team}
			data-hue={team.hue}
			data-relay-team={team.id}
			data-target={target ? "" : undefined}
			style={{ transform: `translate(${frame.x}px, ${frame.y}px)`, width: frame.w, height: frame.h }}
		>
			<header className={styles.teamHead} onPointerDown={(event) => acts.grab({ kind: "team", id: team.id }, event)}>
				{naming ? (
					<input
						// biome-ignore lint/a11y/noAutofocus: the person asked to rename it.
						autoFocus
						className={styles.rename}
						defaultValue={team.name}
						maxLength={60}
						onBlur={(event) => {
							setNaming(false);
							const name = event.target.value.trim();
							if (name !== "" && name !== team.name)
								void acts.run((edit, ctx) => edit.updateTeam({ id: team.id, name }, ctx));
						}}
						onKeyDown={(event) => {
							event.stopPropagation();
							if (event.key === "Enter") event.currentTarget.blur();
							if (event.key === "Escape") setNaming(false);
						}}
						onPointerDown={(event) => event.stopPropagation()}
					/>
				) : (
					<button
						className={styles.teamName}
						disabled={!mayEdit}
						onDoubleClick={() => setNaming(true)}
						title={mayEdit ? "Double-click to rename" : undefined}
						type="button"
					>
						{team.name}
					</button>
				)}
				<span className={styles.count}>{size}</span>
				{mayEdit ? (
					<div className={styles.acts} onPointerDown={(event) => event.stopPropagation()}>
						<Menu.Root>
							<Menu.Trigger
								render={
									<IconButton aria-label={`${team.name}'s menu`}>
										<MoreHorizIcon />
									</IconButton>
								}
							/>
							<Menu.Portal>
								<Menu.Positioner align="end">
									<Menu.Popup className={styles.menu}>
										<Menu.Item onClick={() => setNaming(true)}>Rename</Menu.Item>
										<TeamItems menu={Menu} team={team} />
									</Menu.Popup>
								</Menu.Positioner>
							</Menu.Portal>
						</Menu.Root>
					</div>
				) : null}
			</header>
		</div>
	);
}
