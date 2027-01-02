// What still runs on a machine of what agents started: asked with `ps`, by the marks their commands left (`marks.ts`), and
// told apart here. Where there is no mark nothing is asked, so a look at nothing costs a folder's listing.

import type { SessionId } from "@earendil-works/pi-roam/v1";
import { DAY, SECOND } from "../time.ts";

/** Where a command that goes on has its mark, a file named by whose it is, and the variable it hands down. */
export const MARKS = "~/.cache/kurowire/runs";
export const MARK = "KUROWIRE_RUN";

/** How long before its mark a process may say it began: `ps` counts whole seconds. */
const SLACK = 3;
/** The most letters of a command that are read. */
const ARGS = 4000;

/**
 * Says the time, each mark (`M name group since`, and the numbers of what it began), each process that has the mark in its environment (`E number name`,
 * only with `$1`), and the processes of all those, with what the numbers in `$2` started (`P number parent group elapsed command`).
 * A mark whose group is gone is taken away. macOS shows the environment of what isn't its own; Linux has files for it.
 */
export const LOOK = `echo "T $(date +%s)"
groups=
if cd ${MARKS} 2>/dev/null; then
	for f in *-*-*-*-*.*; do
		p= t=; read p t 2>/dev/null <"$f"
		[ -n "$p" ] || continue
		if kill -0 "-$p" 2>/dev/null; then echo "M $f $p $t"; groups="$groups $p"; else rm -f "$f"; fi
	done
fi
pids=
if [ -n "$1" ]; then
	if [ -d /proc/self ]; then
		all=$(grep -aos '${MARK}=[0-9a-z.-]*' /proc/[0-9]*/environ | sed -n 's,^/proc/\\([0-9]*\\)/environ:${MARK}=,\\1 ,p')
	else
		all=$(ps -AwwEo pid=,command= | sed -n 's/^ *\\([0-9]*\\) .* ${MARK}=\\([0-9a-f-]\\{36\\}\\.[0-9a-z]*\\).*/\\1 \\2/p')
	fi
	[ -n "$all" ] && echo "$all" | sed 's/^/E /'
	pids=$(echo "$all" | cut -d' ' -f1 | tr '\\n' ' ')
fi
[ -n "$groups$pids$2$3" ] || exit 0
ps -Awwo pid=,ppid=,pgid=,etime=,args= | awk -v g="$groups" -v e="$pids $3" -v s="$2" '
	BEGIN { n = split(g, a, " "); for (i = 1; i <= n; i++) G[a[i]] = 1
		n = split(e, a, " "); for (i = 1; i <= n; i++) E[a[i]] = 1
		n = split(s, a, " "); for (i = 1; i <= n; i++) S[a[i]] = 1 }
	($3 in G) || ($1 in E) || ($2 in S) { print "P " substr($0, 1, ${ARGS}) }'
exit 0`;

export interface Process {
	readonly pid: number;
	readonly parent: number;
	readonly group: number;
	/** When it began, on this clock. */
	readonly at: number;
	readonly args: string;
}
/** What a command of an agent's left running, or what runs in one of Pi's terminals. */
export interface Found {
	readonly id: string;
	readonly session: SessionId;
	/** What runs, the one that began it first. */
	readonly processes: readonly [Process, ...Process[]];
	/** Those it is over with: what the command itself began. What they leave behind is a run of its own by then. */
	readonly roots: readonly number[];
	readonly terminal: string;
}
export interface Seen {
	readonly found: readonly Found[];
	/** The commands that are under way still: their agent is at them. */
	readonly under: ReadonlySet<string>;
	/** All that runs of each command, to be found by its number the next time. */
	readonly by: ReadonlyMap<string, readonly number[]>;
}
/** What is known from before. */
export interface Known {
	/** `by` of the look before, and when that was: the environment isn't read each time. */
	readonly by: ReadonlyMap<string, readonly number[]>;
	readonly before: number;
	/** The roots of each run there is or was, by its id. */
	readonly roots: ReadonlyMap<string, readonly number[]>;
}
/** One of Pi's terminals: the shell in it, and what it is called. */
export interface Window {
	readonly id: string;
	readonly session: SessionId;
	readonly pid: number;
	readonly name: string;
}

