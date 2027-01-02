// `issues full`: the full list before a release, by one command. What GitHub's machines can do is done there, what needs this Mac
// one after the other, and it ends with one page: what is green, what is red and what nobody ran. Broken off or asked again for
// the same commit it goes on: what is green isn't done twice.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gitIn } from "./git.ts";
import type { Check, Verdict } from "./rules.ts";
import { noted } from "./what-to-test.ts";

/** What came of a check. */
export interface Came {
	/** `broken off`: GitHub had no machine for it, or ended it: that says nothing of what it checks. */
	readonly is: "green" | "red" | "broken off";
	/** Where that can be seen. */
	readonly see: string;
	/** It was red before, and nothing else was changed: it may be again. */
	readonly wasRed?: true;
}
/** By a check's id. */
export type Results = Readonly<Record<string, Came>>;

/** What it needs from around it. */
export interface Hands {
	readonly repo: string;
	/** Where what came of it is kept, outside the repository. */
	readonly home: string;
	/** Runs a program and gives what it printed; `undefined`: it failed. */
	readonly ask: (command: string, args: readonly string[], input?: string) => string | undefined;
	/** Runs a program whose words go to the screen; whether it ended well. */
	readonly does: (command: string, args: readonly string[], cwd?: string) => boolean;
	/** Sends the tree of a commit to a branch, as one commit, unless it says what nobody should read. */
	readonly send: (commit: string, branch: string) => void;
	/** The version of the Pi that is installed here. */
	readonly pi: () => string;
	readonly rest: (ms: number) => Promise<unknown>;
	readonly say: (words: string) => void;
}

/** What is wrong, said to whoever ran the command: it stops there. */
export class Red extends Error {}

export const VERIFY = ".agents/skills/verify-kurowire/verify";
const PAUSE = 20_000;
const MINUTE = 60_000;
/** How long GitHub may take for all of it. */
const LASTS = 90 * MINUTE;
/** How long until both runs are there once their branch is. */
const BEGINS = 3 * MINUTE;
/** The workflows a branch starts. In the first a job belongs to the check its name begins with; all of the second is one. */
const [LIST, PAGE] = ["The full list", "The page"];

interface Run {
	readonly databaseId: number;
	readonly workflowName: string;
	readonly status: string;
	readonly url: string;
}
interface Job {
	readonly name: string;
	readonly status: string;
	readonly conclusion: string;
	readonly url: string;
}

const folderOf = ({ home }: Hands, commit: string) => join(home, `full-${commit}`);

/** What is known of a commit; nothing yet where nobody asked. */
export function resultsOf(hands: Hands, commit: string): Results {
	try {
		return JSON.parse(readFileSync(join(folderOf(hands, commit), "results.json"), "utf8")) as Results;
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === "ENOENT") {
			return {};
		}
		throw error;
	}
}
function keep(hands: Hands, commit: string, came: Results): void {
	const folder = folderOf(hands, commit);
	const before = resultsOf(hands, commit);
	const all: Record<string, Came> = { ...before };
	for (const [id, now] of Object.entries(came)) {
		const wasRed = now.is === "green" && (before[id]?.is === "red" || before[id]?.wasRed === true);
		all[id] = wasRed ? { ...now, wasRed } : now;
	}
	mkdirSync(folder, { recursive: true });
	writeFileSync(join(folder, "results.json.new"), JSON.stringify(all, null, "\t"));
	renameSync(join(folder, "results.json.new"), join(folder, "results.json"));
}

/** What ends the first word of a job's name. */
const PART = /[ /]/u;
/** What the jobs of both workflows say of the checks on GitHub. One that isn't through, or never began, says nothing. */
export function cameOf(checks: readonly Check[], list: readonly Job[], page: readonly Job[]): Results {
	const of = (id: string) =>
		id === "page" ? page : list.filter(({ name }) => name.split(PART)[0] === id && !name.endsWith("/ changeset"));
	return Object.fromEntries(
		checks.flatMap(({ id }): [string, Came][] => {
			const jobs = of(id);
			if (jobs.length === 0 || jobs.some(({ status }) => status !== "completed")) {
				return [];
			}
			const bad = jobs.filter(({ conclusion }) => conclusion !== "success");
			const red = bad.find(({ conclusion }) => conclusion !== "cancelled");
			const see = (red ?? bad[0] ?? jobs[0])?.url ?? "";
			if (red !== undefined) {
				return [[id, { is: "red", see }]];
			}
			return [[id, { is: bad.length === 0 ? "green" : "broken off", see }]];
		}),
	);
}

