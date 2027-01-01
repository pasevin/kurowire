// Reads of sessions one after the other, as each may start a process; and one that never ends holds up nobody behind it.

import { type Context, sleep, withAbortSignal } from "@earendil-works/pi-roam/v1";

/** How long one may take, in milliseconds: a process starts in that time, on a slow machine too. */
const A_TURN_MS = 20_000;

/** Given `limited`, which ends with its time: what it waits for has to end by that. */
type Read<T> = (limited: Context) => Promise<T>;

/** A line of its own: each read begins once all that were asked for before it are done, or had their time, `ms`. */
export function inLine(ms = A_TURN_MS): <T>(read: Read<T>, ctx: Context) => Promise<T> {
	/** What was asked for last, done or not. */
	let last: Promise<unknown> = Promise.resolve();
	return <T>(read: Read<T>, ctx: Context): Promise<T> => {
		const turn = async (): Promise<T> => {
			const over = new AbortController();
			const limited = withAbortSignal(over.signal, ctx);
			const late = sleep(ms, limited).then(() => {
				throw new Error("kurowire: what a session came to can't be read, it took too long");
			});
			try {
				return await Promise.race([read(limited), late]);
			} finally {
				late.catch(() => undefined);
				over.abort();
			}
		};
		const mine = last.then(turn);
		last = mine.catch(() => undefined);
		return mine;
	};
}
