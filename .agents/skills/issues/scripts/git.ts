// git in a folder.
import { execFileSync } from "node:child_process";

export interface Git {
	(...args: readonly string[]): string;
	/** The same, and `undefined` where git refuses. */
	readonly maybe: (...args: readonly string[]) => string | undefined;
}

/** What git says in `folder`, without the line's end. */
export function gitIn(folder: string): Git {
	const git = (...args: readonly string[]): string =>
		execFileSync("git", args, {
			cwd: folder,
			encoding: "utf8",
			maxBuffer: 2 ** 28,
			stdio: ["ignore", "pipe", "pipe"],
		}).trimEnd();
	const maybe = (...args: readonly string[]): string | undefined => {
		let said: string | undefined;
		try {
			said = git(...args);
		} catch {
			// Who asks this way goes by whether git did it.
		}
		return said;
	};
	return Object.assign(git, { maybe });
}
