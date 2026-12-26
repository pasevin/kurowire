// What an agent was asked to do, behind the tools it does it with.

import {
	BuildIcon,
	CodeIcon,
	DescriptionIcon,
	EditIcon,
	ForumIcon,
	PlugConnectIcon,
	PublicIcon,
	TerminalIcon,
} from "@earendil-works/pi-roam/v1/web";
import { type ComponentType, memo } from "react";
import { NotesIcon } from "../icons.tsx";
import { useStill } from "../kurowire.ts";
import type { Agent } from "../shapes.ts";
import { useNow } from "../stores/now.ts";
import type { Using } from "../tool-words.ts";
import { useGlimpse } from "./ended.ts";
import styles from "./glance.module.css";

const TOOLS: Readonly<Record<Using, readonly [ComponentType, string]>> = {
	run: [TerminalIcon, "Commands"],
	read: [DescriptionIcon, "Reads files"],
	edit: [EditIcon, "Edits files"],
	script: [CodeIcon, "Scripts"],
	crew: [ForumIcon, "Other agents"],
	web: [PublicIcon, "The web"],
	note: [NotesIcon, "Notes"],
	plug: [PlugConnectIcon, "Connected tools"],
	tool: [BuildIcon, "Other tools"],
};

/** What agent `agent` was asked to do: the task it has in hand, else what it was asked last; `""`: nothing yet. */
export function useJob(agent: Agent): string {
	const { now } = useStill();
	const glimpse = useGlimpse(agent.id);
	const task = useNow(
		now,
		({ data }) => data.tasks.find(({ to, state }) => to === agent.id && state === "open")?.title ?? "",
	);
	return task || glimpse.job;
}

/** What it was asked to do, behind the tools it does it with; before anything was asked, what it is there for. */
export const Job = memo(function JobView({ agent, working }: { readonly agent: Agent; readonly working: boolean }) {
	const glimpse = useGlimpse(agent.id);
	const job = useJob(agent);
	return (
		<p className={styles.job} data-kurowire-job="" data-none={job === "" ? "" : undefined}>
			{glimpse.using.length === 0 || job === "" ? null : (
				<span className={styles.tools}>
					{glimpse.using.map((each, at) => {
						const [Icon, title] = TOOLS[each];
						return (
							<span
								className={styles.toolMark}
								data-on={working && at === glimpse.using.length - 1 ? "" : undefined}
								data-using={each}
								key={each}
								title={title}
							>
								<Icon />
							</span>
						);
					})}
				</span>
			)}
			{job || agent.brief || agent.role}
		</p>
	);
});
