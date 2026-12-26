// The sectors' git state, as the page knows it: read when the grid opens, when agents finish or sectors change, and now
// and then.

import { BACKGROUND_CONTEXT } from "@earendil-works/pi-roam/v1";
import { useEffect, useLayoutEffect, useState } from "react";
import type { Data, Read } from "../kurowire.ts";
import type { GitState } from "../shapes.ts";
import type { StatusStore } from "../stores/statuses.ts";
import type { Scene } from "./scene.ts";

/** How long after an agent finished: its last files may only be on their way. */
const AFTER = 600;
/** How often it is read anyway: files change outside Pi, too. */
const EVERY = 20_000;

/** The state of each sector, and what has it read again. */
export function useGit(read: Read | undefined, { statuses }: Scene, { agents, sectors }: Data) {
	const [states, setStates] = useState<ReadonlyMap<string, GitState>>(new Map());
	const [reader] = useState(() => new GitReader(setStates));
	useLayoutEffect(() => reader.use(read, agents), [reader, read, agents]);
	const { look } = reader;
	// A sector opened, merged or closed is looked at again.
	const changed = sectors.map(({ id, state }) => `${id} ${state}`).join();
	useEffect(() => {
		if (changed !== "") {
			look();
		}
	}, [look, changed]);
	useEffect(() => reader.follow(statuses), [reader, statuses]);
	return { states, look };
}

/** Reads the state of the sectors, one look at a time. */
class GitReader {
	readonly #onRead: (states: ReadonlyMap<string, GitState>) => void;
	#read: Read | undefined;
	#agents: Data["agents"] = [];
	/** A look goes on; one asked for meanwhile follows it. */
	#going = false;
	#again = false;

	constructor(onRead: (states: ReadonlyMap<string, GitState>) => void) {
		this.#onRead = onRead;
	}

	/** By what it reads from now on, and whose work it looks after. */
	use(read: Read | undefined, agents: Data["agents"]): void {
		this.#read = read;
		this.#agents = agents;
	}

	readonly look = (): void => {
		if (this.#going) {
			this.#again = true;
			return;
		}
		this.#going = true;
		void this.#lookOn();
	};

	async #lookOn(): Promise<void> {
		this.#again = false;
		try {
			const found = await this.#read?.inspect({}, BACKGROUND_CONTEXT);
			if (found !== undefined) {
				this.#onRead(new Map(found.map((state) => [state.sector, state])));
			}
		} catch {
			// Shown as it was; the next look tries again.
		}
		if (this.#again) {
			await this.#lookOn();
		}
		this.#going = false;
	}

	/** Looks whenever an agent is done, and now and then, until the returned call. */
	follow(statuses: StatusStore): () => void {
		let working = 0;
		let due: ReturnType<typeof setTimeout> | undefined;
		const stop = statuses.subscribe(() => {
			const now = this.#agents.filter(({ id }) => statuses.of(id).activity === "working").length;
			if (now < working) {
				clearTimeout(due);
				due = setTimeout(this.look, AFTER);
			}
			working = now;
		});
		const timer = setInterval(() => {
			if (document.visibilityState === "visible") {
				this.look();
			}
		}, EVERY);
		return () => {
			stop();
			clearTimeout(due);
			clearInterval(timer);
		};
	}
}
