// What has to be checked before a release: the full list, each time, and what comes on top by what changed. Whether a release is
// a small one is only noted, by fixed rules that count what they don't know as not small: it leaves nothing out.
// Pure: `what-to-test.ts` reads git.

/** A file that changed. */
export interface Changed {
	readonly file: string;
	/** Lines added and removed; a file that isn't text counts as none. */
	readonly lines: number;
	/** Those lines. */
	readonly touched: readonly string[];
	/** The whole file before and after; empty where there was none. */
	readonly before: string;
	readonly after: string;
}
/** What is to be released. */
export interface Release {
	readonly changed: readonly Changed[];
	/** The changesets in it, whole. */
	readonly changesets: readonly string[];
}
/** A check before a release. */
export interface Check {
	/** What its jobs on GitHub begin with, and what it is asked for by. */
	readonly id: string;
	readonly what: string;
	/** What it finds that no other does. */
	readonly finds: string;
	/** Who can do it: GitHub's machines, this Mac by `run`, or somebody who looks. */
	readonly by: "github" | "mac" | "people";
	/** What `verify` is told on the Mac. */
	readonly run?: readonly string[];
	/** Why it is there where it isn't always. */
	readonly because?: string;
}
export interface Verdict {
	/** What speaks against calling it small; empty: nothing does. */
	readonly against: readonly string[];
	/** The changed lines that count. */
	readonly lines: number;
	readonly checks: readonly Check[];
}

/** Always due, in the order one reads them. */
export const FULL: readonly Check[] = [
	{
		id: "checks",
		what: "Types, lint, tests without a page, links in the docs",
		finds: "what is simply wrong",
		by: "github",
	},
	{
		id: "page",
		what: "Every page test",
		finds: "something one presses that no longer does what it did",
		by: "github",
	},
	{
		id: "installed",
		what: "Every page test, on the Pi that is installed here",
		finds: "what breaks only in the Pi people use",
		by: "github",
	},
	{
		id: "upgrade",
		what: "An update from every earlier version",
		finds: "a grid that is broken or emptier after the update",
		by: "github",
	},
	{ id: "reached", what: "Code that no test ever ran", finds: "what nobody has tried at all", by: "github" },
	{
		id: "storm",
		what: "Tasks by the dozen between agents",
		finds: "an answer that is lost, late or doubled",
		by: "github",
	},
	{
		id: "webkit",
		what: "The engine of Pi's Mac app and the iPhone",
		finds: "what only Safari does wrong",
		by: "github",
	},
	{
		id: "themes",
		what: "Pictures in every theme, desk and phone",
		finds: "what can't be read or looks off",
		by: "github",
	},
	{ id: "look", what: "Somebody looks at those pictures", finds: "what is ugly: no test sees that", by: "people" },
	{
		id: "live",
		what: "Somebody who built none of it tries it, on a desk and at a phone's size",
		finds: "what its builder takes for granted",
		by: "people",
	},
	{
		id: "person",
		what: "The maintainer has it in their own Pi, and says so",
		finds: "what only real work shows",
		by: "people",
	},
];

/** A small one has at most so many changed lines, in what people install, without its documentation. */
export const MOST = 150;

/** What isn't in the package or is only read there: it changes nothing of how the plugin runs. */
const ASIDE =
	/^(?:test|docs|site|scripts|\.agents|\.changeset|\.github)\/|^[^/]+\.md$|^(?:package-lock\.json|biome\.jsonc|lefthook\.yml|\.[^/]+)$/u;
