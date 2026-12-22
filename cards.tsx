// The cards: an agent's live conversation under a head saying who it is and what it does; a note or another thing of
// the project. Zoomed out, a card says the same in large. A card renders for its own box, status and data; its
// conversation only for its session.

import { IconButton, Menu } from "@earendil-works/elanor-react";
import type { SessionId } from "@earendil-works/pi-roam/v1";
import type { ConversationKey } from "@earendil-works/pi-roam/v1/harness";
import { DescriptionIcon, HostedView, LinkIcon, MoreHorizIcon, useKindIcon } from "@earendil-works/pi-roam/v1/web";
import { useMainConversation } from "@earendil-works/pi-roam/v1/web/sessions";
import { SessionComposer, Transcript, TranscriptDock, useMarkRead } from "@earendil-works/pi-roam/v1/web/transcript";
import { memo, type PointerEvent, type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { joined } from "./board.ts";
import type { Agent, Pin } from "./contract.ts";
import type { Box, Side } from "./geometry.ts";
import styles from "./kurowire.module.css";
import { doing, type Kurowire, useKurowire } from "./kurowire.ts";
import { AgentItems, PinItems } from "./menus.tsx";
import { twiceIn } from "./press.ts";
import { useBox, useCamera, useIsLive, useStatus } from "./stores.ts";

const SIDES: readonly Side[] = ["left", "right", "top", "bottom"];

/** Below this zoom a card's text can't be read: it says who it is in large instead. */
export const FAR = 0.5;

function Shell({
	id,
	box,
	name,
	tone,
	kind,
	head,
	far,
	children,
	after,
}: {
	readonly id: string;
	readonly box: Box;
	readonly name: string;
	readonly tone: string;
	readonly kind: "agent" | "pin";
	readonly head: ReactNode;
	/** What it says in large, zoomed out. */
	readonly far: ReactNode;
	readonly children: ReactNode;
	/** What stands below the card. */
	readonly after?: ReactNode;
}) {
	const { acts, selected, mayEdit, live, camera } = useKurowire();
	const isFar = useCamera(camera, ({ value }) => value.zoom < FAR);
	const card = useRef<HTMLElement>(null);
	useEffect(() => {
		const element = card.current;
		if (element === null) return;
		const root = element.closest("[data-kurowire-stage]");
		const seen = new IntersectionObserver(([entry]) => live.show(id, entry?.isIntersecting === true), {
			root,
			rootMargin: "240px",
		});
		seen.observe(element);
		return () => {
			seen.disconnect();
			live.show(id, false);
		};
	}, [id, live]);
	const onDown = (event: PointerEvent) => {
		// A popup of the card's is drawn elsewhere, though React brings its presses here.
		if (!event.currentTarget.contains(event.target as Node)) return;
		if (event.button !== 0 || event.shiftKey || selected.has(id)) return;
		// A press anywhere in it selects it, without taking the press from what is under it.
		acts.select([id]);
	};
	return (
		<section
			aria-label={name}
			className={styles.card}
			data-far={isFar ? "" : undefined}
			data-kind={kind}
			data-kurowire-card={id}
			data-kurowire-name={name}
			data-selected={selected.has(id) ? "" : undefined}
			data-tone={tone}
			onPointerDownCapture={onDown}
			ref={card}
			style={{ transform: `translate(${box.x}px, ${box.y}px)`, width: box.w, height: box.h }}
		>
			{/* biome-ignore lint/a11y/noStaticElementInteractions: the drag has keys of its own (the arrows). */}
			<header
				className={styles.head}
				data-kurowire-head=""
				onDoubleClick={(event) => twiceIn(event.currentTarget) && acts.focus(id)}
				onPointerDown={(event) => acts.grab({ kind: "move", id }, event)}
			>
				{head}
			</header>
			<div className={styles.body} data-kurowire-scrolls="" inert={isFar}>
				{children}
			</div>
			{isFar ? (
				// biome-ignore lint/a11y/noStaticElementInteractions: the same drag as the head's.
				<div
					className={styles.far}
					onDoubleClick={(event) => twiceIn(event.currentTarget) && acts.focus(id)}
					onPointerDown={(event) => acts.grab({ kind: "move", id }, event)}
				>
					{far}
				</div>
			) : null}
			{mayEdit ? (
				<>
					{SIDES.map((side) => (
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
					))}
					<div className={styles.corner} onPointerDown={(event) => acts.grab({ kind: "size", id }, event)} />
				</>
			) : null}
			{after}
		</section>
	);
}

export const AgentCard = memo(function AgentCard({ agent }: { readonly agent: Agent }) {
	const kurowire = useKurowire();
	const { boxes, statuses, live, mayEdit } = kurowire;
	const box = useBox(boxes, agent.id);
	const status = useStatus(statuses, agent.id);
	const isLive = useIsLive(live, agent.id);
	if (box === undefined) return null;
	const { tone, words } = doing(kurowire, agent.id);
	// Said once: an agent named for its role needs no second word for it.
	const role = agent.name.toLowerCase().startsWith(agent.role.toLowerCase()) ? "" : agent.role;
	const badge = agent.operator && ![agent.name, role].some((each) => /\boperator\b/i.test(each));
	const last = kurowire.data.tasks.find((task) => task.to === agent.id && task.state === "done");
	return (
		<Shell
			after={<Stubs agent={agent} kurowire={kurowire} />}
			box={box}
			far={
				<>
					<strong className={styles.farName}>{agent.name}</strong>
					{role === "" ? null : <span className={styles.farRole}>{role}</span>}
					<span className={styles.farWords} data-tone={tone}>
						{words}
					</span>
					{tone === "idle" && last !== undefined ? <p className={styles.farLast}>{last.title}</p> : null}
				</>
			}
			head={
				<>
					<StatusDot tone={tone} />
					<div className={styles.who}>
						<strong className={styles.name}>
							{agent.name}
							{badge ? <span className={styles.operator}>Operator</span> : null}
						</strong>
						<span className={styles.line} title={words}>
							{role === "" ? null : <span>{role}</span>}
							<span className={styles.words} data-tone={tone}>
								{words}
								{tone === "working" ? <Elapsed since={status.since} /> : null}
							</span>
						</span>
					</div>
					{mayEdit ? (
						<CardMenu label={`${agent.name}'s menu`}>
							<AgentItems agent={agent} menu={Menu} />
						</CardMenu>
					) : null}
				</>
			}
			id={agent.id}
			kind="agent"
			name={agent.name}
			tone={tone}
		>
			{isLive ? <Conversation id={agent.id} /> : <div className={styles.placeholder} />}
		</Shell>
	);
});

/** The session's conversation and composer, live. */
const Conversation = memo(function Conversation({ id }: { readonly id: SessionId }) {
	const { statuses } = useKurowire();
	const main = useMainConversation(id);
	const { onShown } = useMarkRead(id);
	const shown = useCallback(
		(answeredAt: Parameters<typeof onShown>[0]) => {
			onShown(answeredAt);
			statuses.seen(id);
		},
		[onShown, statuses, id],
	);
	if (main.kind === "loading") return <div className={styles.placeholder} />;
	if (main.kind !== "ready") return <p className={styles.gone}>This session is archived or no longer yours to see.</p>;
	return <Talk id={id} main={main.main} onShown={shown} />;
});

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
		<>
			<Transcript conversation={main} session={id} {...(onShown === undefined ? {} : { onShown })} />
			<TranscriptDock>
				<SessionComposer conversation={main} session={id} />
			</TranscriptDock>
		</>
	);
});

