// A cell: agents who all reach each other and can be given a task as one, so one card. A row for each, strung along a line that sparks when they talk; what the
// cell is for, the notes it reads, and what all of it does and costs as one. A press on a row opens that agent's
// conversation in the cell, beside the rows. Its agents have no cards of their own: pulled out of it, one gets its own.

import { Button, IconButton, Menu } from "@earendil-works/elanor-react";
import type { SessionId } from "@earendil-works/pi-roam/v1";
import {
	AddIcon,
	CheckIcon,
	CloseIcon,
	DescriptionIcon,
	ForumIcon,
	MoreHorizIcon,
	OpenInFullIcon,
} from "@earendil-works/pi-roam/v1/web";
import {
	type CSSProperties,
	memo,
	type PointerEvent,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
	useSyncExternalStore,
} from "react";
import { Conversation, Ports, Stubs } from "./cards.tsx";
import styles from "./cells.module.css";
import { Since } from "./clock.tsx";
import { onCollapse, readIn } from "./collapsed.ts";
import type { Agent, Cell, Pin, Traffic } from "./contract.ts";
import {
	FaceOf,
	GlanceFeed,
	Job,
	JobTime,
	MakerOf,
	Money,
	PillView,
	pillOf,
	RoleTag,
	StatusPill,
	useGlimpse,
	useJob,
	useSpent,
} from "./glance.tsx";
import { lasted } from "./glimpses.ts";
import { AgentIcon, CellIcon, NotesIcon } from "./icons.tsx";
import grid from "./kurowire.module.css";
import { type Doing, doing, useDoing, useStill } from "./kurowire.ts";
import { AgentItems, CellItems } from "./menus.tsx";
import { twiceIn } from "./press.ts";
import { useBox, useCamera, useLive, useNow } from "./stores.ts";
import { sure } from "./sure.ts";

export interface CellView {
	readonly cell: Cell;
	readonly members: readonly Agent[];
	readonly notes: readonly Pin[];
}

const sameList = <T,>(a: readonly T[], b: readonly T[]) =>
	a.length === b.length && a.every((each, at) => each === b[at]);

/** What most asks for a look comes first: it is how the cell does. */
const URGENCY: readonly Doing["tone"][] = ["needs", "failed", "working", "waiting", "answered", "stopped", "idle"];

/** How a cell does as one: its most urgent agent's tone, and how many run. */
function useCellDoing(ids: readonly string[]): {
	readonly tone: Doing["tone"];
	readonly running: readonly SessionId[];
	readonly answered: boolean;
} {
	const { now, statuses } = useStill();
	const key = ids.join();
	const subscribe = useCallback(
		(listener: () => void) => {
			const stops = [now.subscribe(listener), statuses.subscribe(listener)];
			return () => {
				for (const stop of stops) {
					stop();
				}
			};
		},
		[now, statuses],
	);
	const said = useSyncExternalStore(subscribe, () => {
		const all = key.split(",").filter(Boolean);
		const tones = all.map((id) => doing({ data: now.value.data, statuses }, id).tone);
		const tone = URGENCY.find((each) => tones.includes(each)) ?? "idle";
		const answered = all.some((id) => statuses.of(id).answeredAt > 0);
		return `${tone} ${answered ? 1 : 0} ${all.filter((_, at) => tones[at] === "working").join()}`;
	});
	return useMemo(() => {
		const [tone, answered, running] = said.split(" ") as [Doing["tone"], string, string];
		return { tone, answered: answered === "1", running: running.split(",").filter(Boolean) as SessionId[] };
	}, [said]);
}

/** How many of its agents a cell shows from afar. */
const FACES = 5;
/** How long a word between two of them is seen to go. */
const SPARK_MS = 1500;

/** What goes between agents of the cell now, each for a moment. */
function useSparks(ids: readonly string[]): readonly Traffic[] {
	const { now } = useStill();
	const key = ids.join();
	const traffic = useNow(now, ({ data }) => data.traffic);
	const seen = useRef<Set<string>>(undefined);
	seen.current ??= new Set(traffic.map(({ id }) => id));
	const [sparks, setSparks] = useState<readonly Traffic[]>([]);
	useEffect(() => {
		const known = sure(seen.current);
		const mine = new Set(key.split(","));
		const fresh = traffic.filter(({ id }) => !known.has(id));
		for (const { id } of fresh) {
			known.add(id);
		}
		const within = fresh.filter(({ from, to }) => mine.has(from) && mine.has(to));
		if (within.length === 0) {
			return;
		}
		setSparks((all) => [...all, ...within]);
		setTimeout(() => setSparks((all) => all.filter((spark) => !within.includes(spark))), SPARK_MS);
	}, [traffic, key]);
	return sparks;
}

