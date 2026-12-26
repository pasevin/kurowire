// What draws on a canvas, and what is drawn with it again and again.

import { sure } from "../../sure.ts";

/** How many dots of the screen a pixel of the picture is wide: two in the large film. */
export const SHARP = window.devicePixelRatio;
export type Pen = CanvasRenderingContext2D;
export interface Point {
	readonly x: number;
	readonly y: number;
}

/** Makes `canvas` as large as the picture, and answers what draws on it. */
export function penOn(canvas: HTMLCanvasElement, settings?: CanvasRenderingContext2DSettings): Pen {
	canvas.width = 1920 * SHARP;
	canvas.height = 1080 * SHARP;
	return sure(canvas.getContext("2d", settings));
}
/** Nothing is left on it, and it draws as it did at first. */
export function wipe(pen: Pen): void {
	pen.setTransform(SHARP, 0, 0, SHARP, 0, 0);
	pen.globalAlpha = 1;
	pen.globalCompositeOperation = "source-over";
	pen.clearRect(0, 0, 1920, 1080);
}

/** A line through `points`, to be drawn or filled. */
export function trace(pen: Pen, points: readonly Point[]): void {
	pen.beginPath();
	for (const [n, { x, y }] of points.entries()) {
		// `lineTo` from nowhere is a line without a length first, and with that Chromium draws all of it another way.
		if (n === 0) {
			pen.moveTo(x, y);
		} else {
			pen.lineTo(x, y);
		}
	}
}
/** A circle, to be drawn or filled. */
export function circle(pen: Pen, x: number, y: number, radius: number): void {
	pen.beginPath();
	pen.arc(x, y, radius, 0, Math.PI * 2);
}