/** Whether nobody knows yet what comes of it. */
const isOpen = (came: Came | undefined): boolean => came === undefined || came.is === "broken off";

/** What is said of one check. */
const lineOf = ({ id, what, because }: Check, came: Came | undefined): string =>
	[
		`- **${id}**: ${what}`,
		...(because === undefined ? [] : [`On top, because ${because}`]),
		...(came?.wasRed ? ["RED THE TIME BEFORE, on the same commit"] : []),
		...(came?.is === "broken off" ? ["Broken off"] : []),
		...(came === undefined ? [] : [came.see]),
	].join(". ");

/** One page of it all. */
export function pageOf(commit: string, verdict: Verdict, results: Results, folder: string): string {
	const sorts = [
		["Red", verdict.checks.filter(({ id }) => results[id]?.is === "red")],
		["Not run", verdict.checks.filter((each) => each.by !== "people" && isOpen(results[each.id]))],
		["Left for somebody to do: no machine can", verdict.checks.filter(({ by }) => by === "people")],
		["Green", verdict.checks.filter(({ id }) => results[id]?.is === "green")],
	] as const;
	const [[, red], [, open], , [, green]] = sorts;
	return [
		`# The full list for ${commit}: ${green.length} green, ${red.length} red, ${open.length} not run`,
		...sorts.flatMap(([title, checks]) =>
			checks.length === 0 ? [] : ["", `## ${title}`, "", ...checks.map((check) => lineOf(check, results[check.id]))],
		),
		"",
		`Pictures and proofs: ${folder}`,
		noted(verdict),
		"",
	].join("\n");
}

const runsOn = ({ ask }: Hands, branch: string): readonly Run[] => {
	const fields = "databaseId,workflowName,status,url";
	return JSON.parse(ask("gh", ["run", "list", "--branch", branch, "--json", fields]) ?? "[]") as readonly Run[];
};
interface Stand {
	readonly status: string;
	readonly jobs: readonly Job[];
}
/** How a run stands; where GitHub doesn't answer, nothing is known of it. */
function standOf({ ask }: Hands, { databaseId }: Run): Stand {
	const said = ask("gh", ["run", "view", String(databaseId), "--json", "status,jobs"]);
	return said === undefined ? { status: "unknown", jobs: [] } : (JSON.parse(said) as Stand);
}
/** Takes a branch on GitHub away; it may be gone already. */
const drop = ({ ask }: Hands, branch: string) =>
	ask("git", ["push", "--quiet", "--no-verify", "origin", "--delete", branch]);

/** Starts both workflows for a commit, or goes on with those there are. `isAfresh`: where those are through, they run once more. */
async function begun(hands: Hands, commit: string, branch: string, isAfresh: boolean): Promise<readonly [Run, Run]> {
	const before = runsOn(hands, branch);
	const isAnew = before.length === 0 || (isAfresh && before.every(({ status }) => status === "completed"));
	if (isAnew) {
		if (hands.ask("gh", ["auth", "status"]) === undefined) {
			throw new Red("gh isn't signed in, or there is no network");
		}
		drop(hands, branch);
		hands.send(commit, branch);
	}
	const old = new Set(isAnew ? before.map(({ databaseId }) => databaseId) : []);
	for (let waited = 0; waited < BEGINS; waited += PAUSE) {
		const runs = runsOn(hands, branch).filter(({ databaseId }) => !old.has(databaseId));
		const [list, page] = [LIST, PAGE].map((name) => runs.find(({ workflowName }) => workflowName === name));
		if (list !== undefined && page !== undefined) {
			return [list, page];
		}
		await hands.rest(PAUSE);
	}
	throw new Red(`GitHub didn't begin on ${branch}`);
}

