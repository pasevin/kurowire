// A changeset's words are the changelog's, as they stand.
export default {
	getDependencyReleaseLine: async () => "",
	getReleaseLine: async ({ summary }) => {
		const [first = "", ...rest] = summary.trim().split("\n");
		return [`- ${first.replace(/^- /, "")}`, ...rest.map((line) => (line === "" ? "" : `  ${line.trim()}`))].join(
			"\n",
		);
	},
};
