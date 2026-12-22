// What every part of the grid's page reads: the grid as held, the stores, and what a press may do. One context, its
// value the same while the grid is, so a card renders for its own changes alone.

import type { SessionId, WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { Access } from "@earendil-works/pi-roam/v1/web";
import { createContext, type PointerEvent, useContext } from "react";
import type {
	Agent,
	Cell,
	Daemon,
	GitState,
	GridKind,
	Link,
	Pin,
	Sector,
	Settings,
	Task,
	Traffic,
} from "./contract.ts";
import type { Point, Side } from "./geometry.ts";
import type { BoxStore, CameraStore, LiveStore, StatusStore } from "./stores.ts";

export type Edit = Access<typeof GridKind.contract, "edit">;
export type Read = Access<typeof GridKind.contract, "read">;

export type Data = {
	readonly agents: readonly Agent[];
	readonly pins: readonly Pin[];
	readonly cells: readonly Cell[];
	readonly sectors: readonly Sector[];
	readonly links: readonly Link[];
	readonly daemons: readonly Daemon[];
	readonly settings: Settings;
	readonly tasks: readonly Task[];
	readonly traffic: readonly Traffic[];
};

export type Dialog =
	| {
			readonly kind: "agent";
			readonly id?: SessionId;
			readonly at?: Point;
			readonly linkTo?: string;
			readonly role?: string;
	  }
	| { readonly kind: "note"; readonly at?: Point; readonly linkTo?: string }
	| { readonly kind: "sector" }
	| { readonly kind: "merge"; readonly sector: string }
	| { readonly kind: "close"; readonly sector: string }
	| { readonly kind: "protocols"; readonly saving?: boolean }
	| { readonly kind: "daemons"; readonly to?: SessionId }
	| { readonly kind: "settings" }
	| { readonly kind: "write"; readonly ids: readonly SessionId[] }
	| { readonly kind: "existing"; readonly at?: Point }
	| { readonly kind: "find" };

export type Tool = "select" | "hand";

/** What a press on a card starts. */
export type Grab =
	| { readonly kind: "move"; readonly id: string }
	| { readonly kind: "size"; readonly id: string }
	| { readonly kind: "link"; readonly id: string; readonly side: Side }
	| { readonly kind: "cell"; readonly id: string };

/** What the grid does: one object for its life, each reading what is there when it is called. */
export type Acts = {
	readonly grab: (grab: Grab, event: PointerEvent) => void;
	readonly select: (ids: readonly string[], add?: boolean) => void;
	readonly open: (dialog: Dialog) => void;
	readonly focus: (id: string | undefined) => void;
	/** Shows sector `id`, and `at` on it when given. */
	readonly show: (sector: string, at?: string) => void;
	readonly remove: (ids: readonly string[], archive?: boolean) => void;
	readonly link: (a: string, b: string) => void;
	readonly unlink: (a: string, b: string) => void;
	readonly move: (ids: readonly SessionId[], sector: string) => void;
	readonly cell: (ids: readonly SessionId[]) => void;
	readonly ungroup: (cell: string) => void;
	readonly stop: (ids: readonly SessionId[]) => void;
	/** Runs a call on the grid, its refusal shown; whether it was done. */
	readonly run: (
		call: (edit: Edit, context: Parameters<Edit["link"]>[1]) => Promise<unknown>,
		done?: string,
	) => Promise<boolean>;
	readonly say: (text: string, undo?: () => void) => void;
	/** Puts the caret in agent `id`'s composer. */
	readonly write: (id: string) => void;
	/** Reads the sectors' git state again. */
	readonly look: () => void;
	/** Shows all of the sector, once what was just made is on it. */
	readonly fit: () => void;
};

export type Kurowire = {
	readonly workspace: WorkspaceId;
	readonly grid: string;
	readonly data: Data;
	readonly mayEdit: boolean;
	readonly sector: string;
	readonly selected: ReadonlySet<string>;
	readonly git: ReadonlyMap<string, GitState>;
	readonly acts: Acts;
	readonly boxes: BoxStore;
	readonly camera: CameraStore;
	readonly statuses: StatusStore;
	readonly live: LiveStore;
};

export const KurowireContext = createContext<Kurowire | undefined>(undefined);

export function useKurowire(): Kurowire {
	const kurowire = useContext(KurowireContext);
	if (kurowire === undefined) throw new Error("kurowire: outside a grid");
	return kurowire;
}

/** What an agent does now, in a word or two: its session's state, and what it waits for. */
export function doing(
	kurowire: Pick<Kurowire, "data" | "statuses">,
	id: string,
): { readonly tone: "working" | "waiting" | "needs" | "failed" | "answered" | "idle"; readonly words: string } {
	const status = kurowire.statuses.of(id);
	const open = kurowire.data.tasks.filter((task) => task.state === "open");
	const nameOf = (session: string) => kurowire.data.agents.find((agent) => agent.id === session)?.name ?? "an agent";
	const given = open.filter((task) => task.from === id).map((task) => nameOf(task.to));
	const task = open.find((task) => task.to === id);
	switch (status.activity) {
		case "working":
			return { tone: "working", words: task === undefined ? "Working" : task.title };
		case "needs-you":
			return { tone: "needs", words: "Needs you" };
		case "failed":
			return { tone: "failed", words: status.reason === "" ? "Failed" : `Failed: ${status.reason}` };
		default:
			break;
	}
	if (given.length > 0)
		return {
			tone: "waiting",
			words: `Waiting on ${given.length > 2 ? `${given.length} agents` : given.join(" and ")}`,
		};
	if (task !== undefined) return { tone: "waiting", words: `Next: ${task.title}` };
	if (status.activity === "answered") return { tone: "answered", words: "New answer" };
	return { tone: "idle", words: status.activity === "new" && status.main === undefined ? "Ready" : "Idle" };
}

/** A command's title without the plugin's name in front, for its own menus. */
export const plain = (title: string) => title.replace(/^Kurowire: /, "");
