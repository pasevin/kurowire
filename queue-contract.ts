// What goes on in a session, and what is said to its agent: asked by the server alone (`queue.ts` answers). Data only.

import {
	arr,
	bool,
	int,
	lit,
	method,
	nul,
	num,
	obj,
	oneOf,
	opt,
	Session,
	SessionId,
	str,
	union,
} from "@earendil-works/pi-roam/v1";
import { InputAuthor } from "@earendil-works/pi-roam/v1/harness";
import { kurowirePlugin } from "./plugin.ts";
import { AskedId } from "./questions/kept.ts";

/** How something said to an agent stands with it (`Stand` in `board/answers.ts`). */
const StandNow = union([
	obj({ kind: lit("waits") }),
	obj({ kind: lit("left"), reason: str() }),
	obj({ kind: lit("ended"), reason: str(), read: bool() }),
	obj({
		kind: lit("answered"),
		spans: arr(obj({ from: num(), to: union([num(), nul()]) })),
		words: str(),
		entry: int(),
	}),
]);

/** What goes on in a session, what waits to be read there, and what came of what was, for the server alone (`queue.ts`). */
export const Queue = kurowirePlugin.remote("queue", {
	version: 1,
	params: { session: SessionId },
	hostAddress: ({ session }) => Session({ session }),
	admission: obj({}),
	methods: {
		/** Takes what was said under `request` out before its agent reads it; `false`: it isn't there, or was read. */
		withdraw: method(obj({ request: str() }), bool()),
		/**
		 * Ends the run that began with entry `first`, if that is what goes on, and nothing else: what waits is read next,
		 * after `note`. Whether it did.
		 */
		stop: method(obj({ first: opt(int()), note: str({ min: 1, max: 2000 }) }), bool()),
		/** The first entry of the run that goes on; `null`: none does. */
		run: method(obj({}), union([int(), nul()])),
		/** Takes back request `request` that the agent raised with Pi; Pi lets only its own session do that. */
		unask: method(obj({ request: AskedId })),
		/** Which entry what was said under each of `requests` became; those that weren't read are left out. */
		read: method(obj({ requests: arr(str()) }), arr(obj({ request: str(), entry: int() }))),
		/**
		 * Says `text` to the agent as `author`, under `request`: once, however often it is asked. `alone`: in a run of its
		 * own, so that what the agent says to it is about nothing else, or in the one under way if that began before
		 * `since`, and not before it is through with each of the tasks `behind`, as far as it was given them: with what it was
		 * told of one, and with the answers to those `parts` that it gave on or asked for it. Else at its next step.
		 * `wakes`: also where its last run was stopped by a person.
		 *
		 * `said`: it has it now, or will without being asked again. `busy`: it does something else. `stopped`: nothing is
		 * said to it until it works again. `lost`: Pi doesn't know it by its request.
		 */
		say: method(
			obj({
				request: str({ min: 1, max: 200 }),
				author: InputAuthor,
				text: str({ min: 1 }),
				alone: bool(),
				behind: obj({
					tasks: arr(str()),
					parts: arr(obj({ at: num(), requests: arr(str()) })),
				}),
				since: union([num(), nul()]),
				wakes: bool(),
			}),
			oneOf("said", "busy", "stopped", "lost"),
		),
		/**
		 * How what was said under each of `requests` stands, all at one moment; those never said here are left out. One made by
		 * `runMark` is the run that began with that entry.
		 */
		stands: method(obj({ requests: arr(str()) }), arr(obj({ request: str(), stand: StandNow }))),
	},
});
