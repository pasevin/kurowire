// What every card is made of. The card itself is one element, always there: where it stands, how large it is, what it is
// called and how it does. What is on it comes with nearness (`stores/sight.ts`): near, a head to drag it by and what it
// holds; from afar what it says in large; as a mark, or out of sight, nothing.

import { IconButton } from "@earendil-works/elanor-react";
import {
	type CSSProperties,
	type FocusEvent,
	type MouseEvent,
	type PointerEvent,
	type ReactNode,
	useEffect,
	useRef,
	useState,
} from "react";
import type { Kind } from "../collapsed.ts";
import { Hint } from "../controls/hint.tsx";
import fars from "../glance/far.module.css";
import { CollapseIcon, ExpandIcon } from "../icons.tsx";
import { useStill } from "../kurowire.ts";
import { flag } from "../parts/flag.ts";
import { onPress, twiceIn } from "../press.ts";
import type { Tint } from "../shapes.ts";
import type { Size } from "../stores/boxes.ts";
import type { Live } from "../stores/live.ts";
import { useNow } from "../stores/now.ts";
import type { Look } from "../stores/sight.ts";
import { useCardUnzoom, useUnzoom } from "../stores/unzoom.ts";
import styles from "./cards.module.css";
import { Rim } from "./rim.tsx";
import { Stand } from "./stand.tsx";

/** Whether nothing is on a card: it is there itself to be pressed and carried. */
export const isPlainAt = ({ level, isBare }: Pick<Look, "level" | "isBare">): boolean => isBare || level === "mark";

/** What is on a card seen as `look`: nothing (`isPlain`), and what it holds (`isHeld`), which from afar is there unseen. */
function holdsAt({ level, isBare }: Pick<Look, "level" | "isBare">, keeps: boolean, staysAfar: boolean) {
	const isNear = level === "near";
	const isPlain = isPlainAt({ level, isBare: isBare && !(isNear && keeps) });
	return { isNear, isPlain, isHeld: isNear ? !isPlain : staysAfar && keeps };
}

const AS_BEFORE: Pick<Look, "level" | "isBare"> = { level: "glance", isBare: false };
/**
 * What is seen of a card as one comes nearer: what it said from afar stays there until what it holds `isReady`, so nothing on it is
 * empty in between.
 */
function useSeen(look: Look, isReady: boolean): Pick<Look, "level" | "isBare"> {
	const isNear = look.level === "near";
	const [wasAfar, setWasAfar] = useState(false);
	const isAfar = !look.isBare && (isNear ? wasAfar && !isReady : true);
	if (isAfar !== wasAfar) {
		setWasAfar(isAfar);
	}
	return isNear && isAfar ? AS_BEFORE : look;
}

/** What takes a card along, and opens it large. */
export interface Drags {
	readonly onDoubleClick: (event: MouseEvent<HTMLElement>) => void;
	readonly onPointerDown: (event: PointerEvent<HTMLElement>) => void;
}

/** What is on a card; `drags`: for what one takes it by. */
type Holds = (drags: Drags) => ReactNode;

export function Shell({
	id,
	size,
	name,
	says,
	tone,
	kind,
	collapsed,
	look,
	isReady,
	keeps,
	staysAfar = false,
	leads = false,
	tint,
	near,
	afar,
	after,
}: {
	readonly id: string;
	readonly size: Size;
	readonly name: string;
	/** How it does, in a word or two. */
	readonly says: string;
	readonly tone: string;
	readonly kind: Kind;
	readonly collapsed: boolean;
	readonly look: Look;
	/** Whether what it holds is there to be shown. */
	readonly isReady: boolean;
	/** Whether it keeps what it holds while it is out of sight: one gone back to has it at once. */
	readonly keeps: boolean;
	/** Whether it keeps that from afar too, unseen: a widget is a page of its own, and what one typed there would be gone. */
	readonly staysAfar?: boolean;
	/** An operator's: it stands out among those it leads. */
	readonly leads?: boolean;
	/** What a note is tinted with. */
	readonly tint?: Tint | undefined;
	readonly near: Holds;
	readonly afar: Holds;
	/** What stands below the card. */
	readonly after?: ReactNode;
}) {
	const still = useStill();
	const { now } = still;
	const kept = useNow(now, (value) => value.kept === id);
	const selected = useNow(now, (value) => value.selected.has(id));
	const hinted = useNow(now, (value) => value.hinted.has(id));
	const [isPointed, setPointed] = useState(false);
	const card = useRef<HTMLElement>(null);
	const { level, isBare } = useSeen(look, isReady);
	useCardUnzoom(still, { id, tint, isBare }, card);
	const { isNear, isPlain, isHeld } = holdsAt({ level, isBare }, keeps, staysAfar);
	useReading(id, collapsed, kept || (look.level === "near" && !look.isBare));
	const reached = useReached(id, isPlain || !isNear);
	const { drags, onDown } = useHands({ id, isRead: kind === "agent" && !collapsed && isNear });
	return (
		<Stand above={selected ? "selected" : "none"} id={id}>
			<section
				aria-label={isPlain ? `${name}: ${says}` : name}
				className={styles.card}
				data-bare={flag(isPlain)}
				data-collapsed={flag(collapsed)}
				data-far={isNear ? undefined : level}
				data-hint={flag(hinted)}
				data-kind={kind}
				data-kurowire-card={id}
				data-kurowire-name={name}
				data-operator={flag(leads)}
				data-selected={flag(selected)}
				data-tint={tint}
				data-tone={tone}
				// Nothing may come under a finger: Safari would take its tap for pointing, and press nothing.
				onPointerEnter={({ pointerType }) => setPointed(pointerType !== "touch")}
				onPointerLeave={() => setPointed(false)}
				{...onPress(onDown)}
				{...(isPlain ? drags : {})}
				{...reached}
				ref={card}
				style={{ width: size.w, height: size.h, "--w": size.w, "--h": size.h } as CSSProperties}
				title={level === "mark" ? `${name}: ${says}` : undefined}
			>
				{/* Always the first here, so that it is the very same one near and from afar. */}
				{isHeld ? near(drags) : null}
				{isPlain ? null : (
					<>
						{isNear ? null : afar(drags)}
						<Edge collapsed={collapsed} id={id} isThere={isNear || isPointed || selected} name={name} />
						{after}
					</>
				)}
			</section>
		</Stand>
	);
}

