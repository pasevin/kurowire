// Sectors: opened on a git worktree or in the project's folder, looked at, committed, merged and closed.

import { epochNow, invalid } from "@earendil-works/pi-roam/v1";
import { withoutCells } from "../board/changes.ts";
import { sectorHue } from "../board/hues.ts";
import { branchName, freeName } from "../board/names.ts";
import { type Board, sectorOf } from "../board.ts";
import { newId } from "../deliver.ts";
import {
	addWorktree,
	commitAll,
	commitEmpty,
	freeBranch,
	hasCommits,
	merge,
	removeWorktree,
	repositoryOf,
	type Shell,
	stateOf,
	unmergedIn,
} from "../git.ts";
import { type Project, projectAt } from "../machine.ts";
import { CORE, type GitState, type Sector } from "../shapes.ts";
import { boardOf, edit } from "../store.ts";
import { sure } from "../sure.ts";
import { counted, problemOf } from "../words.ts";
import { remove } from "./agents.ts";
import type { Actor, Site } from "./site.ts";

export interface NewSector {
	readonly name: string;
	readonly kind: "worktree" | "shared";
	readonly branch: string | undefined;
	readonly base: string | undefined;
	readonly carry: boolean;
	readonly seed: boolean;
}

/** Opens a sector: shown at once, and usable once its worktree is there (the answer waits for it). */
export async function openSector(site: Site, actor: Actor, wanted: NewSector): Promise<Sector> {
	const { grid, root } = site;
	const id = `sector-${newId()}`;
	const start = (more: Partial<Sector>) => edit(grid, (now) => withSector(now, id, wanted, more), root);
	const project = await projectAt(site, actor);
	if (wanted.kind === "shared") {
		return sure(sectorOf(await start({}), id));
	}
	const { shell, repository } = await readyFor(project, wanted.seed);
	const branch = wanted.branch ?? (await freeBranch(shell, repository.root, branchName(wanted.name)));
	await start({ branch, state: "preparing" });
	try {
		const { folder, workdir, problem } = await addWorktree(shell, {
			repository,
			branch,
			base: wanted.base,
			carry: wanted.carry,
		});
		return sure(sectorOf(await change(site, id, { state: "ready", folder, workdir, problem }), id));
	} catch (error) {
		// Nothing half made stays on the grid: the refusal says why.
		await edit(grid, (now) => ({ ...now, sectors: now.sectors.filter((sector) => sector.id !== id) }), root);
		throw error;
	}
}

/** `now` with a new sector `id`, as `wanted` and `more` say. */
const withSector = (now: Board, id: string, { name, kind }: NewSector, more: Partial<Sector>): Board => ({
	...now,
	sectors: [
		...now.sectors,
		{
			id,
			name: freeName(
				now.sectors.map((sector) => sector.name),
				name,
			),
			hue: sectorHue(now.sectors.length - 1),
			kind,
			branch: "",
			folder: "",
			workdir: "",
			state: "ready",
			problem: "",
			report: null,
			at: epochNow(),
			...more,
		},
	],
});

const change = ({ grid, root }: Site, id: string, to: Partial<Sector>) =>
	edit(
		grid,
		(now) => ({ ...now, sectors: now.sectors.map((sector) => (sector.id === id ? { ...sector, ...to } : sector)) }),
		root,
	);

/** The repository a worktree is made of, with a commit to start from; `seed`: an empty first one where it has none. */
async function readyFor(project: Project | undefined, seed: boolean) {
	if (project === undefined) {
		throw invalid(
			"args",
			"kurowire: this project has no folder of its own, so a sector can't have a worktree; make it share the folder",
		);
	}
	const { shell, folder } = project;
	const repository = await repositoryOf(shell, folder);
	if (repository === undefined) {
		throw invalid(
			"args",
			`kurowire: ${folder} is not in a git repository. Run git init there, or make the sector share the folder`,
		);
	}
	if (!(await hasCommits(shell, repository.root))) {
		if (!seed) {
			throw invalid(
				"args",
				"kurowire: the repository has no commit yet, and a branch starts from one. Make a first commit, or ask for an empty one",
			);
		}
		await commitEmpty(shell, repository.root);
	}
	return { shell, repository };
}

/** What a worktree sector's git commands need; refused for one without a worktree. */
async function worktreeOf(site: Site, actor: Actor, id: string) {
	const { board } = await boardOf(site.grid, site.root);
	const sector = sectorOf(board, id);
	if (sector === undefined) {
		throw invalid("args", "kurowire: that sector is closed already");
	}
	const project = await projectAt(site, actor);
	const repository = project === undefined ? undefined : await repositoryOf(project.shell, project.folder);
	return { sector, project, repository };
}

