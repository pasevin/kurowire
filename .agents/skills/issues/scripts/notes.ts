// What a release says of itself, read from the changelog and the commits. Pure.
import { sizeOf } from "./rules.ts";

/** What the changelog says of `version`, as GitHub's release has it; empty where it says nothing. */
export function notesOf(changelog: string, version: string): string {
	const head = `## [${version}]`;
	const lines = changelog.split("\n");
	const from = lines.indexOf(head);
	if (from === -1) {
		return "";
	}
	const length = lines.slice(from + 1).findIndex((line) => line.startsWith("## ["));
	return lines
		.slice(from + 1, length === -1 ? undefined : from + 1 + length)
		.join("\n")
		.trim();
}

/** The version that `changesets` make of `version`; `undefined`: none of them asks for one. */
export function nextOf(version: string, changesets: readonly string[]): string | undefined {
	const sizes = new Set(changesets.map(sizeOf));
	const [major = 0, minor = 0, patch = 0] = version.split(".").map(Number);
	if (sizes.has("major")) {
		return `${major + 1}.0.0`;
	}
	if (sizes.has("minor")) {
		return `${major}.${minor + 1}.0`;
	}
	return sizes.has("patch") ? `${major}.${minor}.${patch + 1}` : undefined;
}

/** The issues that commits say they mend, as GitHub reads it: "Fixes #8", "closes #8 and #9". */
export function mendedIn(messages: string): readonly number[] {
	const found = messages.matchAll(
		/\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?):?\s+(?<all>#\d+(?:(?:\s*,\s*|\s+)(?:and\s+)?#\d+)*)/giu,
	);
	const numbers = [...found].flatMap(({ groups }) => (groups?.all ?? "").match(/\d+/gu) ?? []);
	return [...new Set(numbers.map(Number))].toSorted((a, b) => a - b);
}
