// The foot of a cell: what its work cost and took, the notes all of it reads, and what can be given to it.

import { IconButton, Menu } from "@earendil-works/elanor-react";
import type { SessionId } from "@earendil-works/pi-roam/v1";
import { AddIcon, CheckIcon, DescriptionIcon, ForumIcon } from "@earendil-works/pi-roam/v1/web";
import type { PointerEvent } from "react";
import { Since } from "../clock.tsx";
import { Money } from "../glance/foot.tsx";
import { useSpent } from "../glance/spent.ts";
import { AgentIcon, NotesIcon } from "../icons.tsx";
import shared from "../kurowire.module.css";
import { useStill } from "../kurowire.ts";
import type { Cell, Pin } from "../shapes.ts";
import { useNow } from "../stores/now.ts";
import { lasted, SECOND } from "../time.ts";
import styles from "./cells.module.css";

/** The most notes there is room for. */
const NOTES = 2;

export function Foot({
	cell,
	ids,
	notes,
	running,
	onGrab,
}: {
	readonly cell: Cell;
	readonly ids: readonly SessionId[];
	readonly notes: readonly Pin[];
	readonly running: readonly SessionId[];
	readonly onGrab: (event: PointerEvent) => void;
}) {
	const { acts, mayEdit } = useStill();
	const { cost, began, ended } = useSpent(ids, running);
	return (
		<footer className={styles.foot} data-kurowire-cell-foot="" onPointerDown={onGrab}>
			<span className={styles.spent}>
				<Money dollars={cost} />
				<span className={styles.time}>
					{began > 0 && ended === 0 ? <Since since={began} /> : null}
					{began > 0 && ended > 0 ? lasted(Math.max(SECOND, ended - began)) : null}
				</span>
			</span>
			{notes.slice(0, NOTES).map((pin) => (
				<button
					className={styles.note}
					data-kurowire-cell-note={pin.name}
					key={pin.id}
					onClick={() => acts.show(pin.sector, pin.id)}
					onPointerDown={(event) => event.stopPropagation()}
					title={`${pin.name}: all of ${cell.name} reads and edits it`}
					type="button"
				>
					<DescriptionIcon />
					<span>{pin.name}</span>
				</button>
			))}
			{notes.length > NOTES ? <span className={styles.more}>+{notes.length - NOTES}</span> : null}
			{mayEdit ? <Tools cell={cell} ids={ids} notes={notes} /> : null}
		</footer>
	);
}

/** What can be given to a cell: another agent, a note, something to do. */
function Tools({
	cell,
	ids,
	notes,
}: {
	readonly cell: Cell;
	readonly ids: readonly SessionId[];
	readonly notes: readonly Pin[];
}) {
	const { acts } = useStill();
	return (
		<div className={styles.tools} onPointerDown={(event) => event.stopPropagation()}>
			<IconButton
				aria-label={`Spawn an agent in ${cell.name}`}
				data-kurowire-cell-add=""
				onClick={() => acts.open({ kind: "agent", cell: cell.id })}
				title="Spawn an agent in it"
			>
				<AgentIcon />
			</IconButton>
			<NotesMenu cell={cell} notes={notes} />
			<IconButton
				aria-label={`Give ${cell.name} something to do`}
				data-kurowire-cell-write=""
				disabled={ids.length === 0}
				onClick={() => acts.open({ kind: "write", ids, cell: cell.id })}
				title="Give it something to do"
			>
				<ForumIcon />
			</IconButton>
		</div>
	);
}

/** Which notes of the sector the whole cell reads: a press gives it one, or takes it. */
function NotesMenu({ cell, notes }: { readonly cell: Cell; readonly notes: readonly Pin[] }) {
	const { acts, now } = useStill();
	const here = useNow(now, ({ data }) => data.pins);
	const all = here.filter((pin) => pin.sector === cell.sector);
	return (
		<Menu.Root>
			<Menu.Trigger
				render={
					<IconButton
						aria-label={`Notes for ${cell.name}`}
						data-kurowire-cell-notes=""
						title="Notes it reads and edits"
					>
						<NotesIcon />
					</IconButton>
				}
			/>
			<Menu.Portal>
				<Menu.Positioner align="end">
					<Menu.Popup className={shared.menu} data-kurowire-look="">
						{all.length === 0 ? null : (
							<Menu.Group>
								<Menu.GroupLabel>All of it reads and edits</Menu.GroupLabel>
								{all.map((pin) => {
									const given = notes.includes(pin);
									return (
										<Menu.Item
											icon={given ? <CheckIcon /> : <DescriptionIcon />}
											key={pin.id}
											onClick={() => (given ? acts.unlink(pin.id, cell.id) : acts.link(pin.id, cell.id))}
										>
											{pin.name}
										</Menu.Item>
									);
								})}
							</Menu.Group>
						)}
						<Menu.Item icon={<AddIcon />} onClick={() => acts.open({ kind: "note", linkTo: cell.id })}>
							New note for it…
						</Menu.Item>
					</Menu.Popup>
				</Menu.Positioner>
			</Menu.Portal>
		</Menu.Root>
	);
}
