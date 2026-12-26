// The paper gives way. It was a cloth all along, held by the nine strings. As these are wound up, it trembles with them and
// opens a little beside them; then the middle string goes, and from there the cloth tears to both sides. It flies back to
// the edges it hangs from, the torn end first and the rest after it, in folds: fastest where a string pulls at it. What
// was printed on it goes along. The light from behind catches the edge, and a few loose threads trail after that.
//
// It is drawn with WebGL: strips from the top of the picture down to the tear, and from there to its foot, with the paper
// as their picture.
import { clamp, dice, mix, part, soft } from "./easing.ts";
import { type Beats, PAPER, STRINGS, swing } from "./thread.ts";

/** A word on the paper: where its first letter stands, and in which font. */
export interface Printed {
	readonly words: string;
	readonly x: number;
	readonly y: number;
	readonly font: string;
	readonly spaced: string;
}
/** From how long before the snap on the paper is drawn here. */
export const LEAD = 0.9;
/** How long after the snap the last of it is gone. */
export const GONE = 1.6;

/** Of how many strips the cloth is, how wide each is, and of how many pieces each half of one. */
const [STRIPS, WIDE, PIECES] = [768, 3, 64];
/** It reaches out of the picture on both sides, so that no end of it is ever seen. */
const BEYOND = (STRIPS * WIDE - 1920) / 2;
/** Where it starts: at the string in the middle. */
const FIRST = { x: STRINGS[4]!.x, y: 520 } as const;
/** How fast it tears to the sides, in pixels a second; and how fast it is known along the cloth that its end is loose. */
const [RUNS, TOLD] = [3300, 4800];
/** Something that changes slowly from one place on the cloth to the next: neighbours move alike. */
const drift = (x: number, seed: number) =>
	Math.sin(x * 0.0061 + seed) * 0.6 +
	Math.sin(x * 0.0149 + seed * 2.3) * 0.28 +
	Math.sin(x * 0.0331 + seed * 4.1) * 0.12;
/** How near to one of the strings `x` is, 0 to 1. */
const held = (x: number, within: number) =>
	STRINGS.reduce((most, one) => Math.max(most, Math.exp(-(((x - one.x) / within) ** 2))), 0);
/** How far the tear is on its way to `x`: it starts round, not as a point. */
const after = (x: number) => (Math.hypot(x - FIRST.x, 130) - 130) / RUNS;
/** Where it tears at `x`: aslant, and never straight. */
const tears = (x: number) => FIRST.y + (x - FIRST.x) * 0.17 + 34 * drift(x, 1.7);
/** How long it takes from there until it is gone. */
const takes = (x: number) => 0.96 + 0.1 * drift(x, 5.2);
/** How far a loose end has come `since` it is loose, 0 to 1: with a jerk, and on. */
const flies = (since: number, takes_: number) => 1 - (1 - clamp(since / takes_)) ** 2.5;
/** Where the string pulls, the cloth is ahead of the rest of it. */
const pull = (x: number, since: number) =>
	62 * held(x, 15) * soft(part(since, 0, 0.09)) * (1 - 0.7 * part(since, 0.25, 0.8));
/** Where the edge of the cloth is at `x`: the upper half's, or the lower one's. */
function edgeAt(x: number, half: 0 | 1, t: number): number {
	const [cut, since] = [tears(x), t - after(x)];
	if (since <= 0) {
		return cut;
	}
	const gone = flies(since, takes(x));
	return half === 0 ? cut - gone * (cut + 260) - pull(x, since) : cut + gone * (1340 - cut) + pull(x, since);
}
/** How far to the side the cloth is blown at `x`, `far` from its loose end of `long`, `since` it is loose. */
function folds(x: number, far: number, long: number, since: number): number {
	const known = since - far / TOLD;
	if (known <= 0) {
		return 0;
	}
	const k = 1 - far / long;
	const grows = soft(part(known, 0, 0.26)) * Math.exp(-since * 0.8);
	const turn = x * 0.0068 + 2.8 * drift(x, 0.4);
	const large = 44 * Math.sin(far * 0.0078 - since * 7.2 + turn) * (0.2 + 0.8 * k);
	const small = 12 * Math.sin(far * 0.0172 - since * 13 + turn * 2.3 + 1.3) * (0.3 + 0.7 * k);
	// From where it started it is blown to both sides.
	const side = Math.tanh((x - FIRST.x) / 130);
	const apart = side * 165 * Math.exp(-Math.abs(x - FIRST.x) / 520) * soft(part(since, 0, 0.75)) * k ** 1.3;
	return grows * (large + small) + apart;
}
/** The threads that are loose at the edge: where, how long each trails, and how it turns. */
const LOOSE = Array.from({ length: 150 }, (_, n) => ({
	x: 12 + 1896 * ((n + 0.8 * dice(n + 11)) / 150),
	half: (n % 2) as 0 | 1,
	trails: 0.025 + 0.12 * dice(n + 31) ** 2.6,
	turn: dice(n + 51) * 6,
	wide: 0.55 + 0.5 * dice(n + 71),
}));