const NONE: Known = { by: new Map(), before: 0, roots: new Map() };
/** What Pi keeps its terminals with: it stays as long as the machine is on, and is nobody's work. */
const HELPER = /\/pi-env(?:\.exe)? (?:hold|serve)(?: |$)/u;
const LINE = /^P\s*(?<pid>\d+)\s+(?<parent>\d+)\s+(?<group>\d+)\s+(?<elapsed>[\d:-]+)\s+(?<args>.*)$/u;
const ofMark = (mark: string) => mark.slice(0, mark.indexOf(".")) as SessionId;
/** The command that run `id` is what is left of: `session.mark`, or `session.mark.number` for what that left behind. */
export const markOf = (id: string): string => id.split(".").slice(0, 2).join(".");

/** Seconds a minute has, and minutes an hour. */
const PER = 60;
/** `1-02:03:04` in milliseconds. */
export function elapsed(words: string): number {
	const [clock = "", days = "0"] = words.split("-").toReversed();
	const seconds = clock.split(":").reduce((sum, part) => sum * PER + Number(part), 0);
	return Number(days) * DAY + seconds * SECOND;
}

/** The processes `lines` have, but for those that ended and nobody looked after, and Pi's helpers. */
const processesIn = (lines: readonly string[], now: number): readonly Process[] =>
	lines.flatMap((line): Process[] => {
		const at = LINE.exec(line)?.groups;
		return at === undefined || at.args?.endsWith("<defunct>") === true || HELPER.test(at.args ?? "")
			? []
			: [
					{
						pid: Number(at.pid),
						parent: Number(at.parent),
						group: Number(at.group),
						at: now - elapsed(at.elapsed ?? ""),
						args: at.args ?? "",
					},
				];
	});

/** The numbers that are known to be each command's: they say so themselves, or did when a run of it began. */
function numbersIn(inherited: readonly { readonly mark: string; readonly pid: number }[], roots: Known["roots"]) {
	const known = [...roots].flatMap(([id, pids]) => pids.map((pid) => ({ mark: markOf(id), pid })));
	const by = Map.groupBy([...inherited, ...known], ({ mark }) => mark);
	return new Map([...by].map(([mark, those]) => [mark, new Set(those.map(({ pid }) => pid))]));
}

/** What `said`, the answer to `LOOK`, comes to at `now`. `windows`: Pi's terminals there. */
export function seenIn(
	said: string,
	now: number,
	windows: readonly Window[] = [],
	{ by: last, before, roots }: Known = NONE,
): Seen {
	const lines = said.split("\n");
	const words = (letter: string) => lines.flatMap((line) => (line.startsWith(`${letter} `) ? [line.split(" ")] : []));
	const all = processesIn(lines, now);
	const clock = Number(words("T")[0]?.[1] ?? 0) * SECOND;
	const under = new Set<string>();
	const by = new Map<string, Process[]>();
	const add = (id: string, those: readonly Process[]) => by.set(id, [...new Set([...(by.get(id) ?? []), ...those])]);
	const inherited = words("E").map(([, pid = "", mark = ""]) => ({ mark, pid: Number(pid) }));
	const mine = numbersIn(inherited, roots);
	const began = new Map<string, readonly number[]>();
	for (const [, mark = "", group = "", since = "", ...own] of words("M")) {
		began.set(mark, own.map(Number));
		const those = all.filter((one) => one.group === Number(group));
		const shell = those.find(({ pid }) => pid === Number(group));
		// Its shell has a parent: Pi waits for it. Without one, Pi was ended in the middle of it.
		if (shell !== undefined && shell.parent !== 1) {
			under.add(mark);
			continue;
		}
		// Without anything known of it, the number may have been free again and be another's now.
		const settled = since === "" ? Number.POSITIVE_INFINITY : now - (clock - Number(since) * SECOND) + SLACK * SECOND;
		const isIts = ({ pid, at }: Process) => at <= settled || mine.get(mark)?.has(pid) === true;
		if (last.has(mark) || those.some(isIts)) {
			add(mark, those);
		}
	}
	const remembered = [...last].flatMap(([mark, pids]) =>
		pids.map((pid) => ({ mark, pid, by: before + SLACK * SECOND })),
	);
	for (const { mark, pid, by: latest } of [...inherited.map((one) => ({ ...one, by: now })), ...remembered]) {
		const those = under.has(mark) ? [] : all.filter((one) => one.pid === pid && one.at <= latest);
		if (those.length > 0) {
			add(mark, those);
		}
	}
	return {
		under,
		by: new Map([...by].map(([mark, those]) => [mark, those.map(({ pid }) => pid)])),
		found: [
			...[...by].flatMap(([mark, those]) => runsIn(mark, those, roots, began.get(mark))),
			...windows.flatMap(({ id, session, pid, name }) =>
				all
					.filter(({ parent }) => parent === pid)
					.flatMap((one) =>
						foundAs({ id: `${id}.${one.pid}`, session, terminal: name, processes: [one], roots: [one] }),
					),
			),
		],
	};
}

