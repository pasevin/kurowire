// What a grid's contract (`contract.ts`) has for daemons: made, changed, sent now, and the commands they look with. Data
// only: every facet imports it.

import { bool, int, method, obj, opt, SessionId, str } from "@earendil-works/pi-roam/v1";
import { Command, DaemonRule, Id, MaybeCommand, Name, Outcome, Words } from "./shapes.ts";

const MAY_STAY = {
	on: opt(bool()),
	skipBusy: opt(bool()),
	/** What it runs first; `""`: nothing. Left out, it stays as it was. */
	look: opt(MaybeCommand),
};

/** What a person does, and an operator. */
export const DAEMON_METHODS = {
	putDaemon: method(
		obj({ id: opt(Id), name: Name, prompt: Words, to: SessionId, rule: DaemonRule, ...MAY_STAY }),
		obj({ id: Id }),
	),
	removeDaemon: method(obj({ id: Id })),
	/** Has it go now, whatever its time, and answers what came of it. */
	runDaemon: method(obj({ id: Id }), obj({ came: Outcome })),
};

/** An operator's alone: changes what is given of a daemon; the rest stays, its clock too. */
export const DAEMON_CHANGE = {
	changeDaemon: method(
		obj({ id: Id, name: opt(Name), prompt: opt(Words), to: opt(SessionId), rule: opt(DaemonRule), ...MAY_STAY }),
	),
};

/** A person's alone. */
export const DAEMON_LOOKS = {
	/** Lets a daemon run command `command` for agent `to` from now on, as long as that works in `place`. */
	allowLook: method(obj({ id: Id, command: Command, to: SessionId, place: obj({ machine: str(), folder: str() }) })),
	/** Runs a command once where agent `to` works, and asks nobody: what it said, how much more, and what went wrong. */
	tryLook: method(obj({ to: SessionId, command: Command }), obj({ said: str(), more: int(), error: str() })),
	/** Ends the commands of daemons that run now. */
	stopLooks: method(obj({})),
};