/** What is on a card and pressed for itself: what stands below it, and an answer given from afar, where all it holds would come under the press. */
const APART =
	"[data-kurowire-stubs], [data-far] :is([data-kurowire-answers], [data-kurowire-answer]) :is(button, label), [data-far] [data-kurowire-answer]";
/** What a press on card `id` does, and what takes it along; `isRead`: a conversation is or comes there. */
function useHands({ id, isRead }: { readonly id: string; readonly isRead: boolean }) {
	const { acts, now } = useStill();
	/** A press anywhere in it selects it, without taking the press from what is under it. Not one on what stands below it. */
	const onDown = (event: MouseEvent<HTMLElement>) => {
		const at = event.target as Element;
		// A popup of the card's is drawn elsewhere, though React brings its presses here.
		const isIn = event.currentTarget.contains(at) && at.closest(APART) === null;
		if (!isIn || event.button !== 0 || event.shiftKey) {
			return;
		}
		if (!now.value.selected.has(id)) {
			acts.select([id]);
		}
		if (isRead) {
			acts.pressUndrawn(id, event);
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
	return { drags, onDown };
}

/** Has Tab come to card `id` itself where nothing is on it that it could come to. */
export function useReached(id: string, isReached: boolean) {
	const { acts } = useStill();
	return isReached
		? {
				onFocus: ({ currentTarget, target }: FocusEvent<HTMLElement>): void => {
					// A press focuses it too, and does what a press does.
					if (target === currentTarget && currentTarget.matches(":focus-visible")) {
						acts.reach(id);
					}
				},
				tabIndex: 0,
			}
		: {};
}

/** The dots and the corner a card is linked and sized by. From afar they come only to the one that is pointed at or selected. */
function Edge({
	id,
	name,
	collapsed,
	isThere,
}: {
	readonly id: string;
	readonly name: string;
	readonly collapsed: boolean;
	readonly isThere: boolean;
}) {
	const { acts, mayEdit } = useStill();
	return mayEdit && isThere ? (
		<Rim id={id} name={name}>
			{collapsed ? null : (
				<div className={styles.corner} onPointerDown={(event) => acts.grab({ kind: "size", id }, event)} />
			)}
		</Rim>
	) : null;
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

/** What a card says from afar, in letters as large on the screen from anywhere. */
export const Afar = ({ drags, children }: { readonly drags: Drags; readonly children: ReactNode }) => (
	<div className={fars.far} {...drags}>
		{children}
	</div>
);

interface Held {
	readonly kind: Kind;
	readonly collapsed: boolean;
	readonly drags: Drags;
	/** How what it holds stands, and what covers it until it is shown. */
	readonly shows: Live;
	readonly cover: ReactNode;
	readonly children: ReactNode;
}

/** A card near enough to be read: its head, and what it holds. */
export function Near({
	id,
	name,
	head,
	menu,
	...held
}: Held & {
	readonly id: string;
	readonly name: string;
	readonly head: ReactNode;
	readonly menu: ReactNode;
}) {
	const { camera } = useStill();
	const top = useRef<HTMLElement>(null);
	useUnzoom(camera.resting, top);
	return (
		<>
			{/* The drag has keys of its own: the arrows. */}
			<header className={styles.head} data-kurowire-head="" {...held.drags} ref={top}>
				{head}
				<HeadActs collapsed={held.collapsed} id={id} name={name}>
					{menu}
				</HeadActs>
			</header>
			<Inside {...held} />
		</>
	);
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
			<Hint label={collapsed ? "Open" : "Collapse"} of="collapse" soon={true}>
				<IconButton
					aria-label={collapsed ? `Open ${name}` : `Collapse ${name}`}
					data-kurowire-collapse=""
					onClick={() => acts.collapse([id], !collapsed)}
				>
					{collapsed ? <ExpandIcon /> : <CollapseIcon />}
				</IconButton>
			</Hint>
			{children}
		</div>
	);
}

/** What a card holds, under its cover until that is shown. Collapsed, an agent's says a little; a note's is its head alone. */
function Inside({ kind, collapsed, shows, cover, drags, children }: Held) {
	if (collapsed) {
		return kind === "agent" ? (
			<div className={styles.small} {...drags}>
				{children}
			</div>
		) : null;
	}
	return (
		<>
			{shows === "shown" ? null : (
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
