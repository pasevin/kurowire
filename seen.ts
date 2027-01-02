// What an operator is shown of its whole grid, by the names agents know. Data only: the contract has it, the tools too.

import { arr, bool, EpochMs, int, KindName, obj, oneOf, opt, type Static, str } from "@earendil-works/pi-roam/v1";
import { Changer, OwnPlace } from "./roles/kept.ts";
import { Brief, DaemonRule, Hue, Name, NoteScope, RolePlace, Tint } from "./shapes.ts";

/** A task between any two agents. Times are written as `2026-01-31T09:00:00.000Z`; `""`: not yet. */
export const SeenTask = obj({
	id: str(),
	title: str(),
	from: str(),
	to: str(),
	/** `waiting`: open, while its taker waits for answers itself. */
	state: oneOf("open", "waiting", "done", "failed", "cancelled"),
	since: str(),
	ended: str(),
	details: str(),
	/** The answer, or why there is none. */
	answer: str(),
});

const End = obj({ name: str(), kind: oneOf("agent", "cell", "note", "group") });

export const Overview = obj({
	uplinks: arr(obj({ a: End, b: End })),
	cells: arr(obj({ name: str(), hue: Hue, goal: str(), lead: str(), sector: str(), agents: arr(str()) })),
	/** Those the operator may open. `sector`: `""` for a global one that isn't on this grid. */
	notes: arr(
		obj({
			...{ name: str(), document: str(), kind: str(), scope: NoteScope, sector: str() },
			/** The group it is in; `""`: none. */
			group: str(),
			tint: opt(Tint),
		}),
	),
	/** Notes on one card, linked and seen as one, in this order. */
	groups: arr(obj({ name: str(), scope: oneOf("linked", "grid"), sector: str(), tint: opt(Tint), notes: arr(str()) })),
	daemons: arr(
		obj({
			id: str(),
			name: str(),
			agent: str(),
			prompt: str(),
			rule: DaemonRule,
			on: bool(),
			skipBusy: bool(),
			next: str(),
			last: str(),
			/**
			 * What came of the last turn. `skipped`: its agent was busy; `missed`: Pi was off then, or the grid frozen. Of one
			 * that looks first: `quiet`: nothing was said; `same`: what was told before; `broke`: see `error`; `stopped`: ended.
			 */
			outcome: oneOf("none", "sent", "skipped", "missed", "failed", "quiet", "same", "broke", "stopped"),
			/**
			 * The command it runs first; until it is `allowed` by a person it doesn't go at all. `moved`: it was, and its agent
			 * works somewhere else since.
			 */
			look: opt(obj({ command: str(), allowed: bool(), moved: bool(), error: str() })),
		}),
	),
	/** Whom the operator dismissed itself and can bring back, the latest first. */
	dismissed: arr(obj({ name: str(), role: str(), sector: str(), at: str() })),
});

/** A role as an agent is told of it. `outer`: of a project around this one. */
export const ToldRole = obj({
	name: str(),
	from: RolePlace,
	operator: bool(),
	/** Whether agents a person spawns start with it. */
	first: bool(),
	brief: str(),
	/** Who changed it last, and when; `""`: a default nobody changed, or nobody wrote that down. */
	changed: str(),
	/** Whether the person the operator works for may change it. */
	mayChange: bool(),
});

/** Which role an operator means: by its name, the nearest, or the one of that name kept in `of`. */
export const WhichRole = obj({ role: Name, of: opt(OwnPlace) });

/** What an operator says of a role it saves; what is left out stays as it is. */
export const RoleChange = obj({
	role: Name,
	of: opt(OwnPlace),
	name: opt(Name),
	brief: opt(Brief),
	operator: opt(bool()),
	keep: opt(OwnPlace),
	first: opt(bool()),
});
/** What came of it: `copied`: it was Kurowire's own, and this is another one of its name. */
export const RoleSaved = obj({ role: str(), from: RolePlace, did: oneOf("made", "changed", "copied") });

/** What goes with a note that is deleted, or why it may not be. */
export const NoteEnd = obj({
	id: str(),
	/** Why whoever asks may not delete it; `""`: they may. */
	why: str(),
	isGlobal: bool(),
	/** The other grids that show it and whoever asks may see, by name, and how many more there are. */
	alsoOn: arr(str()),
	others: int({ min: 0 }),
});
export type NoteEnd = Static<typeof NoteEnd>;

/** A note that was deleted, as the activity says it. */
export const DeletedNote = obj({ id: str(), at: EpochMs, name: str(), kind: KindName, by: Changer });
export type DeletedNote = Static<typeof DeletedNote>;
