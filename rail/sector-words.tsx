// What the list says of a sector: who in it asks for a look, where its work stands, who is on it and how its branch does.

import shared from "../kurowire.module.css";
import { doing, useKurowire } from "../kurowire.ts";
import { StatusDot } from "../parts/status-dot.tsx";
import type { GitState, Sector } from "../shapes.ts";
import { useStatuses } from "../stores/statuses.ts";
import { counted, percent } from "../words.ts";
import styles from "./rail.module.css";

/** How each agent in sector `id` does, and how many ask for a look: `needs` the person, or `fresh` with an answer. */
function useTones(id: string) {
	const kurowire = useKurowire();
	useStatuses(kurowire.statuses);
	const tones = kurowire.data.agents
		.filter(({ sector }) => sector === id)
		.map((agent) => ({ agent, ...doing(kurowire, agent.id) }));
	return {
		tones,
		needs: tones.filter(({ tone }) => tone === "needs" || tone === "failed").length,
		fresh: tones.filter(({ tone }) => tone === "answered").length,
	};
}

/** In a folded list, whether anybody there asks for a look. */
export function SectorDot({ id }: { readonly id: string }) {
	const { needs, fresh } = useTones(id);
	return needs + fresh === 0 ? null : <StatusDot tone={needs > 0 ? "needs" : "answered"} />;
}

/** The most agents that are shown as dots. */
const DOTS = 12;

/** `naming`: its name is being written, over the place where it stands. */
export function SectorWords({ sector, naming }: { readonly sector: Sector; readonly naming: boolean }) {
	const { git } = useKurowire();
	const { id, kind, report } = sector;
	const { tones, needs, fresh } = useTones(id);
	// What it said while it worked says little once nobody does.
	const old = report?.state === "working" && !tones.some(({ tone }) => tone === "working" || tone === "waiting");
	const goesOn = report?.state === "working" && !old;
	return (
		<span className={styles.sectorWords}>
			<span className={styles.sectorName}>
				{naming ? null : sector.name}
				{needs > 0 ? <b data-tone="needs">{needs}</b> : null}
				{needs === 0 && fresh > 0 ? <b data-tone="answered">{fresh}</b> : null}
			</span>
			<ReportLine old={old} sector={sector} />
			{goesOn && report.progress !== null ? <Progress share={report.progress} /> : null}
			<span className={styles.sectorFoot}>
				<span className={styles.dots}>
					{tones.slice(0, DOTS).map(({ agent, tone, words }) => (
						<span className={shared.dot} data-tone={tone} key={agent.id} title={`${agent.name}: ${words}`} />
					))}
					{tones.length === 0 ? <span className={shared.muted}>No agents</span> : null}
				</span>
				<GitLine kind={kind} state={git.get(id)} />
			</span>
		</span>
	);
}

const STATE_WORDS = { working: "Working", blocked: "Blocked", review: "Ready to review", done: "Done" } as const;

/** Where the work stands, as somebody last said it; of a sector that isn't ready, what it waits for. */
function ReportLine({ sector: { state, report }, old }: { readonly sector: Sector; readonly old: boolean }) {
	if (state !== "ready") {
		return <span className={styles.report}>{state === "preparing" ? "Preparing its folder…" : "Closing…"}</span>;
	}
	if (report === null) {
		return null;
	}
	const { by, text } = report;
	return (
		<span
			className={styles.report}
			data-old={old ? "" : undefined}
			data-report={report.state}
			title={`${by}: ${text}`}
		>
			<i>{old ? "Last:" : STATE_WORDS[report.state]}</i> {text}
		</span>
	);
}

/** How far it is. Done, a full line would say nothing the words don't. */
function Progress({ share }: { readonly share: number }) {
	return share >= 1 ? null : (
		<span className={styles.progress} data-kurowire-progress="">
			<span>
				<span style={{ inlineSize: `${percent(share)}%` }} />
			</span>
			{percent(share)}%
		</span>
	);
}

function GitLine({ state, kind }: { readonly state: GitState | undefined; readonly kind: Sector["kind"] }) {
	if (state === undefined || !state.repo) {
		return null;
	}
	const { ahead, base, behind, branch, conflicts, dirty } = state;
	const parts = [
		...(ahead > 0 ? [{ text: `↑${ahead}`, title: `${counted(ahead, "commit")} to merge` }] : []),
		...(behind > 0 ? [{ text: `↓${behind}`, title: `${counted(behind, "commit")} behind ${base}` }] : []),
		...(dirty > 0 ? [{ text: `●${dirty}`, title: `${counted(dirty, "file")} not committed` }] : []),
	];
	const nothing = kind === "core" ? branch : "up to date";
	return (
		<span className={styles.gitLine} data-conflict={conflicts.length > 0 ? "" : undefined}>
			{parts.length === 0
				? nothing
				: parts.map(({ text, title }) => (
						<span key={text} title={title}>
							{text}
						</span>
					))}
		</span>
	);
}
