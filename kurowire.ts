// What every part of the grid's page reads: the grid as held, the stores, and what a press may do. One context, its
// value the same while the grid is, so a card renders for its own changes alone.

import type { SessionId, WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { ProviderRows } from "@earendil-works/pi-roam/v1/providers";
import type { Access } from "@earendil-works/pi-roam/v1/web";
import { createContext, type PointerEvent, useCallback, useContext, useMemo, useSyncExternalStore } from "react";
import type {
	Agent,
	Cell,
	Daemon,
	GitState,
	GridKind,
	Link,
	NoteScope,
	Pin,
	Sector,
	Settings,
	Task,
	Traffic,
} from "./contract.ts";
import type { Point, Side } from "./geometry.ts";
import type { Turns } from "./glimpses.ts";
import type { BoxStore, CameraStore, GlimpseStore, LiveStore, NowStore, StatusStore } from "./stores.ts";

export type Edit = Access<typeof GridKind.contract, "edit">;
export type Read = Access<typeof GridKind.contract, "read">;

export interface Data {
	readonly agents: readonly Agent[];
	readonly pins: readonly Pin[];
	readonly cells: readonly Cell[];
	readonly sectors: readonly Sector[];
	readonly links: readonly Link[];
	readonly daemons: readonly Daemon[];
	readonly settings: Settings;
	readonly tasks: readonly Task[];
	readonly traffic: readonly Traffic[];
}

export type Dialog =
	| {
			readonly kind: "agent";
			readonly id?: SessionId;
			readonly at?: Point;
			readonly linkTo?: string;
			readonly role?: string;
			/** The cell it joins. */
			readonly cell?: string;
	  }
	| { readonly kind: "note"; readonly at?: Point; readonly linkTo?: string }
	/** A global note that would leave `others` grids of other projects. */
	| { readonly kind: "scope"; readonly id: string; readonly scope: NoteScope; readonly others: number }
	| { readonly kind: "sector" }
	| { readonly kind: "merge"; readonly sector: string }
	| { readonly kind: "close"; readonly sector: string }
	| { readonly kind: "protocols"; readonly saving?: boolean }
	| { readonly kind: "daemons"; readonly to?: SessionId }
	| { readonly kind: "settings" }
	| { readonly kind: "write"; readonly ids: readonly SessionId[]; readonly cell?: string }
	| { readonly kind: "existing"; readonly at?: Point }
	| { readonly kind: "find" }
	/** A cell to make, at `at`, or one there is. */
	| { readonly kind: "cell"; readonly id?: string; readonly at?: Point };

export type Tool = "select" | "hand";

/** What a press on a card starts. */
export type Grab =
	| { readonly kind: "move"; readonly id: string }
	| { readonly kind: "size"; readonly id: string }
	| { readonly kind: "link"; readonly id: string; readonly side: Side }
	/** An agent's row, out of its cell. */
	| { readonly kind: "pull"; readonly id: SessionId };

/** What the grid does: one object for its life, each reading what is there when it is called. */
export interface Acts {
	readonly grab: (grab: Grab, event: PointerEvent) => void;
	readonly select: (ids: readonly string[], add?: boolean) => void;
	readonly open: (dialog: Dialog) => void;
	readonly focus: (id: string | undefined) => void;
	/** Shows sector `id`, and `at` on it when given. */
	readonly show: (sector: string, at?: string) => void;
	readonly remove: (ids: readonly string[], archive?: boolean) => void;
	readonly link: (a: string, b: string) => void;
	readonly unlink: (a: string, b: string) => void;
	/** Says who sees note `id`; asks first where other projects' grids would lose it, unless told to `leave` them. */
	readonly scope: (id: string, scope: NoteScope, leave?: boolean) => void;
	readonly move: (ids: readonly SessionId[], sector: string) => void;
	readonly cell: (ids: readonly SessionId[]) => void;
	readonly ungroup: (cell: string) => void;
	/** Lets agents out of their cell, beside it. */
	readonly letOut: (ids: readonly SessionId[]) => void;
	readonly stop: (ids: readonly SessionId[]) => void;
	/** Runs a call on the grid, its refusal shown; whether it was done. */
	readonly run: (
		call: (edit: Edit, context: Parameters<Edit["link"]>[1]) => Promise<unknown>,
		done?: string,
	) => Promise<boolean>;
	/** Says it for a moment; `undo`: what its button, `act`, does. */
	readonly say: (text: string, undo?: () => void, act?: string) => void;
	/** Collapses cards to how their agents do, or opens them again. */
	readonly collapse: (ids: readonly string[], collapsed: boolean) => void;
	/** The same for every agent, new ones too. */
	readonly collapseAll: (collapsed: boolean) => void;
	/** Folds an operator's crew away behind its card, or shows it again. */
	readonly foldCrew: (operator: string, folded: boolean) => void;
	/** Lights up whom operator `id`'s card would fold away; `undefined`: nobody. */
	readonly hint: (id: string | undefined) => void;
	/** Shows an agent's conversation in its cell, or none there. */
	readonly read: (cell: string, agent: string | undefined) => void;
	/** Puts the caret in agent `id`'s composer. */
	readonly write: (id: string) => void;
	/** Reads the sectors' git state again. */
	readonly look: () => void;
	/** Shows all of the sector, once what was just made is on it. */
	readonly fit: () => void;
}

export interface Kurowire {
	readonly workspace: WorkspaceId;
	readonly grid: string;
	readonly data: Data;
	readonly mayEdit: boolean;
	readonly sector: string;
	readonly selected: ReadonlySet<string>;
	readonly hinted: ReadonlySet<string>;
	readonly git: ReadonlyMap<string, GitState>;
	readonly acts: Acts;
	readonly boxes: BoxStore;
	readonly camera: CameraStore;
	readonly statuses: StatusStore;
	readonly live: LiveStore;
}

/** What stays the same while the grid is used: a card reads this and its own part of `now`, and renders for that alone. */
export type Still = Pick<Kurowire, "workspace" | "mayEdit" | "acts" | "boxes" | "camera" | "statuses" | "live"> & {
	readonly now: NowStore<{
		readonly data: Data;
		readonly selected: ReadonlySet<string>;
		/** Who leads others, with everyone below it. */
		readonly crews: ReadonlyMap<string, readonly string[]>;
		/** Lit up: what a press would fold away. */
		readonly hinted: ReadonlySet<string>;
		/** Folded away behind who leads them. */
		readonly away: ReadonlySet<string>;
	}>;
	readonly glimpses: GlimpseStore;
	readonly turns: Turns;
	/** The models offered here, for their names and how much they hold. */
	readonly models: readonly ProviderRows[] | undefined;
};
export const StillContext = createContext<Still | undefined>(undefined);

export function useStill(): Still {
	const still = useContext(StillContext);
	if (still === undefined) {
		throw new Error("kurowire: outside a grid");
	}
	return still;
}

export const KurowireContext = createContext<Kurowire | undefined>(undefined);

export function useKurowire(): Kurowire {
	const kurowire = useContext(KurowireContext);
	if (kurowire === undefined) {
		throw new Error("kurowire: outside a grid");
	}
	return kurowire;
}

export interface Doing {
	readonly tone: "working" | "waiting" | "needs" | "failed" | "stopped" | "answered" | "idle";
	readonly words: string;
}

/** What agent `id` does now, for its card: rendered again only when that changes. */
export function useDoing(id: string): Doing {
	const { now, statuses } = useStill();
	const subscribe = useCallback(
		(listener: () => void) => {
			const stops = [now.subscribe(listener), statuses.subscribe(listener)];
			return () => {
				for (const stop of stops) {
					stop();
				}
			};
		},
		[now, statuses],
	);
	const said = useSyncExternalStore(subscribe, () => {
		const { tone, words } = doing({ data: now.value.data, statuses }, id);
		return `${tone} ${words}`;
	});
	return useMemo(() => {
		const at = said.indexOf(" ");
		return { tone: said.slice(0, at) as Doing["tone"], words: said.slice(at + 1) };
	}, [said]);
}

/** What an agent does now, in a word or two: its session's state, and what it waits for. */
export function doing(kurowire: Pick<Kurowire, "data" | "statuses">, id: string): Doing {
	const status = kurowire.statuses.of(id);
	const open = kurowire.data.tasks.filter((task) => task.state === "open");
	const agentAt = (session: string) => kurowire.data.agents.find((agent) => agent.id === session);
	const mine = agentAt(id)?.cell ?? null;
	/** Who has it, as who gave it sees them: one in another cell answers for the cell. */
	const nameOf = (session: string) => {
		const agent = agentAt(session);
		const cell = agent?.cell === mine ? undefined : kurowire.data.cells.find((each) => each.id === agent?.cell);
		return cell?.name ?? agent?.name ?? "an agent";
	};
	const given = [...new Set(open.filter((task) => task.from === id).map((task) => nameOf(task.to)))];
	const task = open.find((task) => task.to === id);
	switch (status.activity) {
		case "working":
			return { tone: "working", words: task === undefined ? "Running" : task.title };
		case "needs-you":
			return { tone: "needs", words: "Needs you" };
		case "failed":
			return { tone: "failed", words: status.reason === "" ? "Failed" : `Failed: ${status.reason}` };
		case "stopped":
			return { tone: "stopped", words: "Stopped" };
		default:
			break;
	}
	if (given.length > 0) {
		return {
			tone: "waiting",
			words: `Waiting on ${given.length > 2 ? `${given.length} agents` : given.join(" and ")}`,
		};
	}
	if (task !== undefined) {
		return { tone: "waiting", words: `Next: ${task.title}` };
	}
	if (status.activity === "answered") {
		return { tone: "answered", words: "New answer" };
	}
	return { tone: "idle", words: status.answeredAt === 0 ? "Ready" : "Done" };
}

/** What agent `agent` is, as its card says beside its name: always there, so a name is never taken for it. */
export function roleOf({ name, role, operator }: Pick<Agent, "name" | "role" | "operator">): string {
	const said = role.trim();
	if (!operator) {
		return said || "Agent";
	}
	const own = said !== "" && said.toLowerCase() !== name.toLowerCase() && !/\boperator\b/i.test(said);
	return own ? `Operator · ${said}` : said !== "" && /\boperator\b/i.test(said) ? said : "Operator";
}