export const PinCard = memo(function PinCard({ pin }: { readonly pin: Pin }) {
	const { boxes, live, mayEdit, workspace } = useKurowire();
	const box = useBox(boxes, pin.id);
	const isLive = useIsLive(live, pin.id);
	const Icon = useKindIcon()(pin.kind);
	const [piece, setPiece] = useState<readonly string[]>([]);
	if (box === undefined) return null;
	return (
		<Shell
			box={box}
			far={
				<>
					<strong className={styles.farName}>{pin.name}</strong>
					<span className={styles.farRole}>Note</span>
				</>
			}
			head={
				<>
					<span className={styles.pinIcon}>
						{pin.kind === "pi.markdown-documents.document" ? <DescriptionIcon /> : <Icon />}
					</span>
					<strong className={styles.name}>{pin.name}</strong>
					{mayEdit ? (
						<CardMenu label={`${pin.name}'s menu`}>
							<PinItems menu={Menu} pin={pin} />
						</CardMenu>
					) : null}
				</>
			}
			id={pin.id}
			kind="pin"
			name={pin.name}
			tone="idle"
		>
			{isLive ? (
				<div className={styles.hosted}>
					<HostedView onPiece={setPiece} piece={piece} target={{ kind: "thing", workspace, thing: pin.thing }} />
				</div>
			) : null}
		</Shell>
	);
});

