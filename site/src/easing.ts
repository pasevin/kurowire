// How things move: numbers from 0 to 1, and what is made of them.

export const clamp = (value: number, low = 0, high = 1) => Math.max(low, Math.min(high, value));
/** How far `t` is from `a` to `b`: 0 to 1. */
export const part = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
/** What is `k` of the way from `a` to `b`. */
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** Slow at both ends. */
export const soft = (k: number) => k * k * (3 - 2 * k);
/** Off at once, and slower and slower. */
export const out = (k: number) => 1 - (1 - k) ** 3;
