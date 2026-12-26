// The server's side of the lock on global notes (`lock.ts`): it knows which notes are global, and what each grid allows.

import { allow, constant, deny, type ThingId } from "@earendil-works/pi-roam/v1";
import { ServerRuntime } from "@earendil-works/pi-roam/v1/server";
import { runAsServer } from "../as-server.ts";
import { NoteLock } from "../contract.ts";
import { whyLocked } from "../ops/notes.ts";
import type { PluginHost } from "../root.ts";

export function serveLock(host: PluginHost): void {
	host.serve(
		NoteLock,
		(_params, _principal, { session }, self) => {
			const runtime = self.registry(ServerRuntime);
			return {
				why: ({ thing }, ctx) =>
					runAsServer(runtime.value.host, (root) => whyLocked(thing as ThingId, session, root), ctx),
			};
		},
		{
			admit: (_params, principal) =>
				constant(
					principal.kind === "worker"
						? allow({ session: principal.session })
						: deny("kurowire: for a session's agents only"),
				),
		},
	);
}
