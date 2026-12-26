// A changeset's words are the changelog's, as they stand.
const ITEM = /^- /u;

/** @type {import("@changesets/types").ChangelogFunctions} */
export default {
	getDependencyReleaseLine: () => "",
	getReleaseLine: ({ summary }) => {
		const [first = "", ...rest] = summary.trim().split("\n");
		const lines = [`- ${first.replace(ITEM, "")}`, ...rest.map((line) => (line === "" ? "" : `  ${line.trim()}`))];
		return lines.join("\n");
	},
};
