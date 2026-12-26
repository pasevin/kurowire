// The stage: the endless plane the cards stand on. It follows the camera without React, takes the wheel and the space bar,
// reaches the edges of its pane, and opens each sector where it was left.

import { type RefObject, useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { CARD } from "../board/spots.ts";
import { UNIT } from "../geometry.ts";
import { keyOf } from "../kept.ts";
import { NONE, type Scene } from "./scene.ts";
import type { View } from "./view.ts";

type Ref = RefObject<HTMLDivElement | null>;

/** How finely the letters and edges sized against the zoom follow it: by 5%. */
const FINE = 1.05;
const UNZOOM_STEP = Math.log(FINE);
const DIGITS = 3;
/** From how far away on the lines of the grid stand further apart, and how many units then. */
const COARSE = [
	{ below: 0.35, units: 4 },
	{ below: 0.7, units: 2 },
];

/** How many units there are from one line of the grid to the next at `zoom`. */
const spread = (zoom: number): number => COARSE.find(({ below }) => zoom < below)?.units ?? 1;

/** Has the world follow the camera: a pan is one style written. */
export function usePaintedWorld(world: Ref, { stage, camera, live }: Scene): void {
	useLayoutEffect(() => {
		const element = stage.current;
		if (element === null) {
			return;
		}
		let step = Number.NaN;
		const paint = () => {
			const { x, y, zoom } = camera.value;
			world.current?.style.setProperty("transform", `scale(${zoom}) translate(${-x}px, ${-y}px)`);
			const unit = UNIT * spread(zoom) * zoom;
			element.style.setProperty("background-size", `${unit}px ${unit}px`);
			element.style.setProperty("background-position", `${-x * zoom}px ${-y * zoom}px`);
			// Every edge and letter sized by it is worked out again when it changes: in steps too small to see.
			const next = Math.round(Math.log(1 / zoom) / UNZOOM_STEP);
			if (next !== step) {
				step = next;
				element.style.setProperty("--kurowire-unzoom", Math.exp(step * UNZOOM_STEP).toFixed(DIGITS));
			}
		};
		const stop = camera.subscribe(paint);
		const measure = new ResizeObserver(([entry]) => {
			if (entry !== undefined) {
				camera.resize(entry.contentRect.width, entry.contentRect.height);
			}
		});
		const { width, height } = element.getBoundingClientRect();
		camera.resize(width, height);
		measure.observe(element);
		paint();
		return () => {
			stop();
			measure.disconnect();
			camera.stop();
			live.stop();
		};
	}, [world, stage, camera, live]);
}

/** The most one turn of the wheel zooms, and how much a step of it does: a mouse's come in large steps, a pinch in small ones. */
const WHEEL = { most: 60, by: 0.01 };

/** The wheel over the stage: a listener of its own, as React's is passive and the page must neither zoom nor go back. */
export function useWheel({ stage, camera }: Scene): void {
	useEffect(() => {
		const element = stage.current;
		if (element === null) {
			return;
		}
		const onWheel = (event: WheelEvent) => {
			const zooms = event.ctrlKey || event.metaKey;
			// Over a conversation the wheel is the conversation's, and over what an empty grid says that's.
			if (!zooms && scrolls(event.target)) {
				return;
			}
			event.preventDefault();
			const { deltaX, deltaY } = event;
			if (!zooms) {
				const [dx, dy] = event.shiftKey && deltaX === 0 ? [deltaY, 0] : [deltaX, deltaY];
				camera.panBy(-dx, -dy);
				return;
			}
			const view = element.getBoundingClientRect();
			const step = Math.max(-WHEEL.most, Math.min(WHEEL.most, deltaY));
			camera.zoomBy(Math.exp(-step * WHEEL.by), { x: event.clientX - view.left, y: event.clientY - view.top });
		};
		element.addEventListener("wheel", onWheel, { passive: false });
		return () => element.removeEventListener("wheel", onWheel);
	}, [stage, camera]);
}

/** Whether what the pointer is on scrolls by itself. */
const scrolls = (target: EventTarget | null): boolean =>
	target instanceof Element && target.closest("[data-kurowire-scrolls], [data-kurowire-welcome]") !== null;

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

/** Marks the wrappers around the grid, so it reaches its pane's edges (`kurowire.module.css`). */
export function useEdges(root: Ref): void {
	useLayoutEffect(() => {
		const marked: Element[] = [];
		let at = root.current?.parentElement ?? null;
		while (at !== null && marked.length < WRAPPERS) {
			at.setAttribute("data-kurowire-edges", "");
			marked.push(at);
			at = at.parentElement;
		}
		return () => {
			for (const each of marked) {
				each.removeAttribute("data-kurowire-edges");
			}
		};
	}, [root]);
}

/** Opens each sector as it was left; one never seen, or emptied since, fitted to what is on it. */
export function useSectorView(
	grid: string,
	sector: string,
	any: boolean,
	{
		scene,
		showAll,
		isBusy,
	}: { readonly scene: Scene; readonly showAll: View["showAll"]; readonly isBusy: () => boolean },
): void {
	const { camera, setSelected } = scene;
	const opened = useRef<string>(undefined);
	useLayoutEffect(() => {
		const key = `${grid}.${sector}`;
		rememberSector(grid, sector);
		if (opened.current === key) {
			return;
		}
		if (opened.current !== undefined && !isBusy()) {
			setSelected((before) => (before.size === 1 ? before : NONE));
		}
		const kept = camera.open(key);
		if (!kept && any) {
			showAll(undefined, false);
		}
		// The first card goes to the grid's origin: in the middle of the view.
		else if (!kept) {
			camera.jump({ x: (CARD.w - camera.size.width) / 2, y: (CARD.h - camera.size.height) / 2, zoom: 1 });
		}
		if (kept || any) {
			opened.current = key;
		}
	}, [camera, setSelected, grid, sector, any, showAll, isBusy]);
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
		element?.addEventListener("wheel", stop, { passive: true });
		element?.addEventListener("pointerdown", stop);
		return () => {
			element?.removeEventListener("wheel", stop);
			element?.removeEventListener("pointerdown", stop);
		};
	}, [stage]);
	return useCallback(() => {
		following.current = 1;
	}, []);
}