function CardMenu({ label, children }: { readonly label: string; readonly children: ReactNode }) {
	return (
		// Its press is its own: it neither moves the card nor leaves the menu's.
		// biome-ignore lint/a11y/noStaticElementInteractions: it only keeps presses from the card under it.
		<div
			className={styles.acts}
			onDoubleClick={(event) => event.stopPropagation()}
			onPointerDown={(event) => event.stopPropagation()}
		>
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
		</div>
	);
}

/** Below a card: the agents in other sectors it is linked to, each a way there. */
function Stubs({ agent, kurowire }: { readonly agent: Agent; readonly kurowire: Kurowire }) {
	const { data, acts } = kurowire;
	const far = data.agents.filter(
		(other) => other.sector !== agent.sector && joined({ ...data } as never, agent.id, other.id),
	);
	if (far.length === 0) return null;
	return (
		<div className={styles.stubs}>
			{far.slice(0, 4).map((other) => {
				const open = data.tasks.some(
					(task) =>
						task.state === "open" &&
						((task.from === agent.id && task.to === other.id) ||
							(task.from === other.id && task.to === agent.id)),
				);
				return (
					<button
						className={styles.stub}
						data-open={open ? "" : undefined}
						data-kurowire-stub={other.name}
						key={other.id}
						onClick={() => acts.show(other.sector, other.id)}
						onPointerDown={(event) => event.stopPropagation()}
						title={`Go to ${other.name}`}
						type="button"
					>
						<LinkIcon />
						{other.name}
						<span>{data.sectors.find((sector) => sector.id === other.sector)?.name}</span>
					</button>
				);
			})}
			{far.length > 4 ? <span className={styles.stub}>+{far.length - 4}</span> : null}
		</div>
	);
}

export const StatusDot = ({ tone }: { readonly tone: string }) => (
	<span aria-hidden="true" className={styles.dot} data-tone={tone} />
);

/** How long something goes on, by the minute; seconds in its first. */
export function Elapsed({ since }: { readonly since: number }) {
	const [now, setNow] = useState(() => Date.now());
	useEffect(() => {
		const timer = setInterval(() => setNow(Date.now()), 1_000);
		return () => clearInterval(timer);
	}, []);
	if (since === 0) return null;
	const seconds = Math.max(0, Math.round((now - since) / 1_000));
	const words =
		seconds < 60
			? `${seconds}s`
			: seconds < 3_600
				? `${Math.floor(seconds / 60)}m`
				: `${Math.floor(seconds / 3_600)}h ${Math.floor((seconds % 3_600) / 60)}m`;
	return <span className={styles.elapsed}>{words}</span>;
}
