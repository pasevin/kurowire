// `issues watch`: runs quietly until somebody else wrote something on GitHub, says it, and ends. What was seen is kept outside the
// repository, so what came while nobody looked is told too, and nothing twice.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { setTimeout as nap } from "node:timers/promises";
import { type Answer, type Ask, look, nothingSeen, type Seen, told } from "./news.ts";

const REPO = "pasevin/kurowire";
const OWNER = "pasevin";
const MINUTE = 60_000;
/** How long it waits between two looks, in minutes, and how many in a row may fail before it says so: six hours. */
const PAUSE = 10;
const PATIENCE = (6 * 60) / PAUSE;

/** What is kept between two runs. */
export interface Kept {
	readonly seen: Seen;
	/** How many looks in a row got no answer. */
	readonly failed: number;
}
/** What the watch needs from around it. */
export interface Around {
	readonly ask: Ask;
	readonly rest: () => Promise<unknown>;
	readonly read: () => Kept;
	readonly write: (kept: Kept) => void;
	readonly say: (words: string) => void;
}

const NOTHING = "Nothing new.";
/** Looks until there is something to say, or once. */
export async function watching({ ask, rest, read, write, say }: Around, isOnce = false): Promise<void> {
	while (true) {
		const { seen: before, failed } = read();
		try {
			const { news, seen } = await look(ask, OWNER, before);
			if (news.length > 0) {
				// Said first and kept then: broken off in between, it is said again rather than never.
				say(told(news, REPO));
			}
			write({ seen, failed: 0 });
			if (news.length > 0) {
				return;
			}
		} catch (error) {
			write({ seen: before, failed: failed + 1 });
			if (failed + 1 === PATIENCE) {
				say(
					`GitHub has given no answer for six hours. It is tried on once this is started again. The last reason: ${error}`,
				);
				return;
			}
			if (isOnce) {
				throw error;
			}
		}
		if (isOnce) {
			say(NOTHING);
			return;
		}
		await rest();
	}
}

const BLANK = /\r?\n\r?\n/u;
const STATUS = /^HTTP\/\S+ (?<status>\d+)/u;
const ETAG = /^etag: (?<tag>.+?)\r?$/imu;
/** What `gh api -i` printed, taken apart; throws where it is no answer to go by. */
export function answerOf(printed: string, complaint = ""): Answer {
	const [head = "", ...rest] = printed.split(BLANK);
	const status = Number(STATUS.exec(head)?.groups?.status);
	const etag = ETAG.exec(head)?.groups?.tag;
	if (status === 304) {
		return { body: undefined, etag };
	}
	if (status !== 200) {
		throw new Error(Number.isNaN(status) ? complaint.trim() || "no connection" : `GitHub says ${status}`);
	}
	return { body: JSON.parse(rest.join("\n\n")) as unknown, etag };
}

const github: Ask = (path, etag) => {
	const tag = etag === undefined ? [] : ["-H", `If-None-Match: ${etag}`];
	const { stdout, stderr, error } = spawnSync("gh", ["api", "-i", ...tag, `repos/${REPO}/${path}`], {
		encoding: "utf8",
		maxBuffer: 2 ** 26,
		timeout: MINUTE,
	});
	return error === undefined ? Promise.resolve(answerOf(stdout, stderr)) : Promise.reject(error);
};

/** Where it is kept. Not in a cache: what is cleared there would be news nobody hears of. */
const HOME = process.env.KUROWIRE_ISSUES ?? join(homedir(), ".local/state/kurowire-issues");
const [SEEN, LAST] = [join(HOME, "seen.json"), join(HOME, "last.txt")];
const [RUNS, UNREAD] = [join(HOME, "runs"), join(HOME, "unread.json")];

/** Whether another watch is there. A number alone may be another program's by now. */
function isWatched(): boolean {
	try {
		const command = execFileSync("ps", ["-p", readFileSync(RUNS, "utf8"), "-o", "command="], { encoding: "utf8" });
		return command.includes("issues.ts watch");
	} catch {
		return false;
	}
}

/** What it told last, once more. */
export const again = (): string => (existsSync(LAST) ? readFileSync(LAST, "utf8") : "It has told nothing yet.");

/** What was told and nobody has taken yet, each with its number: they are counted on for good. */
export interface Unread {
	readonly last: number;
	readonly news: readonly { readonly number: number; readonly words: string }[];
}
export const added = ({ last, news }: Unread, words: string): Unread => ({
	last: last + 1,
	news: [...news, { number: last + 1, words }],
});
/** What is left once all up to `number` is taken. What came after somebody read it stays. */
export const taken = ({ last, news }: Unread, number: number): Unread => ({
	last,
	news: news.filter((one) => one.number > number),
});
/** All of it as it is said, the same each time; `""`: there is none. */
export const unreadWords = ({ news }: Unread): string =>
	news.length === 0
		? ""
		: [
				...news.map(({ words }) => words),
				`Once all of this is on your list: issues taken ${news.at(-1)?.number}`,
			].join("\n\n");

const unreadNow = (): Unread =>
	existsSync(UNREAD) ? (JSON.parse(readFileSync(UNREAD, "utf8")) as Unread) : { last: 0, news: [] };
function keeps(path: string, what: unknown): void {
	writeFileSync(`${path}.new`, JSON.stringify(what));
	renameSync(`${path}.new`, path);
}
/** `issues taken <number>`: what was read up to there is somebody's now. */
export const take = (number: number): void => keeps(UNREAD, taken(unreadNow(), number));
/** `issues unread`: looks once, and says all that nobody has taken yet; nothing at all where that is nothing. */
export async function unread(): Promise<void> {
	await watch({ isOnce: true, keep: (news) => keeps(UNREAD, added(unreadNow(), news)) });
	const words = unreadWords(unreadNow());
	if (words !== "") {
		console.log(words);
	}
}

interface Watching {
	/** On the very first start, from when on things are news; otherwise from now on. */
	readonly since?: string | undefined;
	readonly isOnce: boolean;
	/** Keeps what is new instead of saying it. */
	readonly keep?: (words: string) => void;
}
/** `issues watch`. */
export async function watch({ since, isOnce, keep }: Watching): Promise<void> {
	mkdirSync(HOME, { recursive: true });
	if (isWatched()) {
		throw new Error(`Somebody watches already: process ${readFileSync(RUNS, "utf8")}`);
	}
	const isFirst = !existsSync(SEEN);
	if (since !== undefined && !isFirst) {
		throw new Error(`--since is for the very first start. What was seen is in ${SEEN}`);
	}
	const began = `${new Date(since ?? Date.now()).toISOString().slice(0, 19)}Z`;
	writeFileSync(RUNS, String(process.pid));
	try {
		await watching(
			{
				ask: github,
				rest: () => nap(PAUSE * MINUTE),
				read: () =>
					existsSync(SEEN)
						? (JSON.parse(readFileSync(SEEN, "utf8")) as Kept)
						: { seen: nothingSeen(began), failed: 0 },
				write: (kept) => keeps(SEEN, kept),
				say: (words) => {
					if (keep !== undefined) {
						if (words !== NOTHING) {
							keep(words);
						}
						return;
					}
					writeFileSync(LAST, `${words}\n`);
					console.log(words);
				},
			},
			isOnce,
		);
	} finally {
		rmSync(RUNS, { force: true });
	}
}
