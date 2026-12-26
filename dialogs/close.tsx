// A sector that is closed: what goes with it, and what is kept.

import { useKurowire } from "../kurowire.ts";
import { CORE, type Sector } from "../shapes.ts";
import { counted } from "../words.ts";
import styles from "./dialogs.module.css";
import { Actions, Frame, Submit, useCalls } from "./frame.tsx";
import { useFreshGit } from "./merge.tsx";

export function CloseDialog({ sector: id, onClose }: { readonly sector: string; readonly onClose: () => void }) {
	const { data } = useKurowire();
	useFreshGit();
	const sector = data.sectors.find((each) => each.id === id);
	return sector === undefined ? null : <Close onClose={onClose} sector={sector} />;
}

/** What becomes of the agents in it. */
function agentsWords(count: number): string {
	if (count === 0) {
		return "";
	}
	return count === 1
		? "Its agent is archived; you can restore it from Archive. "
		: `Its ${count} agents are archived; you can restore them from Archive. `;
}

function Close({ sector: { id, name, kind }, onClose }: { readonly sector: Sector; readonly onClose: () => void }) {
	const { acts, data, git } = useKurowire();
	const { pending, error, run } = useCalls(onClose);
	const { ahead = 0, dirty = 0 } = git.get(id) ?? {};
	const own = kind === "worktree";
	const unmerged = own && ahead + dirty > 0;
	const work = [
		...(ahead > 0 ? [counted(ahead, "commit")] : []),
		...(dirty > 0 ? [counted(dirty, "uncommitted file")] : []),
	];
	const close = () =>
		run(async (edit, ctx) => {
			const { recovery } = await edit.closeSector({ id, discard: unmerged }, ctx);
			acts.show(CORE);
			acts.say(recovery === "" ? `${name} closed` : `${name} closed. Its work is kept at ${recovery}`);
		});
	return (
		<Frame name="close" onClose={onClose} title={`Close ${name}?`}>
			<div className={styles.form}>
				<p>
					{agentsWords(data.agents.filter((agent) => agent.sector === id).length)}
					{own ? "Its folder and branch are deleted." : "The project's files stay as they are."}
				</p>
				{unmerged ? (
					<p className={styles.warning}>
						It has work that isn't merged ({work.join(", ")}). Kurowire keeps a copy in git under{" "}
						<code>refs/kurowire/closed</code>.
					</p>
				) : null}
				<Actions error={error} onClose={onClose}>
					<Submit onClick={() => void close()} pending={pending} semantic="negative">
						{unmerged ? "Close without merging" : "Close sector"}
					</Submit>
				</Actions>
			</div>
		</Frame>
	);
}