export const CellCard = memo(
	// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
	function CellCard({
		cell,
		members,
		notes,
		target,
	}: CellView & {
		/** What a drag is over: an agent would join it, an uplink end at it. */
		readonly target: boolean;
	}) {
		const { acts, boxes, camera, mayEdit, now } = useStill();
		const box = useBox(boxes, cell.id);
		const isFar = useCamera(camera, ({ far }) => far);
		const selected = useNow(now, (value) => value.selected.has(cell.id));
		const hinted = useNow(now, (value) => value.hinted.has(cell.id));
		const lead = useNow(now, ({ data }) => data.agents.find(({ id }) => id === cell.spawner)?.name ?? "");
		const ids = useMemo(() => members.map(({ id }) => id), [members]);
		const { tone, running, answered } = useCellDoing(ids);
		const { cost, began, ended } = useSpent(ids, running);
		const sparks = useSparks(ids);
		const reads = useSyncExternalStore(onCollapse, () => readIn(cell.id));
		const reading = members.find(({ id }) => id === reads);
		const [inView, setInView] = useState(false);
		const [naming, setNaming] = useState(false);
		const element = useRef<HTMLElement>(null);
		const there = box !== undefined;
		useEffect(() => {
			if (element.current === null || !there) {
				return;
			}
			const seen = new IntersectionObserver(([entry]) => setInView(entry?.isIntersecting === true), {
				root: element.current.closest("[data-kurowire-stage]"),
				rootMargin: "240px",
			});
			seen.observe(element.current);
			return () => seen.disconnect();
		}, [there]);
		if (box === undefined) {
			return null;
		}
		const pill = {
			...pillOf(tone, answered),
			...(running.length > 0 && tone === "working" && members.length > 1
				? { word: `${running.length} running` }
				: {}),
		};
		const count = members.length === 1 ? "1 agent" : `${members.length} agents`;
		const drags = { onPointerDown: (event: PointerEvent) => acts.grab({ kind: "move", id: cell.id }, event) };
		const onDown = (event: PointerEvent) => {
			if (!event.currentTarget.contains(event.target as Node) || event.button !== 0 || event.shiftKey) {
				return;
			}
			const row = (event.target as Element).closest<HTMLElement>("[data-kurowire-member-id]")?.dataset
				.kurowireMemberId;
			const id = row ?? ((event.target as Element).closest("[data-kurowire-card]") === null ? cell.id : reading?.id);
			if (id !== undefined && !now.value.selected.has(id)) {
				acts.select([id]);
			}
		};
		return (
			<section
				aria-label={`${cell.name}, a cell of ${count}`}
				className={styles.cell}
				data-empty={members.length === 0 ? "" : undefined}
				data-far={isFar ? "" : undefined}
				data-hint={hinted ? "" : undefined}
				data-hue={cell.hue}
				data-kurowire-cell={cell.id}
				data-kurowire-cell-name={cell.name}
				data-reads={reading === undefined ? undefined : ""}
				data-selected={selected ? "" : undefined}
				data-target={target ? "" : undefined}
				data-tone={tone}
				onPointerDownCapture={onDown}
				ref={element}
				style={{ transform: `translate(${box.x}px, ${box.y}px)`, width: box.w, height: box.h }}
			>
				{inView ? members.map(({ id }) => <GlanceFeed id={id} key={id} />) : null}
				<span aria-hidden="true" className={styles.membrane} />
				<div className={styles.body} inert={isFar}>
					<header className={styles.head} data-kurowire-cell-head="" {...drags}>
						<span aria-hidden="true" className={styles.mark}>
							<CellIcon />
						</span>
						<div className={styles.who}>
							{naming ? (
								<Rename cell={cell} onDone={() => setNaming(false)} />
							) : (
								<button
									className={styles.name}
									disabled={!mayEdit}
									onDoubleClick={(event) => twiceIn(event.currentTarget) && setNaming(true)}
									title={mayEdit ? "Double-click to rename" : undefined}
									type="button"
								>
									{cell.name}
								</button>
							)}
							<span className={styles.under}>
								{count}
								{lead === "" ? "" : ` · led by ${lead}`}
							</span>
						</div>
						{members.length === 0 ? null : (
							<PillView
								fresh={tone === "answered"}
								pill={pill}
								title={`${cell.name}: ${pill.word.toLowerCase()}`}
							/>
						)}
						{mayEdit ? (
							<div className={styles.acts} onPointerDown={(event) => event.stopPropagation()}>
								<Menu.Root>
									<Menu.Trigger
										render={
											<IconButton aria-label={`${cell.name}'s menu`} data-kurowire-cell-menu="">
												<MoreHorizIcon />
											</IconButton>
										}
									/>
									<Menu.Portal>
										<Menu.Positioner align="end">
											<Menu.Popup className={grid.menu} data-kurowire-look="">
												<CellItems cell={cell} menu={Menu} />
											</Menu.Popup>
										</Menu.Positioner>
									</Menu.Portal>
								</Menu.Root>
							</div>
						) : null}
					</header>
					{cell.goal === "" ? null : (
						<p className={styles.goal} data-kurowire-goal="" title={cell.goal} {...drags}>
							<span>{cell.goal}</span>
						</p>
					)}
					{members.length === 0 ? (
						<div className={styles.nobody} {...drags}>
							<span>{mayEdit ? "Drop agents here, or" : "Nobody is in it yet"}</span>
							{mayEdit ? (
								<Button
									data-kurowire-spawn-in={cell.name}
									data-kurowire-solid=""
									density="compact"
									hierarchy="secondary"
									iconStart={<AddIcon />}
									onClick={() => acts.open({ kind: "agent", cell: cell.id })}
								>
									Spawn one
								</Button>
							) : null}
						</div>
					) : (
						<ul className={styles.rows}>
							{sparks.map(({ id, from, to }) => (
								<i
									aria-hidden="true"
									className={styles.spark}
									data-kurowire-spark=""
									key={id}
									style={
										{
											"--from": ids.indexOf(from as SessionId),
											"--to": ids.indexOf(to as SessionId),
										} as CSSProperties
									}
								/>
							))}
							{members.map((agent) => (
								<Row
									agent={agent}
									cell={cell.id}
									key={agent.id}
									reading={agent.id === reading?.id}
									talks={sparks.some(({ from, to }) => from === agent.id || to === agent.id)}
								/>
							))}
						</ul>
					)}
					<footer className={styles.foot} data-kurowire-cell-foot="" {...drags}>
						<span className={styles.spent}>
							<Money dollars={cost} />
							<span className={styles.time}>
								{began === 0 ? null : ended === 0 ? (
									<Since since={began} />
								) : (
									lasted(Math.max(1000, ended - began))
								)}
							</span>
						</span>
						{notes.slice(0, 2).map((pin) => (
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
						{notes.length > 2 ? <span className={styles.more}>+{notes.length - 2}</span> : null}
						{mayEdit ? (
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
									disabled={members.length === 0}
									onClick={() => acts.open({ kind: "write", ids, cell: cell.id })}
									title="Give it something to do"
								>
									<ForumIcon />
								</IconButton>
							</div>
						) : null}
					</footer>
				</div>
				{reading === undefined ? null : (
					<Reader agent={reading} cell={cell.id} isFar={isFar} reads={inView && !isFar} />
				)}
				{isFar ? (
					<div className={styles.far} {...drags}>
						<div className={styles.farIn}>
							<span aria-hidden="true" className={styles.mark}>
								<CellIcon />
							</span>
							<div className={styles.farWho}>
								<strong>{cell.name}</strong>
								<span>{count}</span>
							</div>
							{members.length === 0 ? null : (
								<PillView fresh={tone === "answered"} pill={pill} title={pill.word} />
							)}
							{members.length === 0 ? null : (
								<div className={styles.faces}>
									{members.slice(0, members.length > FACES ? FACES - 1 : FACES).map((agent) => (
										<FarFace agent={agent} key={agent.id} />
									))}
									{members.length > FACES ? <span>+{members.length - FACES + 1}</span> : null}
								</div>
							)}
						</div>
					</div>
				) : null}
				{mayEdit ? <Ports id={cell.id} name={cell.name} /> : null}
				<Stubs of={cell.id} sector={cell.sector} />
			</section>
		);
	},
	(before, after) =>
		before.cell === after.cell &&
		before.target === after.target &&
		sameList(before.members, after.members) &&
		sameList(before.notes, after.notes),
);

/** One agent of the cell: who, on what, how it does. A press opens its conversation beside the rows. */
const Row = memo(function Row({
	agent,
	cell,
	reading,
	talks,
}: {
	readonly agent: Agent;
	readonly cell: string;
	readonly reading: boolean;
	readonly talks: boolean;
}) {
	const { acts, mayEdit, now } = useStill();
	const selected = useNow(now, (value) => value.selected.has(agent.id));
	const does = useDoing(agent.id);
	const glimpse = useGlimpse(agent.id);
	const job = useJob(agent);
	return (
		<li
			className={styles.row}
			data-kurowire-member={agent.name}
			data-kurowire-member-id={agent.id}
			data-reading={reading ? "" : undefined}
			data-selected={selected ? "" : undefined}
			data-talks={talks ? "" : undefined}
			data-tone={does.tone}
		>
			<button
				aria-expanded={reading}
				className={styles.press}
				onClick={() => acts.read(cell, reading ? undefined : agent.id)}
				onDoubleClick={(event) => twiceIn(event.currentTarget) && acts.focus(agent.id)}
				onPointerDown={(event) => acts.grab({ kind: "pull", id: agent.id }, event)}
				title={[agent.role, job].filter((each) => each !== "").join(": ")}
				type="button"
			>
				<span className={styles.face}>
					<FaceOf id={agent.id} tone={does.tone} />
				</span>
				<span className={styles.words}>
					<span className={styles.called}>
						<strong>{agent.name}</strong>
						<MakerOf id={agent.id} />
						<RoleTag agent={agent} />
					</span>
					<span className={styles.job} data-none={job === "" ? "" : undefined}>
						{job || "No task yet"}
					</span>
				</span>
				<JobTime id={agent.id} tone={does.tone} />
				<StatusPill brief={true} does={does} id={agent.id} now={glimpse.now} />
			</button>
			{mayEdit ? (
				<div className={styles.acts} onPointerDown={(event) => event.stopPropagation()}>
					<Menu.Root>
						<Menu.Trigger
							render={
								<IconButton aria-label={`${agent.name}'s menu`} data-kurowire-menu="">
									<MoreHorizIcon />
								</IconButton>
							}
						/>
						<Menu.Portal>
							<Menu.Positioner align="end">
								<Menu.Popup className={grid.menu} data-kurowire-look="">
									<AgentItems agent={agent} menu={Menu} />
								</Menu.Popup>
							</Menu.Positioner>
						</Menu.Portal>
					</Menu.Root>
				</div>
			) : null}
		</li>
	);
});

/** The conversation of the agent opened in the cell, beside the rows. */
const Reader = memo(function Reader({
	agent,
	cell,
	isFar,
	reads,
}: {
	readonly agent: Agent;
	readonly cell: string;
	readonly isFar: boolean;
	readonly reads: boolean;
}) {
	const { acts, live } = useStill();
	const shows = useLive(live, agent.id);
	const does = useDoing(agent.id);
	useEffect(() => live.want(agent.id, reads), [live, agent.id, reads]);
	useEffect(() => () => live.drop(agent.id), [live, agent.id]);
	return (
		<div
			className={styles.reader}
			data-far={isFar ? "" : undefined}
			data-kurowire-card={agent.id}
			data-kurowire-name={agent.name}
			data-kurowire-reader=""
		>
			<header className={styles.readerHead}>
				<strong>{agent.name}</strong>
				<RoleTag agent={agent} />
				<i />
				<IconButton
					aria-label={`Open ${agent.name} large`}
					onClick={() => acts.focus(agent.id)}
					title="Open large (F)"
				>
					<OpenInFullIcon />
				</IconButton>
				<IconButton
					aria-label={`Close ${agent.name}'s conversation`}
					data-kurowire-reader-close=""
					onClick={() => acts.read(cell, undefined)}
					title="Close"
				>
					<CloseIcon />
				</IconButton>
			</header>
			{shows === "shown" || isFar ? null : (
				<div className={styles.coming}>
					<Job agent={agent} working={does.tone === "working"} />
				</div>
			)}
			<div className={grid.body} data-kurowire-scrolls="" data-shows={shows}>
				{shows === "none" ? null : <Conversation id={agent.id} />}
			</div>
		</div>
	);
});

const FarFace = memo(function FarFace({ agent }: { readonly agent: Agent }) {
	const { tone } = useDoing(agent.id);
	return (
		<span className={styles.farFace} title={agent.name}>
			<FaceOf id={agent.id} tone={tone} />
		</span>
	);
});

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
					<Menu.Popup className={grid.menu} data-kurowire-look="">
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

function Rename({ cell, onDone }: { readonly cell: Cell; readonly onDone: () => void }) {
	const { acts } = useStill();
	return (
		<input
			// biome-ignore lint/a11y/noAutofocus: the person asked to rename it.
			autoFocus={true}
			className={styles.rename}
			defaultValue={cell.name}
			maxLength={60}
			onBlur={(event) => {
				onDone();
				const name = event.target.value.trim();
				if (name !== "" && name !== cell.name) {
					void acts.run((edit, ctx) => edit.updateCell({ id: cell.id, name }, ctx));
				}
			}}
			onKeyDown={(event) => {
				event.stopPropagation();
				if (event.key === "Enter") {
					event.currentTarget.blur();
				}
				if (event.key === "Escape") {
					onDone();
				}
			}}
			onPointerDown={(event) => event.stopPropagation()}
		/>
	);
}
