// `issues what-to-test`: what has to be checked for what changed since the last release, and what each check is for (`rules.ts`).
import { gitIn } from "./git.ts";
import { type Changed, type Release, type Verdict, verdict } from "./rules.ts";

type Git = ReturnType<typeof gitIn>;

/** What is in `file` at `commit`; empty where it isn't there. */
const at = (git: Git, commit: string, file: string) => git.maybe("show", `${commit}:${file}`) ?? "";

const CHANGED = /^[+-]/u;
/** The lines of a diff that were added or removed. */
const touched = (diff: string) =>
	diff
		.slice(Math.max(0, diff.indexOf("\n@@")))
		.split("\n")
		.filter((line) => CHANGED.test(line))
		.map((line) => line.slice(1));

/** Each changeset that came between `from` and `to`, as it was when it was used up, or as it is now. */
function changesets(git: Git, from: string, to: string): readonly string[] {
	const isOne = (file: string) => file.endsWith(".md") && file !== ".changeset/README.md";
	const there = git("ls-tree", "-r", "--name-only", to, ".changeset").split("\n").filter(isOne);
	const gone = git(
		"log",
		"--no-merges",
		"--diff-filter=D",
		"--format=>%H",
		"--name-only",
		`${from}..${to}`,
		"--",
		".changeset",
	);
	const used: string[] = [];
	let commit = "";
	for (const line of gone.split("\n")) {
		if (line.startsWith(">")) {
			commit = line.slice(1);
		} else if (isOne(line)) {
			used.push(at(git, `${commit}^`, line));
		}
	}
	return [...there.map((file) => at(git, to, file)), ...used];
}

/** What changed between two commits. */
export function between(git: Git, from: string, to: string): Release {
	const files = git("diff", "--numstat", "--no-renames", "-z", from, to).split("\0").filter(Boolean);
	return {
		changed: files.map((each): Changed => {
			const [added = "", removed = "", file = ""] = each.split("\t");
			const diff = git("diff", "--unified=0", "--no-renames", "--no-ext-diff", from, to, "--", file);
			return {
				file,
				lines: (Number(added) || 0) + (Number(removed) || 0),
				touched: touched(diff),
				before: at(git, from, file),
				after: at(git, to, file),
			};
		}),
		changesets: changesets(git, from, to),
	};
}

/** Whether it is a small one, in one line: to look back on, it changes nothing. */
export const noted = ({ against, lines }: Verdict): string =>
	against.length === 0
		? `By the rules a small one: ${lines} changed lines in the plugin.`
		: `By the rules not a small one: ${against.join("; ")}.`;

const WHERE = { github: "on GitHub", mac: "on this Mac", people: "by somebody" } as const;
const listOf = (of: Verdict): string =>
	[
		...of.checks.map(
			({ id, what, finds, by, because }) =>
				`${id} (${WHERE[by]}): ${what}\n   finds ${finds}${because === undefined ? "" : `\n   on top, because ${because}`}`,
		),
		"",
		`${noted(of)} All of it is due either way.`,
	].join("\n");

/** What is due for what is between `from`, or the last release, and `to`. */
export function dueFor(repo: string, from?: string, to = "HEAD"): Verdict {
	const git = gitIn(repo);
	return verdict(between(git, from ?? lastRelease(git, to), to));
}
/** The last release before `to`, or at it. */
export const lastRelease = (git: Git, to: string): string =>
	git("describe", "--tags", "--abbrev=0", "--match=v*", `${to}^{commit}`);

/** Says what is due for what is between `from`, or the last release, and `to`. */
export function whatToTest(repo: string, from?: string, to = "HEAD"): string {
	const git = gitIn(repo);
	const start = from ?? lastRelease(git, to);
	const open = to === "HEAD" && git("status", "--porcelain") !== "" ? "What isn't committed isn't counted.\n" : "";
	return `${start} to ${to} (${git("rev-parse", "--short", `${to}^{commit}`)})\n${open}${listOf(dueFor(repo, start, to))}`;
}
