// The project a grid is in, as its server code works on it: where its agents work, and commands on that machine.

import {
	type Caller,
	type Ctx,
	type FolderPath,
	forbidden,
	type PiRoamPrincipal,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import type { MachineId } from "@earendil-works/pi-roam/v1/environments";
import { Things } from "@earendil-works/pi-roam/v1/server";
import {
	checkMachine,
	type MachineKeep,
	machineAnswer,
	reachMachine,
} from "@earendil-works/pi-roam/v1/server/environments";
import { nearestDefaults } from "@earendil-works/pi-roam/v1/server/sessions";
import type { Shell } from "./git.ts";

/** A project's own folder, its machine, and commands there. */
export interface Project {
	readonly machine: MachineId;
	readonly folder: FolderPath;
	readonly shell: Shell;
}

/**
 * The project at `place`, for `caller`, who must be let work on its machine (`from`: where they are let in, an agent's
 * own session); `undefined`: its sessions have no folder of their own (each a scratch folder).
 */
export async function projectAt(
	place: WorkspaceId,
	caller: Caller,
	from: WorkspaceId,
	keep: MachineKeep,
	root: Ctx<PiRoamPrincipal>,
): Promise<Project | undefined> {
	const { location } = await nearestDefaults(place, root);
	if (location === null || location.kind !== "folder") {
		return undefined;
	}
	const { machine, folder } = location.location;
	const things = await root.get(Things, {});
	checkMachine(machine, caller, await machineAnswer(things, from, machine, caller, root));
	const host = await reachMachine(things, keep, place, machine, root);
	if (host === undefined) {
		throw forbidden("kurowire: the project's machine can't be reached");
	}
	if (host.platform !== "posix") {
		return { machine, folder, shell: async () => ({ code: 1, out: "", err: "Sectors need macOS or Linux" }) };
	}
	const shell: Shell = async (argv, cwd, options) => {
		let [out, err] = ["", ""];
		const done = await host.env.exec(
			argv,
			{
				cwd,
				timeout: options?.timeoutMs ?? 60_000,
				// Nothing waits on a person, and an agent's own git never waits on a look of ours.
				env: {
					GIT_TERMINAL_PROMPT: "0",
					GIT_OPTIONAL_LOCKS: "0",
					GIT_PAGER: "cat",
					GIT_EDITOR: "true",
					LC_ALL: "C",
				},
				onOutput: (text, _context, info) => {
					if (info.stream === "stderr") {
						err = (err + text).slice(-16_384);
					} else if (out.length < 32 * 1024 * 1024) {
						out += text;
					}
				},
			},
			root,
		);
		if (done.ok) {
			return { code: done.value.exitCode, out, err };
		}
		return {
			code: 127,
			out,
			err: done.error.code === "spawn_error" ? `${argv[0]} is not installed there` : done.error.message,
		};
	};
	return { machine, folder, shell };
}
