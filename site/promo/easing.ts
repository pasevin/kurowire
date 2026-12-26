// How things move: numbers from 0 to 1, and what is made of them.

import { sure } from "../../sure.ts";

export type Pair = readonly [number, number];

export const clamp = (value: number, low = 0, high = 1) => Math.max(low, Math.min(high, value));
/** How far `t` is from `a` to `b`: 0 to 1. */
export const part = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const out = (k: number) => 1 - (1 - k) ** 4;
export const inOut = (k: number) => (k < 0.5 ? 8 * k ** 4 : 1 - (-2 * k + 2) ** 4 / 2);
export const soft = (k: number) => k * k * (3 - 2 * k);
/** Over its mark and back: something that lands. */
export const spring = (k: number) =>
	k <= 0 || k >= 1 ? clamp(k) : 1 + 2 ** (-10 * k) * Math.sin((k * 8 - 0.75) * ((2 * Math.PI) / 3));
/** What lands hard shakes for a moment: how far, from -1 to 1. */
export const shake = (since: number) => Math.exp(-since * 7) * Math.sin(since * 58);
/** The same "random" number for the same `n`. */
export const dice = (n: number) => {
	const x = Math.sin(n * 127.1 + 311.7) * 43_758.5453;
	return x - Math.floor(x);
};

/** What it is at `t`: `first`, and from each of the moments on what stands beside that. */
export const stepped = <T>(t: number, first: T, ...steps: readonly (readonly [at: number, is: T])[]): T => {
	const last = steps.findLast(([at]) => t >= at);
	return last === undefined ? first : last[1];
};
/** What stands at `at` between the points of `line`, straight from one to the next. */
export const along = (line: readonly Pair[], at: number): number => {
	const next = line.findIndex(([x]) => x > at);
	if (next <= 0) {
		// Before the first of them (0), or past the last (-1).
		return sure(line.at(next))[1];
	}
	const [a, b] = [sure(line[next - 1]), sure(line[next])];
	return mix(a[1], b[1], (at - a[0]) / (b[0] - a[0]));
};
/** The same in one curve, without a stop at any of the points and never past one (Fritsch and Carlson). */
export function through(line: readonly Pair[], at: number): number {
	const next = line.findIndex(([x]) => x > at);
	if (next <= 0) {
		return sure(line.at(next))[1];
	}
	const slope = (n: number) => {
		const [a, b] = [sure(line[n]), sure(line[n + 1])];
		return (b[1] - a[1]) / (b[0] - a[0]);
	};
	/** How steep the curve is at point `n`: flat at both ends, and where it turns back. */
	const tangent = (n: number) => {
		if (n === 0 || n === line.length - 1) {
			return 0;
		}
		const [a, b] = [slope(n - 1), slope(n)];
		return a * b <= 0 ? 0 : Math.sign(a) * Math.min(Math.abs(a + b) / 2, 3 * Math.abs(a), 3 * Math.abs(b));
	};
	const [a, b] = [sure(line[next - 1]), sure(line[next])];
	const long = b[0] - a[0];
	const k = (at - a[0]) / long;
	return (
		(2 * k ** 3 - 3 * k ** 2 + 1) * a[1] +
		(k ** 3 - 2 * k ** 2 + k) * (tangent(next - 1) * long) +
		(3 * k ** 2 - 2 * k ** 3) * b[1] +
		(k ** 3 - k ** 2) * (tangent(next) * long)
	);
}

/** The moment a picture begins: what is written stands still while its shutter is open. Two over each other can't be read. */
export const held = (t: number) => Math.floor(t * 60 + 1e-6) / 60;
/** How many of `sorted` are no more than `most`. */
export const upTo = (sorted: readonly number[], most: number) => {
	const next = sorted.findIndex((one) => one > most);
	return next < 0 ? sorted.length : next;
};
export const thousands = (n: number) => Math.round(n).toLocaleString("en-US");