/** Has GitHub's machines do their part, and keeps what comes of each check as it comes. */
async function onGitHub(hands: Hands, commit: string, checks: readonly Check[]): Promise<void> {
	const branch = `try/full-${commit}-on-${hands.pi()}`;
	const isAfresh = checks.some(({ id }) => resultsOf(hands, commit)[id] !== undefined);
	const [list, page] = await begun(hands, commit, branch, isAfresh);
	hands.say(`On GitHub's machines: ${list.url}\n${page.url}`);
	const said = new Set<string>();
	for (let waited = 0; ; waited += PAUSE) {
		const [listed, paged] = [standOf(hands, list), standOf(hands, page)];
		const came = cameOf(checks, listed.jobs, paged.jobs);
		keep(hands, commit, came);
		for (const [id, { is }] of Object.entries(came).filter(([each]) => !said.has(each))) {
			said.add(id);
			hands.say(`${id}: ${is}`);
		}
		if (listed.status === "completed" && paged.status === "completed") {
			break;
		}
		if (waited >= LASTS) {
			throw new Red(`GitHub isn't through after ${LASTS / MINUTE} minutes. Asked again, it waits on.`);
		}
		await hands.rest(PAUSE);
	}
	const to = join(folderOf(hands, commit), "github");
	hands.does("gh", ["run", "download", String(list.databaseId), "--pattern", "pictures-*", "--dir", to]);
	// The last thing: until then it can be gone on with.
	drop(hands, branch);
}

/** Whether what lies here is still that commit and nothing else: what runs on the Mac takes the files as they are. */
export function isStill(repo: string, commit: string): boolean {
	const git = gitIn(repo);
	return git("status", "--porcelain") === "" && git("rev-parse", "HEAD").startsWith(commit);
}

/** What this Mac has to do, one after the other. */
function onMac(hands: Hands, commit: string, checks: readonly Check[]): void {
	for (const { id, run = [] } of checks) {
		if (!isStill(hands.repo, commit)) {
			throw new Red(`The files here aren't ${commit} any more, so ${id} would test something else`);
		}
		hands.say(`${id}, on this Mac: verify ${run.join(" ")}`);
		const isGood = hands.does(VERIFY, run);
		if (!isStill(hands.repo, commit)) {
			throw new Red(`The files changed while ${id} ran: it has to run again`);
		}
		keep(hands, commit, { [id]: { is: isGood ? "green" : "red", see: "~/.cache/verify-kurowire" } });
	}
}

/** Which machines are asked: GitHub's, this Mac, or nobody's, to read the page alone. */
export type Where = "github" | "mac" | "all" | "page";

/** Runs what isn't green yet; the page, and whether every check a machine can do is green. */
export async function full(
	hands: Hands,
	verdict: Verdict,
	where: Where,
): Promise<{ readonly page: string; readonly isGreen: boolean }> {
	const git = gitIn(hands.repo);
	const commit = git("rev-parse", "HEAD").slice(0, 10);
	if (where !== "page" && !isStill(hands.repo, commit)) {
		throw new Red("Something here isn't committed: what is checked has to be what goes out");
	}
	const left = (by: Check["by"]) =>
		verdict.checks.filter((check) => check.by === by && resultsOf(hands, commit)[check.id]?.is !== "green");
	const wanted = (by: "github" | "mac") => (where === "all" || where === by ? left(by) : []);
	const [afar, here] = [wanted("github"), wanted("mac")];
	if (afar.length > 0) {
		await onGitHub(hands, commit, afar);
	}
	onMac(hands, commit, here);
	const results = resultsOf(hands, commit);
	const folder = folderOf(hands, commit);
	const page = pageOf(commit, verdict, results, folder);
	mkdirSync(folder, { recursive: true });
	writeFileSync(join(folder, "page.md"), page);
	return { page, isGreen: verdict.checks.every(({ id, by }) => by === "people" || results[id]?.is === "green") };
}
