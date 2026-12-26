// What every card is made of: a head to drag it by, what it holds, and what it says instead while that can't be read.

import { IconButton } from "@earendil-works/elanor-react";
import { type MouseEvent, type PointerEvent, type ReactNode, useEffect, useRef } from "react";
import type { Kind } from "../collapsed.ts";
import type { Box } from "../geometry.ts";
import glances from "../glance/glance.module.css";
import { CollapseIcon, ExpandIcon } from "../icons.tsx";
import { useStill } from "../kurowire.ts";
import { useInView } from "../parts/in-view.ts";
import { twiceIn } from "../press.ts";
import type { Live } from "../stores/live.ts";
import { useNow } from "../stores/now.ts";
import styles from "./cards.module.css";
import { Ports } from "./ports.tsx";

interface Drags {
	readonly onDoubleClick: (event: MouseEvent<HTMLElement>) => void;
	readonly onPointerDown: (event: PointerEvent<HTMLElement>) => void;
}

/** How a card is seen: collapsed by the person, or too far away to read. */
interface Seen {
	readonly isFar: boolean;
	readonly collapsed: boolean;
	/** How what it holds stands, and what covers it until it is shown. */
	readonly shows: Live;
	readonly cover: ReactNode;
}

export function Shell({
	id,
	box,
	name,
	tone,
	kind,
	leads = false,
	head,
	menu,
	far,
	feed,
	children,
	after,
	...seen
}: Seen & {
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
	/** What reads what the card says in a glance: there while it says that. */
	readonly feed?: ReactNode;
	readonly children: ReactNode;
	/** What stands below the card. */
	readonly after?: ReactNode;
}) {
	const { acts, mayEdit, now } = useStill();
	const { isFar, collapsed, shows } = seen;
	const selected = useNow(now, (value) => value.selected.has(id));
	const hinted = useNow(now, (value) => value.hinted.has(id));
	const card = useRef<HTMLElement>(null);
	const inView = useInView(card);
	useReading(id, collapsed, inView && !isFar);
	/** A press anywhere in it selects it, without taking the press from what is under it. */
	const onDown = (event: PointerEvent) => {
		// A popup of the card's is drawn elsewhere, though React brings its presses here.
		const isIn = event.currentTarget.contains(event.target as Node);
		if (isIn && event.button === 0 && !event.shiftKey && !now.value.selected.has(id)) {
			acts.select([id]);
		}
	};
	const drags: Drags = {
		onDoubleClick: ({ currentTarget }) => {
			if (twiceIn(currentTarget)) {
				acts.focus(id);
			}
		},
		onPointerDown: (event) => acts.grab({ kind: "move", id }, event),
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
			{inView && (isFar || collapsed || shows !== "shown") ? feed : null}
			{/* The drag has keys of its own: the arrows. */}
			<header className={styles.head} data-kurowire-head="" {...drags}>
				{head}
				<HeadActs collapsed={collapsed} id={id} name={name}>
					{menu}
				</HeadActs>
			</header>
			<Inside drags={drags} kind={kind} {...seen}>
				{children}
			</Inside>
			{isFar ? (
				<div className={glances.far} {...drags}>
					{far}
				</div>
			) : null}
			{mayEdit ? <Ports id={id} name={name} /> : null}
			{mayEdit && !collapsed ? (
				<div className={styles.corner} onPointerDown={(event) => acts.grab({ kind: "size", id }, event)} />
			) : null}
			{after}
		</section>
	);
}

/** A conversation is loaded where it can be read: not in a card collapsed, too far away or out of sight. */
function useReading(id: string, collapsed: boolean, near: boolean): void {
	const { live } = useStill();
	useEffect(() => {
		if (collapsed) {
			live.drop(id);
		} else {
			live.want(id, near);
		}
	}, [live, id, near, collapsed]);
	useEffect(() => () => live.drop(id), [live, id]);
}

/** What the head does: collapse the card or open it, and its menu. */
function HeadActs({
	id,
	name,
	collapsed,
	children,
}: {
	readonly id: string;
	readonly name: string;
	readonly collapsed: boolean;
	readonly children: ReactNode;
}) {
	const { acts } = useStill();
	return (
		// biome-ignore lint/a11y/noStaticElementInteractions: it only keeps presses from the card under it.
		// biome-ignore lint/a11y/noNoninteractiveElementInteractions: the same.
		<div
			className={styles.acts}
			onDoubleClick={(event) => event.stopPropagation()}
			onPointerDown={(event) => event.stopPropagation()}
		>
			<IconButton
				aria-label={collapsed ? `Open ${name}` : `Collapse ${name}`}
				data-kurowire-collapse=""
				onClick={() => acts.collapse([id], !collapsed)}
				title={collapsed ? "Open (C)" : "Collapse (C)"}
			>
				{collapsed ? <ExpandIcon /> : <CollapseIcon />}
			</IconButton>
			{children}
		</div>
	);
}

/** What a card holds, under its cover until that is shown. Collapsed, an agent's says a little; a note's is its head alone. */
function Inside({
	kind,
	isFar,
	collapsed,
	shows,
	cover,
	drags,
	children,
}: Seen & { readonly kind: Kind; readonly drags: Drags; readonly children: ReactNode }) {
	if (collapsed) {
		return kind === "agent" ? (
			<div className={styles.small} {...drags}>
				{children}
			</div>
		) : null;
	}
	return (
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
	);
}
