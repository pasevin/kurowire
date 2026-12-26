// Two canvases as large as the picture, one below the cards and one above them. Lines are drawn on the lower one, lights
// on the upper one, through the camera the cards are seen with: they are as thick as they are near.

import { sure } from "../../../sure.ts";
import { clamp, dice } from "../easing.ts";
import { find } from "../page.ts";
import { type Pen, penOn } from "../pen.ts";

// A light is hundreds of faint ones over each other: with eight bits a colour they add up to a pattern.
const FINE = { colorType: "float16" } as CanvasRenderingContext2DSettings;
export const under = penOn(find("#under"), FINE);
export const over = penOn(find("#over"), FINE);

/** How much of something so near is seen through the air: what is far away is faint. */
export const air = (k: number) => clamp((k - 0.035) / 0.2);

const GRAIN = (() => {
	const tile = document.createElement("canvas");
	tile.width = 512;
	tile.height = 512;
	const pen = sure(tile.getContext("2d"));
	const image = pen.createImageData(512, 512);
	for (let n = 0; n < image.data.length; n++) {
		image.data[n] = n % 4 === 3 ? 255 : 256 * dice(n * 0.37 + 5);
	}
	pen.putImageData(image, 0, 0);
	return tile;
})();
/**
 * A grain finer than the smallest step of a colour, another at each moment. A screen has 256 steps, and a soft light in
 * the dark is rings on it; a picture is several moments, and between them the steps are gone.
 */
export function grain(pen: Pen, t: number): void {
	const [x, y] = [Math.floor(512 * dice(t * 977)), Math.floor(512 * dice(t * 1409 + 3))];
	pen.save();
	pen.setTransform(1, 0, 0, 1, -x, -y);
	pen.globalCompositeOperation = "lighter";
	pen.globalAlpha = 1.35 / 255;
	pen.fillStyle = sure(pen.createPattern(GRAIN, "repeat"));
	pen.fillRect(0, 0, pen.canvas.width + 512, pen.canvas.height + 512);
	pen.restore();
}