const VERTEX = `#version 300 es
in vec2 at; in vec2 on; in vec4 light; in vec4 more;
out vec2 paper; out vec4 tint; out vec4 how;
void main() { gl_Position = vec4(at.x / 960.0 - 1.0, 1.0 - at.y / 540.0, 0.0, 1.0); paper = on; tint = light; how = more; }`;
// how.x: across it, -1 to 1; how.y: how much of it is there; how.z: 1 where it is only light; how.w: how light falls on it.
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 paper; in vec4 tint; in vec4 how;
uniform sampler2D sheet;
out vec4 colour;
void main() {
	if (how.z > 0.5) { float k = exp(-how.x * how.x * 5.0) - 0.0067; colour = vec4(tint.rgb * k * how.y, 0.0); return; }
	// What turns away from the light is cooler, not only darker.
	vec3 is = mix(texture(sheet, paper).rgb, tint.rgb, tint.a) * pow(vec3(how.w), vec3(1.25, 1.0, 0.7));
	colour = vec4(is * how.y, how.y);
}`;
/** Of how many numbers a corner is. */
const NUMBERS = 12;

export function snap(
	canvas: HTMLCanvasElement,
	beats: Beats,
	printed: () => readonly Printed[],
	slides: (t: number) => number,
) {
	const sharp = window.devicePixelRatio;
	canvas.width = 1920 * sharp;
	canvas.height = 1080 * sharp;
	const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, preserveDrawingBuffer: true })!;
	const program = gl.createProgram();
	for (const [kind, source] of [
		[gl.VERTEX_SHADER, VERTEX],
		[gl.FRAGMENT_SHADER, FRAGMENT],
	] as const) {
		const shader = gl.createShader(kind)!;
		gl.shaderSource(shader, source);
		gl.compileShader(shader);
		if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
			throw new Error(gl.getShaderInfoLog(shader) ?? "shader");
		}
		gl.attachShader(program, shader);
	}
	gl.linkProgram(program);
	gl.useProgram(program);
	// Two halves of each strip and the light at its edge, the strings twice, the loose threads.
	const most = STRIPS * 2 * (PIECES + 1 + 4) + (STRINGS.length * 4 + LOOSE.length) * (PIECES + 1);
	const numbers = new Float32Array(most * 2 * NUMBERS);
	const order = new Uint32Array(most * 6);
	gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
	gl.bufferData(gl.ARRAY_BUFFER, numbers.byteLength, gl.DYNAMIC_DRAW);
	gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
	gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, order.byteLength, gl.DYNAMIC_DRAW);
	let offset = 0;
	for (const [name, size] of [
		["at", 2],
		["on", 2],
		["light", 4],
		["more", 4],
	] as const) {
		const where = gl.getAttribLocation(program, name);
		gl.enableVertexAttribArray(where);
		gl.vertexAttribPointer(where, size, gl.FLOAT, false, NUMBERS * 4, offset * 4);
		offset += size;
	}
	gl.enable(gl.BLEND);
	gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
	let sheet: WebGLTexture | undefined;
	/** The paper with what is printed on it. */
	const lay = () => {
		const paper = document.createElement("canvas");
		paper.width = canvas.width;
		paper.height = canvas.height;
		const pen = paper.getContext("2d")!;
		pen.scale(sharp, sharp);
		pen.fillStyle = PAPER;
		pen.fillRect(0, 0, 1920, 1080);
		pen.fillStyle = "#0a0a0c";
		for (const { words, x, y, font, spaced } of printed()) {
			pen.font = font;
			pen.letterSpacing = spaced;
			pen.fillText(words, x, y);
		}
		sheet = gl.createTexture();
		gl.bindTexture(gl.TEXTURE_2D, sheet);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, paper);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
	};

	let [at, corners, turns] = [0, 0, 0];
	/** A new strip begins with the next two corners; each two after them are a piece of it. */
	let begins = true;
	/** A corner of a strip: where it is, where on the paper that was, its colour and how much of it, and how it is lit. */
	const corner = (
		x: number,
		y: number,
		u: number,
		v: number,
		[red, green, blue]: readonly number[],
		much: number,
		across: number,
		there: number,
		glows: number,
		shade: number,
	) => {
		for (const one of [x, y, u / 1920, v / 1080, red!, green!, blue!, much, across, there, glows, shade]) {
			numbers[at++] = one;
		}
		if (++corners % 2 === 1) {
			return;
		}
		if (!begins) {
			for (const back of [4, 3, 2, 2, 3, 1]) {
				order[turns++] = corners - back;
			}
		}
		begins = false;
	};
	const [ICE, INK, CYAN] = [
		[0.86, 0.975, 1],
		[0.047, 0.051, 0.063],
		[0.21, 0.86, 1],
	] as const;

	/** Half of strip `n` of the cloth. */
	const cloth = (n: number, half: 0 | 1, t: number, slid: number, pulled: number) => {
		const middle = (n + 0.5) * WIDE - BEYOND;
		// The string that holds it: the paper trembles with that, and opens a little beside it.
		const holds = STRINGS.find((one) => Math.abs(one.x - middle) < 45);
		const own = dice(n + 200);
		const edge = half === 0 ? -80 : 1160;
		const sides = [-1, 1].map((across) => {
			const x = middle + (across * WIDE) / 2;
			return { across, x, since: t - after(x), cut: tears(x), end: edgeAt(x, half, t) };
		});
		begins = true;
		for (let piece = 0; piece <= PIECES; piece++) {
			// Closer to each other towards the torn end. 0 at the edge of the picture, 1 at that.
			const k = 1 - (1 - piece / PIECES) ** 1.7;
			for (const { across, x, since, cut, end } of sides) {
				const long = Math.abs(cut - edge);
				const far = (1 - k) * long;
				const y0 = mix(edge, cut, k);
				if (since <= 0) {
					const near = holds === undefined ? 0 : Math.exp(-(((x - holds.x) / 17) ** 2));
					const gap = 0.55 * pulled * near * (0.35 + 0.65 * own) * Math.sin((Math.PI * clamp(y0, 0, 1080)) / 1080);
					const swings = holds === undefined ? 0 : swing(beats, t + beats.snap, y0, holds.k) * near * 0.85;
					corner(x + swings - across * gap * WIDE * 0.5, y0, x - slid, y0, ICE, 0, across, 1, 0, 1);
					continue;
				}
				// The end has gone so far; what is further back is told later, and goes less far.
				const told = edgeAt(x, half, t - far / TOLD) - cut;
				const y = y0 + (k === 1 ? end - cut : told * mix(0.74, 1, k));
				const slope = (folds(x + 5, far, long, since) - folds(x - 5, far, long, since)) / 10;
				// It is brighter where it turns to the light, and cooler where it turns away. At its edge there is light behind it.
				const turned = Math.tanh(slope * 1.1);
				const shade =
					1 -
					(turned > 0 ? 0.17 : 0.07) * turned -
					0.1 * held(x, 9) * part(since, 0, 0.1) * k -
					0.05 * part(since, 0.1, 0.6);
				const rim = part(k, 0.93, 1) ** 2 * part(since, 0, 0.06);
				corner(
					x + folds(x, far, long, since),
					y,
					x - slid,
					y0,
					ICE,
					0.85 * rim,
					across,
					1,
					0,
					mix(shade, 1.08, rim),
				);
			}
		}
		if (sides[0]!.since <= 0 || sides[1]!.since <= 0) {
			return;
		}
		// The light at the edge, out over the dark.
		begins = true;
		for (const [out_, there] of [
			[-5, 0],
			[0, 0.75],
			[7, 0.3],
			[30, 0],
		] as const) {
			for (const { x, since, cut, end } of sides) {
				const long = Math.abs(cut - edge);
				const y = end + (half === 0 ? out_ : -out_);
				corner(x + folds(x, 0, long, since), y, 0, 0, CYAN, 1, 0, there * part(since, 0, 0.05), 1, 1);
			}
		}
	};
	/** A thread that is loose at the edge: along it lies where the edge was, moments ago. */
	const loose = ({ x, half, trails, turn, wide }: (typeof LOOSE)[number], t: number) => {
		const since = t - after(x);
		if (since <= 0) {
			return;
		}
		const long = Math.abs(tears(x) - (half === 0 ? -80 : 1160));
		begins = true;
		for (let piece = 0; piece <= PIECES; piece += 2) {
			const k = piece / PIECES;
			const was = Math.max(0, since - trails * k * 1.25);
			const y = edgeAt(x, half, was + after(x));
			const px =
				x +
				folds(x, 0, long, mix(since, was, 0.7)) +
				26 * k ** 1.4 * Math.sin(k * 4.2 + turn - since * 8) * part(since, 0, 0.2);
			for (const across of [-1, 1]) {
				corner(
					px + across * wide * (1 - 0.75 * k),
					y,
					0,
					0,
					ICE,
					1,
					across,
					(1 - k ** 3) * (1 - part(since, 0.55, 0.95)),
					0,
					1,
				);
			}
		}
	};
	/** Half of a string: ink over the paper, and light over the dark. `glows`: the light around it. */
	const string = (n: number, half: 0 | 1, t: number, glows: boolean) => {
		const { k: order_, x } = STRINGS[n]!;
		const since = t - after(x);
		const [cut, edge] = [tears(x), half === 0 ? -80 : 1160];
		const long = Math.abs(cut - edge);
		const own = dice(order_ + 60 + half * 13);
		begins = true;
		for (let piece = 0; piece <= PIECES; piece++) {
			const k = piece / PIECES;
			const far = (1 - k) * long;
			let [px, y] = [x, mix(edge, cut, k)];
			let [there, over] = [1, 0];
			if (since <= 0) {
				px += swing(beats, t + beats.snap, y, order_);
			} else {
				// As the cloth where it holds that; its last piece whips on its own.
				const told = edgeAt(x, half, t - far / TOLD) - cut;
				y += told * mix(0.74, 1, k) + (half === 0 ? 1 : -1) * 90 * own * k ** 6 * part(since, 0, 0.1);
				px += folds(x, far, long, since);
				px += 58 * part(since, 0, 0.09) * Math.sin(k * 11 - since * 34 + own * 6) * k ** 9 * Math.exp(-since * 1.6);
				const end = edgeAt(px, half, t);
				over = clamp((half === 0 ? y - end : end - y) / 10 + 0.5);
				there = 1 - part(since, 0.6, 0.95);
			}
			const wide = glows ? 20 : since > 0 ? mix(2.5, 1.7, part(since, 0, 0.2)) * mix(1, 0.4, k ** 9) : 2.5;
			const colour = glows ? CYAN : INK.map((ink, one) => mix(ink, ICE[one]!, over));
			for (const across of [-1, 1]) {
				corner(
					px + across * wide,
					y,
					0,
					0,
					colour,
					1,
					across,
					glows ? 0.4 * over * there : there,
					glows ? 1 : 0,
					1,
				);
			}
		}
	};

	return (when: number): void => {
		const t = when - beats.snap;
		const on = t >= -LEAD && t < GONE;
		canvas.style.display = on ? "block" : "none";
		if (!on) {
			return;
		}
		if (sheet === undefined) {
			lay();
		}
		const slid = slides(when);
		const pulled = part(t, -0.62, 0) ** 1.7;
		at = corners = turns = 0;
		for (let n = 0; n < STRIPS; n++) {
			for (const half of [0, 1] as const) {
				cloth(n, half, t, slid, pulled);
			}
		}
		for (const one of LOOSE) {
			loose(one, t);
		}
		for (const glows of [true, false]) {
			for (const n of STRINGS.keys()) {
				for (const half of [0, 1] as const) {
					string(n, half, t, glows);
				}
			}
		}
		gl.viewport(0, 0, canvas.width, canvas.height);
		gl.clearColor(0, 0, 0, 0);
		gl.clear(gl.COLOR_BUFFER_BIT);
		gl.bufferSubData(gl.ARRAY_BUFFER, 0, numbers.subarray(0, at));
		gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, order.subarray(0, turns));
		gl.drawElements(gl.TRIANGLES, turns, gl.UNSIGNED_INT, 0);
	};
}
