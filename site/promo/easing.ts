// How things move: numbers from 0 to 1, and what is made of them.

export const clamp = (value: number, low = 0, high = 1) => Math.max(low, Math.min(high, value));
/** How far `t` is from `a` to `b`: 0 to 1. */
export const part = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const out = (k: number) => 1 - (1 - k) ** 4;
export const inOut = (k: number) => (k < 0.5 ? 8 * k ** 4 : 1 - (-2 * k + 2) ** 4 / 2);
export const soft = (k: number) => k * k * (3 - 2 * k);
/** Over its mark and back: something that lands. */
export const spring = (k: number) =>
	k <= 0 ? 0 : k >= 1 ? 1 : 1 + 2 ** (-10 * k) * Math.sin((k * 8 - 0.75) * ((2 * Math.PI) / 3));
/** The same "random" number for the same `n`. */
export const dice = (n: number) => {
	const x = Math.sin(n * 127.1 + 311.7) * 43_758.5453;
	return x - Math.floor(x);
};
/** What stands at `at` between the points of `line`, straight from one to the next. */
export const along = (line: readonly (readonly [number, number])[], at: number): number => {
	const next = line.findIndex(([x]) => x > at);
	if (next === 0) {
		return line[0]![1];
	}
	if (next < 0) {
		return line.at(-1)![1];
	}
	const [a, b] = [line[next - 1]!, line[next]!];
	return mix(a[1], b[1], (at - a[0]) / (b[0] - a[0]));
};
/** The moment a picture begins: what is written stands still while its shutter is open. Two over each other can't be read. */
export const held = (t: number) => Math.floor(t * 60 + 1e-6) / 60;
export const thousands = (n: number) => Math.round(n).toLocaleString("en-US");