/** What began `those`: none of them did. */
const begun = (those: readonly Process[]) => those.filter(({ parent }) => those.every(({ pid }) => pid !== parent));

/**
 * The runs `those`, all that is left of command `mark`, make up: one, while anything goes on that the command began itself.
 * After that each thing left behind is one of its own.
 */
function runsIn(
	mark: string,
	those: readonly Process[],
	roots: Known["roots"],
	/** What it says itself that it began; one whose command left its group doesn't. */
	began: readonly number[] = [],
): Found[] {
	const session = ofMark(mark);
	const own = roots.get(mark);
	const isKnown = own !== undefined || [...roots.keys()].some((id) => id.startsWith(`${mark}.`));
	const said = those.filter(({ pid }) => (own ?? began).includes(pid));
	const first = isKnown || said.length > 0 ? said : begun(those);
	if (first.length > 0) {
		return foundAs({ id: mark, session, terminal: "", processes: those, roots: first });
	}
	return begun(those).flatMap((one) =>
		foundAs({ id: `${mark}.${one.pid}`, session, terminal: "", processes: withStarted(one, those), roots: [one] }),
	);
}

/** `one` with all of `those` that it started, and those did. */
function withStarted(one: Process, those: readonly Process[]): readonly Process[] {
	const children = those.filter(({ parent }) => parent === one.pid);
	return [one, ...children.flatMap((child) => withStarted(child, those))];
}

/** `one`, its roots first, and of those the one that began first of all. */
function foundAs({
	processes,
	roots,
	...one
}: Pick<Found, "id" | "session" | "terminal"> & {
	readonly processes: readonly Process[];
	readonly roots: readonly Process[];
}): Found[] {
	const [first, ...rest] = processes.toSorted(
		(a, b) => Number(roots.includes(b)) - Number(roots.includes(a)) || a.at - b.at || a.pid - b.pid,
	);
	return first === undefined ? [] : [{ ...one, processes: [first, ...rest], roots: roots.map(({ pid }) => pid) }];
}

/**
 * Where the processes `$@` work and write to, each as `number folder file`, tab between them; `file` empty where it is
 * none that can be read.
 */
export const WHERE = `for p; do
	if [ -d /proc/self ]; then d=$(readlink "/proc/$p/cwd"); f=$(readlink "/proc/$p/fd/1")
	else
		o=$(lsof -a -p "$p" -d cwd,1 -Ffn 2>/dev/null)
		d=$(echo "$o" | sed -n '/^fcwd/{n;s/^n//p;}'); f=$(echo "$o" | sed -n '/^f1$/{n;s/^n//p;}')
	fi
	[ -f "$f" ] || f=
	printf '%s\\t%s\\t%s\\n' "$p" "$d" "$f"
done`;

/** The last `$1` letters of each file after it, each after a line that says which one of them it is. */
export const TAILS = `m=$1; shift; n=0; for f; do echo "=== kurowire $n"; tail -c "$m" "$f" 2>/dev/null; echo; n=$((n+1)); done`;

/** What a terminal does with letters, colours for one, and what it is told besides. */
export const CONTROL =
	// biome-ignore lint/suspicious/noControlCharactersInRegex: those are what is looked for.
	/\u001b\[[\d;?]*[a-zA-Z]|\u001b\][^\u0007\r\n]*\u0007|[\u0000-\u0008\u000b\u000c\u000e-\u001f]/gu;

/** The lines of `text`, as one reads them: of one written over itself, what stood there last. */
export const linesOf = (text: string): readonly string[] =>
	text
		.replaceAll(CONTROL, "")
		.split("\n")
		.map((line) => line.trimEnd().split("\r").at(-1) ?? "")
		.filter((line) => line.trim() !== "");

const EACH = /^=== kurowire \d+\n/mu;
/** What `said`, the answer to `TAILS`, has of each file. */
export const tailsIn = (said: string): readonly string[] =>
	said
		.split(EACH)
		.slice(1)
		.map((text) => text.slice(0, -1));
