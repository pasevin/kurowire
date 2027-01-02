// What becomes of what runs in the background as its agents are stopped, removed, merged or closed: it goes on, unless it
// is ended along. And the way to end all of it at once.

import { type ReactNode, useState } from "react";
import { Toggle } from "../dialogs/frame.tsx";
import { doing, type Edit, useKurowire } from "../kurowire.ts";
import { usePhone } from "../phone/form.ts";
import type { Daemon } from "../shapes.ts";
import { useStatuses } from "../stores/statuses.ts";
import { firstOf } from "../words.ts";
import { useRunning } from "./book.ts";

/** A line for what runs of agents `ids`, and a switch to end that too; `also`: whether it is on. */
export function RunEnds({
	ids,
	also,
	onAlso,
	lost = "",
}: {
	readonly ids: readonly string[];
	readonly also: boolean;
	readonly onAlso: (also: boolean) => void;
	/** What it goes on without. */
	readonly lost?: string;
}): ReactNode {
	const running = useRunning(ids);
	const isPhone = usePhone();
	if (running.length === 0) {
		return null;
	}
	const one = running.length === 1;
	const names = firstOf(running.map(({ name }) => name));
	const fate = fateOf(one, also, lost);
	const ends = (label: string, hint?: string) => (
		<Toggle checked={also} label={label} name="runs" onChange={onAlso} {...(hint === undefined ? {} : { hint })} />
	);
	return (
		<div data-kurowire-run-ends="">
			{isPhone ? (
				ends("What runs in the background too", `${names} ${fate}`)
			) : (
				<>
					<p>
						{names} {one ? "runs" : "run"} in the background{also ? ` and ${fate} too.` : `, and ${fate}.`}
					</p>
					{ends(one ? "End it too" : "End them too")}
				</>
			)}
		</div>
	);
}

/** What becomes of `one` or of several; `lost`: what they go on without. */
function fateOf(one: boolean, also: boolean, lost: string): string {
	if (also) {
		return one ? "ends" : "end";
	}
	return `${one ? "goes" : "go"} on${lost === "" ? "" : ` ${lost}`}`;
}

/** Ends all that runs of agents `ids`. */
export function useEndRuns(ids: readonly string[]) {
	const running = useRunning(ids);
	return async (edit: Edit, ctx: Parameters<Edit["stopRuns"]>[1]) => {
		if (running.length > 0) {
			await edit.stopRuns({ ids: running.map(({ run }) => run.id) }, ctx);
		}
	};
}

/** That the commands of `daemons` end too. */
export const LooksEnd = ({ daemons }: { readonly daemons: readonly Pick<Daemon, "name">[] }): ReactNode =>
	daemons.length === 0 ? null : (
		<p>
			{firstOf(daemons.map(({ name }) => name))} {daemons.length === 1 ? "runs its command" : "run their commands"}{" "}
			now, and {daemons.length === 1 ? "that ends" : "those end"} too.
		</p>
	);

/** All that goes on on the grid: who is at work, whose runs there are behind them, and the way to end every one. */
export function useAllRuns() {
	const kurowire = useKurowire();
	const { acts, data, statuses } = kurowire;
	useStatuses(statuses);
	const working = data.agents.filter(({ id }) => doing(kurowire, id).tone === "working");
	const everybody = data.runs.map(({ session }) => session);
	const looking = data.daemons.filter(({ look }) => look !== undefined && look.since !== null);
	// It is there to end everything: what goes on behind them too.
	const [also, setAlso] = useState(true);
	const endRuns = useEndRuns(everybody);
	return {
		working,
		/** Whose runs in the background there are. */
		everybody,
		/** Whether those end too. */
		also,
		setAlso,
		/** Whether there is nothing to end, as it is set. */
		isNothing: working.length === 0 && looking.length === 0 && !also,
		/** The daemons whose commands run. */
		looking,
		end: () =>
			void acts.run(async (edit, ctx) => {
				await (working.length === 0 ? undefined : edit.stop({ ids: working.map(({ id }) => id) }, ctx));
				await (also ? endRuns(edit, ctx) : undefined);
				await edit.stopLooks({}, ctx);
			}, "Every run ended"),
	};
}
