// The stage: the endless plane the cards stand on. It follows the camera without React, takes the wheel, a trackpad's pinch and the space bar,
// reaches the edges of its pane, and opens each sector with its cards well placed.

import { DocumentKind } from "@earendil-works/pi-roam/v1/markdown-documents";
import { type RefObject, useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { groupWith } from "../board.ts";
import { type Camera, type Point, UNIT, zoomedTo } from "../geometry.ts";
import { keyOf } from "../kept-key.ts";
import type { Data } from "../kurowire.ts";
import { isDown } from "../press.ts";
import { useCamera } from "../stores/camera.ts";
import { measure } from "../stores/measures.ts";
import type { Cards } from "../stores/sight.ts";
import { sure } from "../sure.ts";
import { NONE, type Scene } from "./scene.ts";
import type { View } from "./view.ts";

type Ref = RefObject<HTMLDivElement | null>;

/** From how far away on the lines of the grid stand further apart, and how many units then. */
const COARSE = [
	{ below: 0.35, units: 4 },
	{ below: 0.7, units: 2 },
];

/** How many units there are from one line of the grid to the next at `zoom`. */
const spread = (zoom: number): number => COARSE.find(({ below }) => zoom < below)?.units ?? 1;

/** Takes the stage's size as it is now. */
function measureNow({ stage, camera }: Pick<Scene, "stage" | "camera">): void {
	const { width, height } = sure(stage.current).getBoundingClientRect();
	camera.resize(width, height);
}

/** How often it is looked who comes into sight, while the view goes slowly. */
const LOOK_MS = 120;

/** Which cards hold several, and the one thing that is selected, with the card that it is or is a row of. */
function cardsIn(data: Data, selected: ReadonlySet<string>): Cards {
	const { agents, cells, groups, pins } = data;
	const [id] = selected.size === 1 ? selected : [];
	return {
		several: new Set([...cells, ...groups].map((each) => each.id)),
		pictures: new Set(pins.filter(({ kind }) => kind !== DocumentKind.name).map((each) => each.id)),
		only:
			id === undefined
				? undefined
				: { id, card: agents.find((agent) => agent.id === id)?.cell ?? groupWith(data, id)?.id ?? id },
	};
}

/** Has the cards filled and cleared as the view rests, or goes slowly, and as they come, go or change their size. */
export function useSight({ boxes, camera, now, sight, stage }: Scene, selected: ReadonlySet<string> = NONE): void {
	useLayoutEffect(() => {
		// Told what is selected here: what `now` says of that is as it was before this drawing.
		sight.goByCards(() => cardsIn(now().data, selected));
		// One that is pressed may be carried yet: it is looked again as it is let go (`pointer.ts`).
		if (!isDown()) {
			sight.look();
		}
	}, [now, sight, selected]);
	useLayoutEffect(() => {
		let last = 0;
		const onMove = () => {
			const at = performance.now();
			if (!camera.moving || (camera.isSlow && at - last >= LOOK_MS)) {
				last = at;
				sight.look();
			}
		};
		const onBoxes = () => {
			// Whoever is carried is filled as it was, wherever it goes.
			if (boxes.dragging.size === 0) {
				sight.look();
			}
		};
		const onRest = () => {
			// From afar there is no field for a name: what one has written of it is kept, as by a press elsewhere.
			if (camera.far) {
				stage.current?.querySelector<HTMLElement>("[data-kurowire-rename]")?.blur();
			}
			sight.look();
		};
		const heard = [
			camera.rests.subscribe(onRest),
			camera.subscribe(onMove),
			boxes.subscribe(onBoxes),
			boxes.arrives.subscribe(onBoxes),
		];
		sight.look();
		return () => {
			for (const leave of heard) {
				leave();
			}
			sight.stop();
		};
	}, [boxes, camera, sight, stage]);
}

/** Has the camera know how large the stage is, for as long as that is on the page. */
export function useMeasured({ stage, camera, live }: Scene): void {
	useLayoutEffect(() => {
		const element = stage.current;
		if (element === null) {
			return;
		}
		const sized = new ResizeObserver(([entry]) => {
			if (entry !== undefined) {
				camera.resize(entry.contentRect.width, entry.contentRect.height);
			}
		});
		measureNow({ stage, camera });
		sized.observe(element);
		return () => {
			sized.disconnect();
			camera.stop();
			live.stop();
		};
	}, [stage, camera, live]);
}

/** Has the world follow the camera: a pan is one style written. What cards say from afar is measured as that rests, before it is looked at. */
export function usePaintedWorld(world: Ref, { stage, camera }: Scene): void {
	useLayoutEffect(() => {
		const element = stage.current;
		if (element === null) {
			return;
		}
		const paint = () => {
			const { x, y, zoom } = camera.value;
			world.current?.style.setProperty("transform", `scale(${zoom}) translate(${-x}px, ${-y}px)`);
			const unit = UNIT * spread(zoom) * zoom;
			element.style.setProperty("background-size", `${unit}px ${unit}px`);
			element.style.setProperty("background-position", `${-x * zoom}px ${-y * zoom}px`);
		};
		paint();
		measure(element);
		const heard = [camera.subscribe(paint), camera.settles.subscribe(() => void measure(element))];
		return () => {
			for (const leave of heard) {
				leave();
			}
		};
	}, [world, stage, camera]);
}

/** The most one turn of the wheel zooms, and how much a step of it does: a mouse's come in large steps, a pinch in small ones. */
const WHEEL = { most: 60, by: 0.01 };

/** How long the wheel is still before a swipe is over: a trackpad's momentum has shorter pauses. */
const SWIPE_ENDS_MS = 200;

/** What WebKit says of two fingers on a trackpad, which the others tell as a wheel turned with Ctrl. */
interface TrackpadPinch extends UIEvent {
	readonly scale: number;
	readonly clientX: number;
	readonly clientY: number;
}

/** What a swipe that moves nothing belongs to: what still rolls out of a pinch. */
const NOTHING = new EventTarget();

/** After how long a pause a swipe is a new one, though a pinch was just before; and how much stronger one gets that is. */
const NEW = { ms: 80, by: 1.5, least: 4 };

/** What rolls on out of a pinch: ever slower, one way, and without a pause. Anything else is a swipe of its own. */
export class Roll {
	#last: { readonly dx: number; readonly dy: number; readonly at: number } | undefined;

	/** Whether `event` is more of the same. */
	goesOn(event: WheelEvent): boolean {
		const [dx, dy] = wayOf(event);
		const was = this.#last;
		this.#last = { dx, dy, at: event.timeStamp };
		if (was === undefined) {
			return true;
		}
		const turns = dx * was.dx + dy * was.dy < 0;
		const grows = Math.hypot(dx, dy) > Math.hypot(was.dx, was.dy) * NEW.by + NEW.least;
		return !(turns || grows) && event.timeStamp - was.at < NEW.ms;
	}
}

/** The wheel and a trackpad's pinch over the stage: listeners of its own, as React's are passive and the page must neither zoom nor go back. */
export function useWheel({ stage, camera, pinching }: Scene): void {
	useEffect(() => {
		const element = stage.current;
		if (element === null) {
			return;
		}
		// A swipe stays with what it began on: the grid, or what scrolls in a card.
		let owner: EventTarget | undefined;
		let last = 0;
		let ending: ReturnType<typeof setTimeout> | undefined;
		const end = () => element.removeAttribute("data-swiping");
		/** Whose `event` is that goes on with a swipe: by when it was done, as a page that draws hears of it late. */
		const ownerOf = ({ timeStamp }: Event) => (timeStamp - last > SWIPE_ENDS_MS ? undefined : owner);
		const goOn = (by: EventTarget, { timeStamp }: Event) => {
			owner = by;
			last = timeStamp;
			element.toggleAttribute("data-swiping", by === element || by === NOTHING);
			clearTimeout(ending);
			ending = setTimeout(end, SWIPE_ENDS_MS);
		};
		const pan = (event: WheelEvent) => {
			event.preventDefault();
			const [dx, dy] = wayOf(event);
			camera.panBy(-dx, -dy);
		};
		const pointOf = ({ clientX, clientY }: { readonly clientX: number; readonly clientY: number }) => {
			const view = element.getBoundingClientRect();
			return { x: clientX - view.left, y: clientY - view.top };
		};
		let rolls = new Roll();
		/** Where WebKit's pinch began: all it says after is how far the fingers are apart since. */
		let began: { readonly camera: Camera; readonly at: Point } | undefined;
		const zoom = (event: WheelEvent) => {
			event.preventDefault();
			if (began !== undefined) {
				return;
			}
			const step = Math.max(-WHEEL.most, Math.min(WHEEL.most, event.deltaY));
			camera.zoomBy(Math.exp(-step * WHEEL.by), pointOf(event));
			// A mouse with the key held goes in larger steps, and has nothing that rolls on.
			if (event.ctrlKey && Math.abs(event.deltaY) < WHEEL.most) {
				goOn(NOTHING, event);
				rolls = new Roll();
			}
		};
		// On the way down, before a board that passes under the pointer takes it.
		const onPassing = (event: WheelEvent) => {
			const whose = ownerOf(event);
			if (zooms(event)) {
				event.stopPropagation();
				zoom(event);
			} else if (whose === NOTHING && rolls.goesOn(event)) {
				event.stopPropagation();
				event.preventDefault();
				goOn(NOTHING, event);
			} else if (whose === element) {
				event.stopPropagation();
				goOn(element, event);
				pan(event);
			}
		};
		const onWheel = (event: WheelEvent) => {
			const before = ownerOf(event);
			const whose = (before === NOTHING ? undefined : before) ?? takerOf(event) ?? element;
			goOn(whose, event);
			if (whose === element) {
				pan(event);
			} else if (!event.composedPath().includes(whose)) {
				// The pointer left what the swipe scrolls: nothing else is to move by it.
				event.preventDefault();
			}
		};
		const onPinch = (event: Event) => {
			event.preventDefault();
			const { type, scale, ...at } = pinchOf(event as TrackpadPinch);
			// On a screen it says the same of fingers, which are heard themselves.
			if (pinching.current) {
				began = undefined;
				return;
			}
			goOn(NOTHING, event);
			rolls = new Roll();
			if (type === "gesturestart") {
				began = { camera: camera.value, at: pointOf(at) };
			}
			if (began !== undefined) {
				camera.set(zoomedTo(began.camera, began.camera.zoom * scale, began.at));
			}
			if (type === "gestureend") {
				began = undefined;
			}
		};
		element.addEventListener("wheel", onPassing, { capture: true, passive: false });
		element.addEventListener("wheel", onWheel, { passive: false });
		for (const kind of PINCH) {
			element.addEventListener(kind, onPinch, { capture: true, passive: false });
		}
		return () => {
			element.removeEventListener("wheel", onPassing, { capture: true });
			element.removeEventListener("wheel", onWheel);
			for (const kind of PINCH) {
				element.removeEventListener(kind, onPinch, { capture: true });
			}
			clearTimeout(ending);
			end();
		};
	}, [stage, camera, pinching]);
}

const PINCH = ["gesturestart", "gesturechange", "gestureend"] as const;
const pinchOf = ({ type, scale, clientX, clientY }: TrackpadPinch) => ({ type, scale, clientX, clientY });

const zooms = ({ ctrlKey, metaKey }: WheelEvent): boolean => ctrlKey || metaKey;

/** How far the wheel goes to the right and down: with Shift a mouse's goes sideways. */
const wayOf = ({ deltaX, deltaY, shiftKey }: WheelEvent): readonly [number, number] =>
	shiftKey && deltaX === 0 ? [deltaY, 0] : [deltaX, deltaY];

/** What on a card takes a swipe that begins with `event`: a board, which has moved by it already, or what scrolls that way. */
function takerOf(event: WheelEvent): EventTarget | undefined {
	const path = event.composedPath();
	if (event.defaultPrevented) {
		return path[0];
	}
	const [dx, dy] = wayOf(event);
	return scrollerIn(insideOf(path, event.currentTarget), Math.abs(dx) > Math.abs(dy));
}

/** What an event passed on its way to `stage`. */
export const insideOf = (path: readonly EventTarget[], stage: EventTarget | null): readonly EventTarget[] =>
	stage === null ? path : path.slice(0, path.indexOf(stage));

/** The first of those that scrolls sideways, or up and down. */
export const scrollerIn = (inside: readonly EventTarget[], sideways: boolean): EventTarget | undefined =>
	inside.find((each) => each instanceof Element && canScroll(each, sideways));

/** Whether `element` holds more than it shows, sideways or up and down. At its end it still does. */
function canScroll(element: Element, sideways: boolean): boolean {
	const more = sideways ? element.scrollWidth - element.clientWidth : element.scrollHeight - element.clientHeight;
	if (more <= 1) {
		return false;
	}
	const { overflowX, overflowY } = getComputedStyle(element);
	return ["auto", "scroll"].includes(sideways ? overflowX : overflowY);
}

/** Follows whether Space is held over the grid: a press then moves the view, whatever the tool. */
export function useSpace({ stage, space, mark }: Scene): void {
	useEffect(() => {
		const hold = (held: boolean) => {
			if (space.current !== held) {
				space.current = held;
				mark({ panning: held });
			}
		};
		const onDown = (event: KeyboardEvent) => {
			if (event.code === "Space" && document.activeElement === stage.current) {
				event.preventDefault();
				hold(true);
			}
		};
		const onUp = (event: KeyboardEvent) => {
			if (event.code === "Space") {
				hold(false);
			}
		};
		const onBlur = () => hold(false);
		addEventListener("keydown", onDown);
		addEventListener("keyup", onUp);
		addEventListener("blur", onBlur);
		return () => {
			removeEventListener("keydown", onDown);
			removeEventListener("keyup", onUp);
			removeEventListener("blur", onBlur);
		};
	}, [stage, space, mark]);
}

/** How many wrappers around the grid keep room around other views. */
const WRAPPERS = 6;

/** Marks the wrappers around the grid, so it reaches its pane's edges (`kurowire.module.css`). Before a sector is opened. */
export function useEdges(root: Ref, { stage, camera }: Scene): void {
	useLayoutEffect(() => {
		const marked: Element[] = [];
		let at = root.current?.parentElement ?? null;
		while (at !== null && marked.length < WRAPPERS) {
			at.setAttribute("data-kurowire-edges", "");
			marked.push(at);
			at = at.parentElement;
		}
		// The stage is larger for it, and what is fitted now is fitted to that.
		measureNow({ stage, camera });
		return () => {
			for (const each of marked) {
				each.removeAttribute("data-kurowire-edges");
			}
		};
	}, [root, stage, camera]);
}

/** Opens each sector as one comes to it, and the one shown again once the grid itself is come back to. */
export function useSectorView(
	grid: string,
	sector: string,
	any: boolean,
	{ scene, open, isBusy }: { readonly scene: Scene; readonly open: View["open"]; readonly isBusy: () => boolean },
): void {
	const { camera, setSelected } = scene;
	// Behind another page the stage has no size, and nothing can be placed in it.
	const onPage = useCamera(camera, ({ size }) => size.width > 0);
	const before = useRef<string>(undefined);
	const opened = useRef<{ readonly key: string; readonly any: boolean }>(undefined);
	useLayoutEffect(() => {
		const key = `${grid}.${sector}`;
		rememberSector(grid, sector);
		if (!onPage) {
			opened.current = undefined;
			return;
		}
		if (opened.current?.key === key && opened.current.any === any) {
			return;
		}
		if (before.current !== undefined && before.current !== key && !isBusy()) {
			setSelected((selected) => (selected.size === 1 ? selected : NONE));
		}
		before.current = key;
		opened.current = { key, any };
		open(key);
	}, [setSelected, onPage, grid, sector, any, open, isBusy]);
}

export const lastSector = (grid: string) => localStorage.getItem(keyOf(`sector.${grid}`)) ?? undefined;
const rememberSector = (grid: string, sector: string) => localStorage.setItem(keyOf(`sector.${grid}`), sector);

/** Keeps a crew that an operator builds in view while it grows, until the person looks elsewhere. What starts that. */
export function useFollowing({ stage }: Scene, many: number, onMore: () => void): () => void {
	const following = useRef<number | undefined>(undefined);
	useEffect(() => {
		if (following.current === undefined || many <= following.current) {
			return;
		}
		following.current = many;
		onMore();
	}, [many, onMore]);
	useEffect(() => {
		const element = stage.current;
		const stop = () => {
			following.current = undefined;
		};
		// On the way down: what the grid takes for itself comes no further.
		for (const kind of ["wheel", "gesturestart", "pointerdown"]) {
			element?.addEventListener(kind, stop, { capture: true, passive: true });
		}
		return () => {
			for (const kind of ["wheel", "gesturestart", "pointerdown"]) {
				element?.removeEventListener(kind, stop, { capture: true });
			}
		};
	}, [stage]);
	return useCallback(() => {
		following.current = 1;
	}, []);
}
