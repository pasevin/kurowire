// WebGL, which draws the strips, with the paper as their picture.

import { sure } from "../../../sure.ts";
import { ATTRIBUTES, NUMBERS, type Strips } from "./strips.ts";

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

function programOf(gl: WebGL2RenderingContext): WebGLProgram {
	const program = gl.createProgram();
	for (const [kind, source] of [
		[gl.VERTEX_SHADER, VERTEX],
		[gl.FRAGMENT_SHADER, FRAGMENT],
	] as const) {
		const shader = sure(gl.createShader(kind));
		gl.shaderSource(shader, source);
		gl.compileShader(shader);
		if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
			throw new Error(gl.getShaderInfoLog(shader) ?? "shader");
		}
		gl.attachShader(program, shader);
	}
	gl.linkProgram(program);
	return program;
}
/** Where the graphics card finds the numbers of each corner. */
function takeStrips(gl: WebGL2RenderingContext, program: WebGLProgram, { numbers, order }: Strips): void {
	gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
	gl.bufferData(gl.ARRAY_BUFFER, numbers.byteLength, gl.DYNAMIC_DRAW);
	gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
	gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, order.byteLength, gl.DYNAMIC_DRAW);
	let offset = 0;
	for (const [name, size] of ATTRIBUTES) {
		const where = gl.getAttribLocation(program, name);
		gl.enableVertexAttribArray(where);
		gl.vertexAttribPointer(where, size, gl.FLOAT, false, NUMBERS * 4, offset * 4);
		offset += size;
	}
}
function takePaper(gl: WebGL2RenderingContext, paper: HTMLCanvasElement): void {
	gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
	gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, paper);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}

/** Answers what draws `strips` on `canvas`, as they are then. */
export function glassOn(canvas: HTMLCanvasElement, strips: Strips, paper: HTMLCanvasElement): () => void {
	canvas.width = paper.width;
	canvas.height = paper.height;
	const gl = sure(canvas.getContext("webgl2", { alpha: true, antialias: true, preserveDrawingBuffer: true }));
	const program = programOf(gl);
	// biome-ignore lint/correctness/useHookAtTopLevel: this one is WebGL's, not React's.
	gl.useProgram(program);
	takeStrips(gl, program, strips);
	takePaper(gl, paper);
	gl.enable(gl.BLEND);
	gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
	gl.viewport(0, 0, canvas.width, canvas.height);
	gl.clearColor(0, 0, 0, 0);
	return () => {
		gl.clear(gl.COLOR_BUFFER_BIT);
		gl.bufferSubData(gl.ARRAY_BUFFER, 0, strips.numbers.subarray(0, strips.corners * NUMBERS));
		gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, strips.order.subarray(0, strips.turns));
		gl.drawElements(gl.TRIANGLES, strips.turns, gl.UNSIGNED_INT, 0);
	};
}
