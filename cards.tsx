// The cards: an agent's live conversation under a head saying who it is and what it does; a note or another thing of
// the project. Collapsed, or zoomed out, a card says how its agent does instead (`glance.tsx`). A card renders for its
// own box, status and data; its conversation only for its session, and only where it can be read.

import { IconButton, Menu } from "@earendil-works/elanor-react";
import type { SessionId } from "@earendil-works/pi-roam/v1";
import type { ConversationKey } from "@earendil-works/pi-roam/v1/harness";
import { DescriptionIcon, HostedView, LinkIcon, MoreHorizIcon, useKindIcon } from "@earendil-works/pi-roam/v1/web";
import { useMainConversation } from "@earendil-works/pi-roam/v1/web/sessions";
import { SessionComposer, Transcript, TranscriptDock, useMarkRead } from "@earendil-works/pi-roam/v1/web/transcript";
import {
	type MouseEvent,
	memo,
	type PointerEvent,
	type ReactNode,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";
import { type Kind, useCollapsed } from "./collapsed.ts";
import type { Agent, Pin } from "./contract.ts";
import type { Box, Side } from "./geometry.ts";
import glances from "./glance.module.css";
import { CrewFold, Face, Far, Foot, GlanceFeed, Job } from "./glance.tsx";
import { CollapseIcon, ExpandIcon, NotesIcon } from "./icons.tsx";
import styles from "./kurowire.module.css";
import { useDoing, useStill } from "./kurowire.ts";
import { AgentItems, PinItems } from "./menus.tsx";
import { twiceIn } from "./press.ts";
import { ScopeMark, ScopeTag } from "./scope.tsx";
import { type Live, useBox, useCamera, useLive, useNow } from "./stores.ts";

const SIDES: readonly Side[] = ["left", "right", "top", "bottom"];

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
function Shell({
	id,
	box,
	name,
	tone,
	kind,
	leads = false,
	head,
	menu,
	far,
	isFar,
	collapsed,
	shows,
	cover,
	onView,
	children,
	after,
}: {
	readonly id: string;
	readonly box: Box;
	readonly name: string;
	readonly tone: string;
	readonly kind: Kind;
	/** An operator's: it stands out among those it leads. */
	readonly leads?: boolean;
	readonly head: ReactNode;
	readonly menu: ReactNode;
	/** What it says in large, zoomed out. */
	readonly far: ReactNode;
	readonly isFar: boolean;
	readonly collapsed: boolean;
	/** How what it holds stands, and what covers it until it is shown. */
	readonly shows: Live;
	readonly cover: ReactNode;
	/** Told whether it is in view. */
	readonly onView?: (inView: boolean) => void;
	readonly children: ReactNode;
	/** What stands below the card. */
	readonly after?: ReactNode;
}) {
	const { acts, mayEdit, live, now } = useStill();
	const selected = useNow(now, (value) => value.selected.has(id));
	const hinted = useNow(now, (value) => value.hinted.has(id));
	const [inView, setInView] = useState(false);
	const card = useRef<HTMLElement>(null);
	useEffect(() => {
		const element = card.current;
		if (element === null) {
			return;
		}
		const seen = new IntersectionObserver(
			([entry]) => {
				setInView(entry?.isIntersecting === true);
				onView?.(entry?.isIntersecting === true);
			},
			{ root: element.closest("[data-kurowire-stage]"), rootMargin: "240px" },
		);
		seen.observe(element);
		return () => seen.disconnect();
	}, [onView]);
	// A conversation is loaded where it can be read: not in a card collapsed or too far away.
	const reads = inView && !isFar && !collapsed;
	useEffect(() => {
		if (collapsed) {
			live.drop(id);
		} else {
			live.want(id, reads);
		}
	}, [live, id, reads, collapsed]);
	useEffect(() => () => live.drop(id), [live, id]);
	const onDown = (event: PointerEvent) => {
		// A popup of the card's is drawn elsewhere, though React brings its presses here.
		if (!event.currentTarget.contains(event.target as Node)) {
			return;
		}
		if (event.button !== 0 || event.shiftKey || now.value.selected.has(id)) {
			return;
		}
		// A press anywhere in it selects it, without taking the press from what is under it.
		acts.select([id]);
	};
	const drags = {
		onDoubleClick: (event: { readonly currentTarget: Element }) => twiceIn(event.currentTarget) && acts.focus(id),
		onPointerDown: (event: PointerEvent) => acts.grab({ kind: "move", id }, event),
	};
	return (
		<section
			aria-label={name}
			className={styles.card}
			data-collapsed={collapsed ? "" : undefined}
			data-far={isFar ? "" : undefined}
			data-hint={hinted ? "" : undefined}
			data-kind={kind}
			data-kurowire-card={id}
			data-kurowire-name={name}
			data-operator={leads ? "" : undefined}
			data-selected={selected ? "" : undefined}
			data-tone={tone}
			onPointerDownCapture={onDown}
			ref={card}
			style={{ transform: `translate(${box.x}px, ${box.y}px)`, width: box.w, height: box.h }}
		>
			{/* The drag has keys of its own: the arrows. */}
			<header className={styles.head} data-kurowire-head="" {...drags}>
				{head}
				{/* biome-ignore lint/a11y/noStaticElementInteractions: it only keeps presses from the card under it. */}
				{/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: the same. */}
				<div
					className={styles.acts}
					onDoubleClick={(event) => event.stopPropagation()}
					onPointerDown={(event) => event.stopPropagation()}
				>
					<IconButton
						aria-label={collapsed ? `Open ${name}` : `Collapse ${name}`}
						className={styles.collapse}
						data-kurowire-collapse=""
						onClick={() => acts.collapse([id], !collapsed)}
						title={collapsed ? "Open (C)" : "Collapse (C)"}
					>
						{collapsed ? <ExpandIcon /> : <CollapseIcon />}
					</IconButton>
					{menu}
				</div>
			</header>
			{collapsed ? (
				kind === "agent" ? (
					<div className={styles.small} {...drags}>
						{children}
					</div>
				) : null
			) : (
				<>
					{shows === "shown" || isFar ? null : (
						<div className={styles.small} data-cover="" {...drags}>
							{cover}
						</div>
					)}
					<div className={styles.body} data-kurowire-scrolls="" data-shows={shows}>
						{children}
					</div>
				</>
			)}
			{isFar ? (
				<div className={glances.far} {...drags}>
					{far}
				</div>
			) : null}
			{mayEdit ? (
				<>
					<Ports id={id} name={name} />
					{collapsed ? null : (
						<div className={styles.corner} onPointerDown={(event) => acts.grab({ kind: "size", id }, event)} />
					)}
				</>
			) : null}
			{after}
		</section>
	);
}

/** Where an uplink is drawn from: a card's sides. */
export function Ports({ id, name }: { readonly id: string; readonly name: string }) {
	const { acts } = useStill();
	return SIDES.map((side) => (
		<button
			aria-label={`Uplink ${name} from its ${side} side`}
			className={styles.port}
			data-kurowire-port={side}
			key={side}
			onPointerDown={(event) => acts.grab({ kind: "link", id, side }, event)}
			tabIndex={-1}
			title="Drag to add an uplink"
			type="button"
		/>
	));
}

export const AgentCard = memo(function AgentCard({ agent }: { readonly agent: Agent }) {
	const { boxes, camera, live, mayEdit } = useStill();
	const box = useBox(boxes, agent.id);
	const shows = useLive(live, agent.id);
	const isFar = useCamera(camera, ({ far }) => far);
	const collapsed = useCollapsed({ id: agent.id, kind: "agent" });
	const [inView, setInView] = useState(false);
	const does = useDoing(agent.id);
	if (box === undefined) {
		return null;
	}
	const { tone } = does;
	return (
		<>
			{inView && (isFar || collapsed || shows !== "shown") ? <GlanceFeed id={agent.id} /> : null}
			<Shell
				after={<Stubs of={agent.id} sector={agent.sector} />}
				box={box}
				collapsed={collapsed}
				cover={
					<div className={glances.small}>
						<Job agent={agent} working={tone === "working"} />
					</div>
				}
				far={<Far agent={agent} does={does} />}
				head={
					<>
						<Face agent={agent} does={does} open={!collapsed} />
						{collapsed ? null : <CrewFold id={agent.id} />}
					</>
				}
				id={agent.id}
				isFar={isFar}
				kind="agent"
				leads={agent.operator}
				menu={
					mayEdit ? (
						<CardMenu label={`${agent.name}'s menu`}>
							<AgentItems agent={agent} menu={Menu} />
						</CardMenu>
					) : null
				}
				name={agent.name}
				onView={setInView}
				shows={shows}
				tone={tone}
			>
				{collapsed ? (
					<div className={glances.small}>
						<Job agent={agent} working={tone === "working"} />
						<Foot id={agent.id} tone={tone} />
					</div>
				) : shows === "none" ? null : (
					<Conversation id={agent.id} />
				)}
			</Shell>
		</>
	);
});

/** The session's conversation and composer, live. */
export const Conversation = memo(function Conversation({ id }: { readonly id: SessionId }) {
	const { statuses } = useStill();
	const main = useMainConversation(id);
	const { onShown } = useMarkRead(id);
	const shown = useCallback(
		(answeredAt: Parameters<typeof onShown>[0]) => {
			onShown(answeredAt);
			statuses.seen(id);
		},
		[onShown, statuses, id],
	);
	if (main.kind === "loading") {
		return <div className={styles.placeholder} />;
	}
	if (main.kind !== "ready") {
		return <p className={styles.gone}>This session is archived or no longer yours to see.</p>;
	}
	return <Talk id={id} main={main.main} onShown={shown} />;
});

/** A press anywhere in the box one writes in puts the caret there, at the end of what it holds; its buttons keep theirs. */
function writeAt(event: MouseEvent): void {
	const target = event.target as Element;
	const box = target.closest("[data-composer-field]");
	if (event.button !== 0 || box === null || target.closest("button, a, input, [contenteditable]") !== null) {
		return;
	}
	const field = box.querySelector<HTMLElement>("[contenteditable]");
	if (field === null) {
		return;
	}
	// It would take the focus from the field again.
	event.preventDefault();
	field.focus({ preventScroll: true });
	getSelection()?.selectAllChildren(field);
	getSelection()?.collapseToEnd();
}

const Talk = memo(function Talk({
	id,
	main,
	onShown,
}: {
	readonly id: SessionId;
	readonly main: ConversationKey;
	readonly onShown: Parameters<typeof Transcript>[0]["onShown"];
}) {
	return (
		// biome-ignore lint/a11y/noNoninteractiveElementInteractions: the field in it is what takes the keys.
		// biome-ignore lint/a11y/noStaticElementInteractions: the field in it is what takes the keys.
		<div className={styles.talk} onMouseDown={writeAt}>
			<Transcript conversation={main} session={id} {...(onShown === undefined ? {} : { onShown })} />
			<TranscriptDock>
				<SessionComposer conversation={main} session={id} />
			</TranscriptDock>
		</div>
	);
});

export const PinCard = memo(function PinCard({ pin }: { readonly pin: Pin }) {
	const { boxes, camera, live, mayEdit, workspace } = useStill();
	const box = useBox(boxes, pin.id);
	const shows = useLive(live, pin.id);
	const isFar = useCamera(camera, ({ far }) => far);
	const collapsed = useCollapsed({ id: pin.id, kind: "pin" });
	const Icon = useKindIcon()(pin.kind);
	const [piece, setPiece] = useState<readonly string[]>([]);
	if (box === undefined) {
		return null;
	}
	return (
		<Shell
			box={box}
			collapsed={collapsed}
			cover={null}
			far={
				<div className={glances.farPin}>
					<div className={glances.farHead}>
						<span className={glances.farNote}>
							<NotesIcon />
						</span>
						<strong className={glances.farName}>{pin.name}</strong>
					</div>
					<ScopeMark scope={pin.scope} />
				</div>
			}
			head={
				<>
					<span className={styles.pinIcon}>
						{pin.kind === "pi.markdown-documents.document" ? <DescriptionIcon /> : <Icon />}
					</span>
					<strong className={styles.name}>
						<span>{pin.name}</span>
						<ScopeTag pin={pin} />
					</strong>
				</>
			}
			id={pin.id}
			isFar={isFar}
			kind="pin"
			menu={
				mayEdit ? (
					<CardMenu label={`${pin.name}'s menu`}>
						<PinItems menu={Menu} pin={pin} />
					</CardMenu>
				) : null
			}
			name={pin.name}
			shows={shows}
			tone="idle"
		>
			{shows !== "none" && !collapsed ? (
				<div className={styles.hosted}>
					<HostedView onPiece={setPiece} piece={piece} target={{ kind: "thing", workspace, thing: pin.thing }} />
				</div>
			) : null}
		</Shell>
	);
});

const CardMenu = ({ label, children }: { readonly label: string; readonly children: ReactNode }) => (
	<Menu.Root>
		<Menu.Trigger
			render={
				<IconButton aria-label={label} data-kurowire-menu="">
					<MoreHorizIcon />
				</IconButton>
			}
		/>
		<Menu.Portal>
			<Menu.Positioner align="end">
				<Menu.Popup className={styles.menu} data-kurowire-look="">
					{children}
				</Menu.Popup>
			</Menu.Positioner>
		</Menu.Portal>
	</Menu.Root>
);

interface Stub {
	readonly id: string;
	readonly name: string;
	readonly sector: string;
	readonly at: string;
	readonly open: boolean;
	readonly hue: string;
	/** Whether a press on the fold button pointed at would fold it away. */
	readonly hint: boolean;
	/** Folded away with a crew: a small round mark is left of it. */
	readonly folded: boolean;
}

/** Below the card of an agent or a cell, `of`: the agents and cells in other sectors it is linked to, each a way there. */
export function Stubs({ of, sector }: { readonly of: string; readonly sector: string }) {
	const { now, acts } = useStill();
	// In one word while it stays: most agents reach no other sector, and none of them renders for the grid's changes.
	const far = useNow(now, ({ data, hinted, away }) => {
		if (data.sectors.length < 2) {
			return "[]";
		}
		const inside = (id: string) => data.agents.filter(({ cell }) => cell === id).map((agent) => agent.id as string);
		const mine = new Set([of, ...inside(of)]);
		const reached = new Set(data.links.flatMap(({ a, b }) => (mine.has(a) ? [b] : mine.has(b) ? [a] : [])));
		if (reached.size === 0) {
			return "[]";
		}
		const found = [
			...data.agents.filter(({ cell }) => cell === null).map((agent) => ({ ...agent, ids: [agent.id as string] })),
			...data.cells.map((cell) => ({ ...cell, ids: [cell.id, ...inside(cell.id)] })),
		]
			.filter((other) => other.sector !== sector && other.ids.some((id) => reached.has(id)))
			.map(
				(other): Stub => ({
					id: other.id,
					name: other.name,
					sector: other.sector,
					at: data.sectors.find(({ id }) => id === other.sector)?.name ?? "",
					hue: data.sectors.find(({ id }) => id === other.sector)?.hue ?? "blue",
					hint: hinted.has(other.id),
					folded: away.has(other.id),
					open: data.tasks.some(
						({ state, from, to }) =>
							state === "open" &&
							((mine.has(from) && other.ids.includes(to)) || (other.ids.includes(from) && mine.has(to))),
					),
				}),
			);
		return JSON.stringify(found);
	});
	if (far === "[]") {
		return null;
	}
	const stubs = JSON.parse(far) as Stub[];
	const small = stubs.filter(({ folded }) => folded);
	const shown = [...stubs.filter(({ folded }) => !folded).slice(0, 4), ...small.slice(0, 10)];
	const more = stubs.length - shown.length;
	return (
		<div className={styles.stubs}>
			{shown.map((other) => (
				<button
					aria-label={`Go to ${other.name} in ${other.at}`}
					className={styles.stub}
					data-folded={other.folded ? "" : undefined}
					data-hint={other.hint ? "" : undefined}
					data-hue={other.hue}
					data-kurowire-stub={other.name}
					data-open={other.open ? "" : undefined}
					key={other.id}
					onClick={() => acts.show(other.sector, other.id)}
					onPointerDown={(event) => event.stopPropagation()}
					title={other.folded ? `${other.name}, in ${other.at}` : `Go to ${other.name}`}
					type="button"
				>
					{other.folded ? (
						other.name.slice(0, 1).toUpperCase()
					) : (
						<>
							<LinkIcon />
							{other.name}
							<span>{other.at}</span>
						</>
					)}
				</button>
			))}
			{more > 0 ? <span className={styles.stub}>+{more}</span> : null}
		</div>
	);
}

export const StatusDot = ({ tone }: { readonly tone: string }) => (
	<span aria-hidden="true" className={styles.dot} data-tone={tone} />
);
