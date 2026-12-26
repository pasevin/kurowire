// Strips of triangles, corner by corner, as the graphics card takes them: numbers for each corner, and the order in which
// three of them each make a triangle.

/** What a corner is made of: attributes of the shader (glass.ts), of so many numbers each; and how many that is. */
export const ATTRIBUTES = [
	["at", 2],
	["on", 2],
	["light", 4],
	["more", 4],
] as const;
export const NUMBERS = 12;
/** Red, green and blue, 0 to 1. */
export type Light = readonly [red: number, green: number, blue: number];
/** The light from behind, where it falls on an edge or a thread; and where there is nothing it falls on. */
export const [ICE, CYAN]: readonly [Light, Light] = [
	[0.86, 0.975, 1],
	[0.21, 0.86, 1],
];

export class Strips {
	readonly numbers: Float32Array;
	readonly order: Uint32Array;
	/** How many corners there are, and how many of them the triangles take. */
	corners = 0;
	turns = 0;
	#begins = true;
	/** `most`: the most corners there will ever be. */
	constructor(most: number) {
		this.numbers = new Float32Array(most * NUMBERS);
		this.order = new Uint32Array(most * 3);
	}
	clear(): void {
		this.corners = 0;
		this.turns = 0;
	}
	/** A new strip begins with the next two corners; each two after them are a piece of it. */
	begin(): void {
		this.#begins = true;
	}
	/**
	 * A corner of the paper, which was at `u`, `v` when it was whole. `across`: on which side of its strip it is, -1 or 1;
	 * `rim`: how much of it is only light; `shade`: how light falls on it, 1 as on the whole one.
	 */
	paper(x: number, y: number, u: number, v: number, across: number, rim: number, shade: number): void {
		const [red, green, blue] = ICE;
		this.#add([x, y, u / 1920, v / 1080, red, green, blue, rim, across, 1, 0, shade]);
	}
	/** A corner of something in one colour, `there` of it. `glows`: it is only light. */
	plain(x: number, y: number, [red, green, blue]: Light, across: number, there: number, glows = false): void {
		this.#add([x, y, 0, 0, red, green, blue, 1, across, there, glows ? 1 : 0, 1]);
	}
	/** Both sides of a thread at `x`, `half` of it to each. */
	thread(x: number, y: number, half: number, light: Light, there: number, glows = false): void {
		this.plain(x - half, y, light, -1, there, glows);
		this.plain(x + half, y, light, 1, there, glows);
	}
	#add(numbers: readonly number[]): void {
		this.numbers.set(numbers, this.corners * NUMBERS);
		this.corners += 1;
		if (this.corners % 2 === 1) {
			return;
		}
		if (!this.#begins) {
			const n = this.corners;
			this.order.set([n - 4, n - 3, n - 2, n - 2, n - 3, n - 1], this.turns);
			this.turns += 6;
		}
		this.#begins = false;
	}
}
