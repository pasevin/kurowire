// Work done as the server, for whoever called: a person's click, an agent's tool, the engine.

import {
	BACKGROUND_CONTEXT,
	type Context,
	type Ctx,
	type PiRoamPrincipal,
	withAbortSignal,
} from "@earendil-works/pi-roam/v1";

type Root = Ctx<PiRoamPrincipal>;
interface Host {
	root<T>(fn: (root: Root) => Promise<T>, context: Context): Promise<T>;
}

/**
 * Runs `fn` as the server until `context` ends. When a grid is deleted, Pi ends the calls that still run on it inside the
 * very commit that deletes it. What such a call holds can't be let go of in there: Chord throws, nobody catches it, and
 * the server goes down. So the end is passed on a moment later, when that commit is over.
 */
export async function runAsServer<T>(host: Host, fn: (root: Root) => Promise<T>, context: Context): Promise<T> {
	const signal = context.abortSignal;
	const over = new AbortController();
	const end = () => over.abort(signal?.reason);
	const ended = () => queueMicrotask(end);
	if (signal?.aborted === true) {
		end();
	} else {
		signal?.addEventListener("abort", ended, { once: true });
	}
	try {
		return await host.root(fn, withAbortSignal(over.signal, BACKGROUND_CONTEXT));
	} finally {
		signal?.removeEventListener("abort", ended);
	}
}