/** Whose whole matter it is, by name; and what a file does, or a line says, wherever that stands. */
interface Sort {
	readonly called: string;
	readonly file?: RegExp;
	readonly holds?: RegExp;
	readonly line?: RegExp;
}
const SEEN: Sort = {
	called: "what one sees",
	file: /\.(?:css|tsx)$|^themes\/|icon|^(?:kuro|look|look-head|geometry)\.ts$|^phone\/(?:looks|sizes|motion)\.ts$|^stores\/(?:levels|letters)\.ts$/u,
	line: /\.style\b|setProperty|classList|className|createElement|innerHTML|\.animate\(|\.append(?:Child)?\(/u,
};
const SAVED: Sort = {
	called: "what is saved",
	file: /(?:^|[/-])(?:contract|shapes?|store|kept|kept-key|versions|defaults|former)\.ts$/u,
	holds: /\bevolveTable\b|\bqueries\(|\blocalStorage\b|\bsessionStorage\b|\bkeyOf\(/u,
	line: /migrat/iu,
};
const GUARDED: Sort = {
	called: "guardrails, rights, git, deleting or exporting",
	file: /(?:^|[/-])(?:git|sectors?|merged|machine|lock|callers|eyes|claims|whose|guests|ending|settling|deleting|deleted-notes|dismissed|exporting|own-words|briefing|operator|leaving-steps|bring-back|as-server|folders)\.ts$/u,
	holds: /node:(?:child_process|fs)/u,
	line: /\bmay\b|\bmay[A-Z]|permission|guardrail|elevat|forbidden|\bgit\b|archiv|delet|\bexport(?:ing|ed|s)\b|unlink|\brm\b|writeFile/iu,
};
const TOLD: Sort = { called: "what agents are told", file: /^(?:briefing|own-words|tool-words)\.ts$|^tools\//u };
const MOVED: Sort = {
	called: "what is drawn, followed or moved on the grid",
	file: /^(?:grid|cards|cells|groups|links|routing|stores|glance|phone)\/|^(?:grid-view\.tsx|geometry\.ts|routing\.ts)$/u,
};
/** What is known to run without a word here: the rest of the plugin's own files. */
const KNOWN = /\.tsx?$|\.css$|^(?:package|plugin|tsconfig)\.json$/u;

const isOf = ({ file, holds, line }: Sort, { file: name, before, after, touched }: Changed): boolean =>
	file?.test(name) === true ||
	holds?.test(before) === true ||
	holds?.test(after) === true ||
	(line !== undefined && touched.some((each) => line.test(each)));

/** "a, b and 3 more". */
function names(files: readonly Changed[]): string {
	const [most, rest] = [files.slice(0, 3).map(({ file }) => file), files.length - 3];
	return rest > 0 ? `${most.join(", ")} and ${rest} more` : most.join(", ");
}

/** The JSON in `text` without the version; what can't be read is like nothing else. */
function withoutVersion(text: string): string {
	try {
		return JSON.stringify({ ...(JSON.parse(text) as object), version: "" });
	} catch {
		return `unread: ${text}`;
	}
}
const PI_IN_LOCK = /"node_modules\/@earendil-works\/pi-roam": \{\s*"version": "(?<version>[^"]+)"/u;
/** Which Pi Roam a lock file has. */
const piIn = (lock: string): string => PI_IN_LOCK.exec(lock)?.groups?.version ?? "";

const HEAD = /^---\r?\n(?<head>[\s\S]*?)^---\s*$/mu;
const SIZE = /^["']?kurowire["']?:\s*["']?(?<size>major|minor|patch)["']?$/u;
/** What a changeset says of how big its change is: nothing, where nobody will notice it; "unread" where it can't be told. */
export function sizeOf(changeset: string): "major" | "minor" | "patch" | "none" | "unread" {
	const head = HEAD.exec(changeset)?.groups?.head?.trim();
	if (head === "" || head === "{}") {
		return "none";
	}
	const size = SIZE.exec(head ?? "")?.groups?.size;
	return (size as "major" | "minor" | "patch" | undefined) ?? "unread";
}

/** What the changesets have against a small release. */
function againstWords(changesets: readonly string[], isPluginChanged: boolean): readonly string[] {
	const sizes = changesets.map(sizeOf);
	return [
		...(sizes.length === 0 && isPluginChanged ? ["the plugin changed, and no changeset says how much"] : []),
		...(sizes.some((size) => size === "major" || size === "minor") ? ["a changeset is more than a patch"] : []),
		...(sizes.includes("unread") ? ["a changeset can't be read"] : []),
	];
}

/** Whether Pi is another one, and what else is in the package's own files. */
function againstPackage(changed: readonly Changed[]): { readonly pi: boolean; readonly others: readonly Changed[] } {
	const lock = changed.find(({ file }) => file === "package-lock.json");
	const own = changed.filter(({ file }) => file === "package.json" || file === "plugin.json");
	return {
		pi:
			(lock !== undefined && piIn(lock.before) !== piIn(lock.after)) ||
			own.some(({ touched }) => touched.some((line) => line.includes("@earendil-works/pi-roam"))),
		others: [
			...own.filter(({ before, after }) => withoutVersion(before) !== withoutVersion(after)),
			...changed.filter(({ file }) => file === "tsconfig.json"),
		],
	};
}

/** What is due for a release. */
export function verdict({ changed, changesets }: Release): Verdict {
	const plugin = changed.filter(({ file }) => !ASIDE.test(file));
	const own = plugin.filter(({ file }) => file !== "package.json" && file !== "plugin.json");
	const found = (sort: Sort) => own.filter((one) => isOf(sort, one));
	const said = (sort: Sort) => {
		const files = found(sort);
		return files.length === 0 ? [] : [`${sort.called} changed: ${names(files)}`];
	};
	const { pi, others } = againstPackage(changed);
	const unknown = plugin.filter(({ file }) => !KNOWN.test(file));
	const lines = own.reduce((sum, one) => sum + one.lines, 0);
	const newPi = pi ? ["the version of Pi changed"] : [];
	const against = [
		...againstWords(changesets, own.length > 0),
		...[SEEN, SAVED, GUARDED].flatMap(said),
		...newPi,
		...(others.length > 0 ? [`more than the version changed in ${names(others)}`] : []),
		...(unknown.length > 0 ? [`no rule knows ${names(unknown)}`] : []),
		...(lines > MOST ? [`${lines} changed lines, more than ${MOST}`] : []),
	];
	const [crowd] = said(MOVED);
	const [told] = said(TOLD);
	const extras: readonly Check[] = [
		...(crowd === undefined
			? []
			: [
					{
						id: "speed",
						what: "A grid with 300 agents, measured. It wants the Mac for itself",
						finds: "what is slow only with hundreds",
						by: "mac",
						run: ["speed", "300", "desktop", "phone"],
						because: crowd,
					} as const,
				]),
		...(told === undefined
			? []
			: [
					{
						id: "crew",
						what: "A small crew on a real model (references/real-crew.md)",
						finds: "a tool or a rule that a model misunderstands",
						by: "people",
						because: told,
					} as const,
				]),
	];
	return { against, lines, checks: [...FULL, ...extras] };
}
