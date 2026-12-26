// What an operator does with sectors, where a person lets it.

import { arr, bool, described, obj, opt, str } from "@earendil-works/pi-roam/v1";
import type { HarnessTool } from "@earendil-works/pi-roam/v1/worker/harness";
import { TOOLS } from "../briefing.ts";
import { GitState, Name } from "../shapes.ts";
import { SectorName, sectorNamed } from "./names.ts";
import { gridTool, type Held, scripted } from "./on-grid.ts";

/** Opens one: the other thing an operator has at hand. */
export const openSectorTool = (held: Held): HarnessTool =>
	gridTool(held, {
		name: TOOLS.openSector,
		direct: true,
		description:
			"Opens a sector, a grid of its own in this project: with a git worktree, its own branch in its own folder, ready to run, so what " +
			"agents change there touches nobody else's files; or sharing the project's folder. Answers once it is ready for agents.",
		parameters: obj({
			name: described(Name, "Its name: what it is for, in a few words."),
			branch: opt(described(str({ min: 1, max: 200 }), "The branch's name; left out: made from the sector's.")),
			from: opt(
				described(str({ min: 1, max: 200 }), "The branch or commit it starts from; left out: the project's now."),
			),
			sharesFolder: opt(described(bool(), "No worktree: its agents work in the project's own folder.")),
		}),
		answers: obj({ name: str(), branch: str(), folder: str(), problem: str() }),
		run: async ({ name: wanted, branch: called, from, sharesFolder }, { use, ctx }) => {
			const { name, branch, workdir, problem } = await use.openSector(
				{
					name: wanted,
					kind: sharesFolder === true ? "shared" : "worktree",
					...(called === undefined ? {} : { branch: called }),
					...(from === undefined ? {} : { base: from }),
				},
				ctx,
			);
			return { name, branch, folder: workdir, problem };
		},
	});

/** What there is in scripts for the sectors that are open. */
export const sectorTools = (held: Held): HarnessTool[] => [
	gridTool(held, {
		...scripted("inspect"),
		description:
			"How sectors stand in git: commits ahead of and behind the project's branch, uncommitted files, lines changed, and the " +
			"files that would conflict if it were merged now. Every sector, or the one named.",
		parameters: obj({ sector: opt(SectorName) }),
		answers: arr(GitState),
		replay: "safe",
		run: ({ sector }, { use, desk, ctx }) =>
			use.inspect(sector === undefined ? {} : { sectors: [sectorNamed(desk, sector)] }, ctx),
	}),
	gridTool(held, {
		...scripted("commit"),
		description: "Commits everything uncommitted in a sector, for when its agents left work behind.",
		parameters: obj({ sector: SectorName, message: str({ min: 1, max: 5000 }) }),
		answers: obj({ commit: str() }),
		run: ({ sector, message }, { use, desk, ctx }) =>
			use.commitSector({ id: sectorNamed(desk, sector), message }, ctx),
	}),
	gridTool(held, {
		...scripted("close_sector"),
		description:
			"Closes a sector: its worktree and branch go, its agents are archived. Refused while it has work that isn't merged, unless " +
			"`discard: true`; that work is then kept under the git ref answered as `recovery`.",
		parameters: obj({ sector: SectorName, discard: opt(bool()) }),
		answers: obj({ recovery: str() }),
		run: ({ sector, discard }, { use, desk, ctx }) =>
			use.closeSector({ id: sectorNamed(desk, sector), ...(discard === undefined ? {} : { discard }) }, ctx),
	}),
];

/** Merges one: only where a person lets operators do that. */
export const mergeTool = (held: Held): HarnessTool =>
	gridTool(held, {
		...scripted("merge_sector"),
		description:
			"Merges a sector into the project's branch. Refused, changing nothing, with uncommitted work or a conflict. " +
			"`squash`: as one commit; `close`: closes the sector after. Never pushes.",
		parameters: obj({
			sector: SectorName,
			message: opt(str({ max: 5000 })),
			squash: opt(bool()),
			close: opt(bool()),
		}),
		answers: obj({ commit: str(), into: str(), closed: bool() }),
		run: ({ sector, ...how }, { use, desk, ctx }) => use.mergeSector({ id: sectorNamed(desk, sector), ...how }, ctx),
	});
