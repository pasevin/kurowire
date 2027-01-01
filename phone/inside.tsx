// Inside a card on a phone: one conversation or one note, over all of the screen, and its neighbours a swipe away. It grows
// out of its card on the map and goes back into it.

import { IconButton } from "@earendil-works/elanor-react";
import { ArrowBackIcon } from "@earendil-works/pi-roam/v1/web";
import { type PointerEvent, type RefObject, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { saysOf } from "../glance/says.ts";
import { MoreVertIcon } from "../icons.tsx";
import { useDoing, useStill } from "../kurowire.ts";
import { flag } from "../parts/flag.ts";
import type { Agent } from "../shapes.ts";
import { plainWords } from "../words.ts";
import bar from "./bar.module.css";
import { InBar, useNarrowBar } from "./bar.tsx";
import { grow, shrink, usePinchOut, usePull } from "./growing.ts";
import styles from "./inside.module.css";
import { cardOf, nameOf, type Page, placeIn } from "./order.ts";
import { Pager } from "./pager.tsx";
import { PageOf } from "./pages.tsx";
import { isBackShown, type Place } from "./place.ts";
import { atCard } from "./sizes.ts";

/** Where a card is on the screen, seen from the map. */
function useCards() {
	const { boxes, camera } = useStill();
	const rectOf = (id: string): DOMRectReadOnly | undefined => {
		const box = boxes.drawnOf(id);
		const { x, y, zoom } = camera.value;
		return box && new DOMRectReadOnly((box.x - x) * zoom, (box.y - y) * zoom, box.w * zoom, box.h * zoom);
	};
	/** Has card `id` be in sight, at once: what one comes back to. */
	const bring = (id: string): void => {
		const [rect, box] = [rectOf(id), boxes.of(id)];
		const { width, height } = camera.size;
		if (rect === undefined || box === undefined) {
			return;
		}
		if (rect.left < 0 || rect.top < 0 || rect.right > width || rect.bottom > height) {
			camera.jump(atCard(box, boxes.all(), camera.size, camera.value.zoom));
		}
	};
	return { rectOf, bring };
}

export function Inside({
	order,
	at,
	onOpened,
}: {
	readonly order: readonly Page[];
	/** The card one is inside of; `undefined`: one is on the map, or on the way there. */
	readonly at: Place;
	/** Told of the page a swipe has come to. */
	readonly onOpened: (id: string) => void;
}) {
	/** What is drawn: it stays until it is back in its card. */
	const [shown, setShown] = useState(at);
	/** Whether it is there since the page came: then it doesn't grow out of anything. */
	const [isBegun, setBegun] = useState(at !== undefined);
	/** Whether it is a note one opened in its group's list: the way back leads there first. One tapped on the map leads back to that. */
	const [isListed, setListed] = useState(false);
	if (at !== undefined && at !== shown) {
		setShown(at);
		setListed(shown !== undefined && order[placeIn(order, at)]?.id === shown);
	}
	const index = placeIn(order, shown);
	// Somebody took it off the grid while one was on the way back into it.
	if (shown !== undefined && index === -1 && at === undefined) {
		setShown(undefined);
	}
	return shown === undefined || index === -1 ? null : (
		<Layer
			grows={!isBegun}
			index={index}
			isLeaving={at === undefined}
			isListed={isListed}
			onLeft={() => {
				setBegun(false);
				setShown(undefined);
			}}
			onOpened={onOpened}
			order={order}
			shown={shown}
		/>
	);
}

function Layer({
	order,
	index,
	shown,
	grows,
	isLeaving,
	isListed,
	onLeft,
	onOpened,
}: {
	readonly order: readonly Page[];
	readonly index: number;
	readonly shown: string;
	readonly grows: boolean;
	readonly isLeaving: boolean;
	readonly isListed: boolean;
	readonly onLeft: () => void;
	readonly onOpened: (id: string) => void;
}) {
	const { acts } = useStill();
	const layer = useRef<HTMLDivElement>(null);
	const page = useRef<HTMLDivElement>(null);
	const isOwnLine = useNarrowBar();
	const { rectOf, bring } = useCards();
	const card = cardOf(order, shown);
	const latest = useRef({ rectOf, bring, card, onLeft });
	useLayoutEffect(() => {
		latest.current = { rectOf, bring, card, onLeft };
	});
	const [opens] = useState(grows);
	// Before the first picture of it: it is drawn small at once.
	useLayoutEffect(() => {
		if (opens && page.current !== null) {
			grow(page.current, latest.current.rectOf(latest.current.card));
		}
	}, [opens]);
	useLayoutEffect(() => {
		const element = page.current;
		if (!isLeaving || element === null) {
			return;
		}
		const now = latest.current;
		const field = document.activeElement;
		if (field instanceof HTMLElement && element.contains(field)) {
			field.blur();
		}
		now.bring(now.card);
		if (isBackShown()) {
			now.onLeft();
			return;
		}
		let isOn = true;
		void shrink(element, now.rectOf(now.card)).then((isThere) => {
			if (isThere && isOn) {
				now.onLeft();
			}
		});
		return () => {
			// One stepped in again meanwhile: it is whole at once.
			isOn = false;
			for (const each of element.getAnimations()) {
				each.cancel();
			}
		};
	}, [isLeaving]);
	const here = order[index];
	/** A note that was opened in its group's list leads back to that first. */
	const outer = here?.kind === "group" && here.id !== shown && isListed ? here : undefined;
	const leave = () => acts.focus(outer?.id);
	usePinchOut(layer, leave);
	const onIndex = (to: number) => {
		const next = order[to];
		if (next !== undefined && !isLeaving) {
			// The names stand still again in the same picture in which they are others.
			flushSync(() => onOpened(next.id));
		}
	};
	/** On its way back into its card nothing in it is pressed any more. */
	const drop = (event: PointerEvent) => {
		if (isLeaving) {
			event.stopPropagation();
			event.preventDefault();
		}
	};
	const back = `Back to ${outer === undefined ? "the map" : nameOf(outer)}`;
	const head = <Head back={back} index={index} layer={layer} onLeave={leave} order={order} />;
	return (
		<div className={styles.layer} data-leaves={flag(isLeaving)} onPointerDownCapture={drop} ref={layer}>
			{isLeaving || isOwnLine ? null : <InBar>{head}</InBar>}
			<div className={styles.whole} data-kurowire-large="" ref={page}>
				{isOwnLine ? <header className={styles.line}>{head}</header> : null}
				<Pager index={index} onIndex={onIndex} order={order}>
					{(each, stands) => <PageOf open={shown} page={each} stands={stands} />}
				</Pager>
			</div>
		</div>
	);
}

/** The way back, whom one is with, and what one can do with them. */
function Head({
	order,
	index,
	layer,
	back,
	onLeave,
}: {
	readonly order: readonly Page[];
	readonly index: number;
	readonly layer: RefObject<HTMLElement | null>;
	/** What the way back is called. */
	readonly back: string;
	readonly onLeave: () => void;
}) {
	const { acts } = useStill();
	const { pulls, wasPull } = usePull(layer, onLeave);
	const page = order[index];
	if (page === undefined) {
		return null;
	}
	const name = nameOf(page);
	return (
		<>
			<IconButton aria-label={back} className={bar.button} data-kurowire-back="" onClick={onLeave}>
				<ArrowBackIcon />
			</IconButton>
			<button
				className={bar.title}
				data-kurowire-names=""
				onClick={() => {
					if (!wasPull.current) {
						acts.open({ kind: "where" });
					}
				}}
				type="button"
				{...pulls}
			>
				{[index - 1, index, index + 1].map((n) => (
					<span aria-hidden={n === index ? undefined : true} data-place={n - index} key={n - index}>
						<Name page={order[n]} />
					</span>
				))}
			</button>
			<IconButton
				aria-label={`What one can do with ${name}`}
				className={bar.button}
				data-kurowire-about=""
				onClick={() => acts.open({ kind: "card", id: page.id })}
			>
				<MoreVertIcon />
			</IconButton>
		</>
	);
}

const WHAT = { cell: "A cell", note: "A note", group: "A group of notes" } as const;

function Name({ page }: { readonly page: Page | undefined }) {
	if (page === undefined) {
		return null;
	}
	return (
		<>
			<strong>
				<span>{plainWords(nameOf(page))}</span>
			</strong>
			{page.kind === "agent" ? <Says agent={page.agent} /> : <small>{WHAT[page.kind]}</small>}
		</>
	);
}
const Says = ({ agent }: { readonly agent: Agent }) => {
	const does = useDoing(agent.id);
	return <small data-tone={does.tone}>{saysOf(agent, does)}</small>;
};
