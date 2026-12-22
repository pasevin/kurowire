// What every part of the canvas's page reads: the canvas as held, the stores, and what a press may do. One context, its
// value the same while the canvas is, so a card renders for its own changes alone.

import type { SessionId, WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { Access } from "@earendil-works/pi-roam/v1/web";
import { createContext, type PointerEvent, useContext } from "react";
import type {
	Agent,
	CanvasKind,
	GitState,
	Handoff,
	Link,
	Pin,
	Schedule,
	Settings,
	Team,
	Track,
	Traffic,
} from "./contract.ts";
import type { Point, Side } from "./geometry.ts";
import type { BoxStore, CameraStore, LiveStore, StatusStore } from "./stores.ts";

export type Edit = Access<typeof CanvasKind.contract, "edit">;
export type Read = Access<typeof CanvasKind.contract, "read">;

export type Data = {
	readonly agents: readonly Agent[];
	readonly pins: readonly Pin[];
	readonly teams: readonly Team[];
	readonly tracks: readonly Track[];
	readonly links: readonly Link[];
	readonly schedules: readonly Schedule[];
	readonly settings: Settings;
	readonly handoffs: readonly Handoff[];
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
	| { readonly kind: "track" }
	| { readonly kind: "land"; readonly track: string }
	| { readonly kind: "close"; readonly track: string }
	| { readonly kind: "blueprints"; readonly saving?: boolean }
	| { readonly kind: "schedules"; readonly to?: SessionId }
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
	| { readonly kind: "team"; readonly id: string };

/** What the canvas does: one object for its life, each reading what is there when it is called. */
export type Acts = {
	readonly grab: (grab: Grab, event: PointerEvent) => void;
	readonly select: (ids: readonly string[], add?: boolean) => void;
	readonly open: (dialog: Dialog) => void;
	readonly focus: (id: string | undefined) => void;
	/** Shows track `id`, and `at` on it when given. */
	readonly show: (track: string, at?: string) => void;
	readonly remove: (ids: readonly string[], archive?: boolean) => void;
	readonly link: (a: string, b: string) => void;
	readonly unlink: (a: string, b: string) => void;
	readonly move: (ids: readonly SessionId[], track: string) => void;
	readonly team: (ids: readonly SessionId[]) => void;
	readonly ungroup: (team: string) => void;
	readonly stop: (ids: readonly SessionId[]) => void;
	/** Runs a call on the canvas, its refusal shown; whether it was done. */
	readonly run: (
		call: (edit: Edit, context: Parameters<Edit["link"]>[1]) => Promise<unknown>,
		done?: string,
	) => Promise<boolean>;
	readonly say: (text: string, undo?: () => void) => void;
	/** Puts the caret in agent `id`'s composer. */
	readonly write: (id: string) => void;
	/** Reads the tracks' git state again. */
	readonly look: () => void;
	/** Shows all of the track, once what was just made is on it. */
	readonly fit: () => void;
};

export type Relay = {
	readonly workspace: WorkspaceId;
	readonly canvas: string;
	readonly data: Data;
	readonly mayEdit: boolean;
	readonly track: string;
	readonly selected: ReadonlySet<string>;
	readonly git: ReadonlyMap<string, GitState>;
	readonly acts: Acts;
	readonly boxes: BoxStore;
	readonly camera: CameraStore;
	readonly statuses: StatusStore;
	readonly live: LiveStore;
};

export const RelayContext = createContext<Relay | undefined>(undefined);

export function useRelay(): Relay {
	const relay = useContext(RelayContext);
	if (relay === undefined) throw new Error("relay: outside a canvas");
	return relay;
}

/** What an agent does now, in a word or two: its session's state, and what it waits for. */
export function doing(
	relay: Pick<Relay, "data" | "statuses">,
	id: string,
): { readonly tone: "working" | "waiting" | "needs" | "failed" | "answered" | "idle"; readonly words: string } {
	const status = relay.statuses.of(id);
	const open = relay.data.handoffs.filter((handoff) => handoff.state === "open");
	const nameOf = (session: string) => relay.data.agents.find((agent) => agent.id === session)?.name ?? "an agent";
	const given = open.filter((handoff) => handoff.from === id).map((handoff) => nameOf(handoff.to));
	const task = open.find((handoff) => handoff.to === id);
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
export const plain = (title: string) => title.replace(/^Relay: /, "");
