// The sector as a map: a press goes there. It is one drawing, a shape for each state, however many cards there are.

import { type MouseEvent, useState } from "react";
import { type Box, boundsOf, type Placed } from "../geometry.ts";
import { doing, type Kurowire, useKurowire } from "../kurowire.ts";
import { TINTS, type Tint } from "../shapes.ts";
import styles from "./more.module.css";

/** The room around the cards, in the grid's own units. */
const AROUND = 60;
/** What one sees is framed, so far inside the edge of the drawing at least, and so much rounder than a card. */
const FRAME = { inside: 10, rounder: 3 };
/** How round a card is where no theme says it (`cards.module.css`). */
const ROUND = 14;
/** How round the cards are in the look one has chosen, in the grid's own units. */
function roundNow(): number {
	const look = document.querySelector("[data-kurowire-look]");
	const said = look === null ? "" : getComputedStyle(look).getPropertyValue("--kurowire-round-card");
	return said === "" ? ROUND : Number.parseFloat(said);
}

/** The part of `view` that is in `all`: always a whole frame, never two lines of one. */
function framed(view: Box, all: Box): Box | undefined {
	const x = Math.max(view.x, all.x + FRAME.inside);
	const y = Math.max(view.y, all.y + FRAME.inside);
	const w = Math.min(view.x + view.w, all.x + all.w - FRAME.inside) - x;
	const h = Math.min(view.y + view.h, all.y + all.h - FRAME.inside) - y;
	return w > 0 && h > 0 ? { x, y, w, h } : undefined;
}

/** Card `box` as a piece of a shape, its corners `round`. */
function pieceOf({ x, y, w, h }: Box, round: number): string {
	const [across, down] = [Math.max(0, w - 2 * round), Math.max(0, h - 2 * round)];
	const turn = (dx: number, dy: number) => `a${round} ${round} 0 0 1 ${dx * round} ${dy * round}`;
	return `M${x + round} ${y}h${across}${turn(1, 1)}v${down}${turn(-1, 1)}h${-across}${turn(-1, -1)}v${-down}${turn(1, -1)}z`;
}

/** The cards of one state or of one tint each as one shape. */
function shapesOf(
	kurowire: Kurowire,
	all: readonly Placed[],
	round: number,
): readonly { readonly tone: string; readonly tint: Tint | undefined; readonly path: string }[] {
	const { agents, cells, groups, pins } = kurowire.data;
	const tones = new Map<string, string>([
		...agents.map(({ id }): [string, string] => [id, doing(kurowire, id).tone]),
		...cells.map(({ id }): [string, string] => [id, "cell"]),
	]);
	const tints = new Map<string, Tint | undefined>([...pins, ...groups].map(({ id, tint }) => [id, tint]));
	const same = Map.groupBy(all, ({ id }) => tones.get(id) ?? tints.get(id) ?? "note");
	return [...same].map(([tone, those]) => {
		const tint = TINTS.find((each) => each === tone);
		return {
			tone: tint === undefined ? tone : "note",
			tint,
			path: those.map((one) => pieceOf(one, round)).join(""),
		};
	});
}

export function SectorMap({ onGo }: { readonly onGo: () => void }) {
	const kurowire = useKurowire();
	const { boxes, camera } = kurowire;
	// As it was when it was asked for: nothing of it moves under a finger.
	const [{ all, shapes, view, round }] = useState(() => {
		const [now, is] = [boxes.all(), roundNow()];
		return { all: now, shapes: shapesOf(kurowire, now, is), view: camera.view(), round: is };
	});
	const bounds = boundsOf(all);
	if (bounds === undefined) {
		return null;
	}
	const go = ({ clientX, clientY, currentTarget }: MouseEvent) => {
		const svg = currentTarget.querySelector("svg");
		const at = svg && new DOMPoint(clientX, clientY).matrixTransform(svg.getScreenCTM()?.inverse());
		if (at) {
			const { zoom } = camera.value;
			const { width, height } = camera.size;
			onGo();
			camera.glide({ x: at.x - width / 2 / zoom, y: at.y - height / 2 / zoom, zoom });
		}
	};
	const drawn = {
		x: bounds.x - AROUND,
		y: bounds.y - AROUND,
		w: bounds.w + 2 * AROUND,
		h: bounds.h + 2 * AROUND,
	};
	const frame = framed(view, drawn);
	return (
		<button
			aria-label="Go somewhere on the map"
			className={styles.map}
			data-kurowire-map=""
			onClick={go}
			type="button"
		>
			<svg
				aria-hidden="true"
				preserveAspectRatio="xMidYMid meet"
				viewBox={`${drawn.x} ${drawn.y} ${drawn.w} ${drawn.h}`}
			>
				{shapes.map(({ tone, tint, path }) => (
					<path d={path} data-tint={tint} data-tone={tone} key={tint ?? tone} />
				))}
				{frame === undefined ? null : (
					<rect
						className={styles.view}
						height={frame.h}
						rx={FRAME.rounder * round}
						width={frame.w}
						x={frame.x}
						y={frame.y}
					/>
				)}
			</svg>
		</button>
	);
}