/** Closes a sector: its worktree and branch go, its agents' sessions are put away. Work not merged is kept in a ref. */
export async function closeSector(
	site: Site,
	actor: Actor,
	id: string,
	{ discard, squashed = false }: { readonly discard: boolean; readonly squashed?: boolean },
): Promise<string> {
	const { grid, root } = site;
	if (id === CORE) {
		throw invalid("args", "kurowire: Core is the project itself; it stays");
	}
	const { sector, project, repository } = await worktreeOf(site, actor, id);
	if (sector.state === "preparing") {
		throw invalid("args", `kurowire: ${sector.name} is still being prepared`);
	}
	const own =
		sector.kind === "worktree" && sector.folder !== "" && project !== undefined && repository !== undefined
			? { shell: project.shell, worktree: { ...sector, root: repository.root } }
			: undefined;
	if (own !== undefined && !discard && !squashed) {
		await checkMerged(own.shell, own.worktree);
	}
	const board = await change(site, id, { state: "closing" });
	try {
		// Its agents first: nothing writes in a folder that goes.
		const inIt = [...board.agents, ...board.pins].filter((each) => each.sector === id);
		await remove(
			site,
			inIt.map((each) => each.id),
			true,
		);
		const recovery = own === undefined ? "" : await removeWorktree(own.shell, { ...own.worktree, squashed });
		await edit(grid, (now) => withoutSector(now, id), root);
		return recovery;
	} catch (error) {
		await change(site, id, { state: "ready", problem: `It couldn't be closed: ${problemOf(error)}` });
		throw error;
	}
}

/** Refuses to let go of a worktree with work in it that is nowhere else. */
async function checkMerged(shell: Shell, worktree: Sector & { readonly root: string }): Promise<void> {
	const { commits, files } = await unmergedIn(shell, worktree);
	const lost = [
		commits > 0 ? counted(commits, "commit") : "",
		files.length > 0 ? counted(files.length, "uncommitted file") : "",
	].filter((each) => each !== "");
	if (lost.length > 0) {
		throw invalid(
			"args",
			`kurowire: ${worktree.name} has work that isn't merged (${lost.join(" and ")}). Merge it, or close it with discard`,
		);
	}
}

const withoutSector = (now: Board, id: string): Board => ({
	...withoutCells(
		now,
		now.cells.filter((cell) => cell.sector === id).map((cell) => cell.id),
	),
	sectors: now.sectors.filter((sector) => sector.id !== id),
});

export async function mergeSector(
	site: Site,
	actor: Actor,
	{ id, message, squash, close }: { id: string; message: string | undefined; squash: boolean; close: boolean },
): Promise<{ commit: string; into: string; closed: boolean }> {
	const { sector, project, repository } = await worktreeOf(site, actor, id);
	if (sector.kind !== "worktree" || project === undefined || repository === undefined) {
		throw invalid("args", `kurowire: ${sector.name} works in the project's own folder; there is nothing to merge`);
	}
	const words = message === undefined || message.trim() === "" ? `Merge ${sector.name}` : message;
	const merged = await merge(project.shell, { ...sector, root: repository.root, message: words, squash });
	if (close) {
		await closeSector(site, actor, id, { discard: false, squashed: squash });
	}
	return { ...merged, closed: close };
}

export async function commitSector(site: Site, actor: Actor, id: string, message: string): Promise<string> {
	const { sector, project, repository } = await worktreeOf(site, actor, id);
	if (project === undefined || repository === undefined) {
		throw invalid("args", "kurowire: there is no git repository here");
	}
	return commitAll(project.shell, sector.kind === "worktree" ? sector.folder : repository.root, message);
}

/** What is said of a sector whose git state can't be read. */
const BLANK = {
	branch: "",
	base: "",
	ahead: 0,
	behind: 0,
	dirty: 0,
	files: [],
	added: 0,
	removed: 0,
	conflicts: [],
};

/** How the sectors that are ready stand in git; `only`: these. */
export async function inspect(site: Site, actor: Actor, only: readonly string[] | undefined): Promise<GitState[]> {
	const { board } = await boardOf(site.grid, site.root);
	const sectors = board.sectors.filter((sector) => sector.state === "ready" && only?.includes(sector.id) !== false);
	const project = await projectAt(site, actor);
	const repository = project === undefined ? undefined : await repositoryOf(project.shell, project.folder);
	if (project === undefined || repository === undefined) {
		return sectors.map(({ id }) => ({ ...BLANK, sector: id, repo: false, problem: "" }));
	}
	const { shell } = project;
	const { root } = repository;
	return Promise.all(
		sectors.map(async ({ id, kind, folder, branch }) => {
			const own = kind === "worktree";
			try {
				return await stateOf(shell, { sector: id, root, folder: own ? folder : root, branch: own ? branch : "" });
			} catch (error) {
				return { ...BLANK, sector: id, repo: true, problem: problemOf(error) };
			}
		}),
	);
}
