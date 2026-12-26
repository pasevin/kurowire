// The sectors, down the grid's side: each with where its work stands, who is on it and how its branch does. A press
// shows one; a card dropped on one moves there, and a link held over one goes on there.

import { Button, IconButton, Menu } from "@earendil-works/elanor-react";
import {
	AddIcon,
	CallSplitIcon,
	CloseIcon,
	DockToRightIcon,
	EditIcon,
	HomeIcon,
	MoreHorizIcon,
	PublishedWithChangesIcon,
} from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import { StatusDot } from "./cards.tsx";
import type { GitState, Sector } from "./contract.ts";
import styles from "./kurowire.module.css";
import { doing, useKurowire } from "./kurowire.ts";
import { Keys } from "./menus.tsx";
import { twiceIn } from "./press.ts";
import { useStatuses } from "./stores.ts";

const STATE_WORDS = { working: "Working", blocked: "Blocked", review: "Ready to review", done: "Done" } as const;

export function Rail({
	folded,
	onFold,
	over,
}: {
	readonly folded: boolean;
	readonly onFold: () => void;
	/** The sector a drag is over. */
	readonly over: string | undefined;
}) {
	const { data, acts, mayEdit } = useKurowire();
	return (
		<nav aria-label="Sectors" className={styles.rail} data-folded={folded ? "" : undefined} data-kurowire-rail="">
			<header className={styles.railHead}>
				{folded ? null : (
					<h2 title="Each is a grid of its own in this project. It can have a git worktree, a branch in a folder of its own: what agents change there touches nothing of yours until you merge">
						Sectors<small>git worktrees</small>
					</h2>
				)}
				<IconButton
					aria-expanded={!folded}
					aria-label={folded ? "Show the sectors" : "Fold the sectors"}
					onClick={onFold}
				>
					<DockToRightIcon />
				</IconButton>
			</header>
			<ul className={styles.sectors}>
				{data.sectors.map((sector) => (
					<SectorRow folded={folded} key={sector.id} over={over === sector.id} sector={sector} />
				))}
			</ul>
			{mayEdit ? (
				folded ? (
					<IconButton
						aria-label="New sector"
						className={styles.newSector}
						onClick={() => acts.open({ kind: "sector" })}
					>
						<AddIcon />
					</IconButton>
				) : (
					<Button
						className={styles.newSector}
						data-kurowire-new-sector=""
						hierarchy="tertiary"
						iconStart={<AddIcon />}
						onClick={() => acts.open({ kind: "sector" })}
					>
						New sector <Keys of="openSector" />
					</Button>
				)
			) : null}
		</nav>
	);
}

/** What a sector is, for who points at it. */
const KIND: Record<Sector["kind"], string> = {
	core: "The project's own folder and branch",
	worktree: "A git worktree: its own branch, in its own folder",
	shared: "Works in the project's folder, without a worktree",
};

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
function SectorRow({
	sector,
	folded,
	over,
}: {
	readonly sector: Sector;
	readonly folded: boolean;
	readonly over: boolean;
}) {
	const kurowire = useKurowire();
	useStatuses(kurowire.statuses);
	const { data, acts, git, mayEdit } = kurowire;
	const [naming, setNaming] = useState(false);
	const agents = data.agents.filter((agent) => agent.sector === sector.id);
	const tones = agents.map((agent) => ({ agent, ...doing(kurowire, agent.id) }));
	const needs = tones.filter(({ tone }) => tone === "needs" || tone === "failed").length;
	const fresh = tones.filter(({ tone }) => tone === "answered").length;
	const shown = kurowire.sector === sector.id;
	const state = git.get(sector.id);
	const { report } = sector;
	// What it said while it worked says little once nobody does.
	const old = report?.state === "working" && !tones.some(({ tone }) => tone === "working" || tone === "waiting");
	const rename = (name: string) => {
		setNaming(false);
		if (name !== "" && name !== sector.name) {
			void acts.run((edit, ctx) => edit.updateSector({ id: sector.id, name }, ctx));
		}
	};
	return (
		<li
			className={styles.sector}
			data-hue={sector.hue}
			data-over={over ? "" : undefined}
			data-kurowire-to-sector={sector.id}
			data-shown={shown ? "" : undefined}
			data-state={sector.state}
		>
			<button
				aria-current={shown ? "true" : undefined}
				className={styles.sectorPress}
				data-kurowire-show-sector={sector.name}
				onClick={() => acts.show(sector.id)}
				onDoubleClick={(event) =>
					mayEdit && sector.kind !== "core" && twiceIn(event.currentTarget) && setNaming(true)
				}
				title={folded ? sector.name : KIND[sector.kind]}
				type="button"
			>
				<span className={styles.sectorIcon}>{sector.kind === "core" ? <HomeIcon /> : <CallSplitIcon />}</span>
				{folded ? (
					needs + fresh > 0 ? (
						<StatusDot tone={needs > 0 ? "needs" : "answered"} />
					) : null
				) : (
					<span className={styles.sectorWords}>
						<span className={styles.sectorName}>
							{naming ? null : sector.name}
							{needs > 0 ? (
								<b data-tone="needs">{needs}</b>
							) : fresh > 0 ? (
								<b data-tone="answered">{fresh}</b>
							) : null}
						</span>
						{sector.state === "ready" ? (
							report === null ? null : (
								<span
									className={styles.report}
									data-old={old ? "" : undefined}
									data-report={report.state}
									title={`${report.by}: ${report.text}`}
								>
									<i>{old ? "Last:" : STATE_WORDS[report.state]}</i> {report.text}
								</span>
							)
						) : (
							<span className={styles.report}>
								{sector.state === "preparing" ? "Preparing its folder…" : "Closing…"}
							</span>
						)}
						{/* Only while it goes on: done, a full line would say nothing the words don't. */}
						{report?.progress == null || old || report.state !== "working" || report.progress >= 1 ? null : (
							<span className={styles.progress} data-kurowire-progress="">
								<span>
									<span style={{ inlineSize: `${Math.round(report.progress * 100)}%` }} />
								</span>
								{Math.round(report.progress * 100)}%
							</span>
						)}
						<span className={styles.sectorFoot}>
							<span className={styles.dots}>
								{tones.slice(0, 12).map(({ agent, tone, words }) => (
									<span
										className={styles.dot}
										data-tone={tone}
										key={agent.id}
										title={`${agent.name}: ${words}`}
									/>
								))}
								{agents.length === 0 ? <span className={styles.muted}>No agents</span> : null}
							</span>
							<GitLine state={state} sector={sector} />
						</span>
					</span>
				)}
			</button>
			{naming ? (
				<input
					// biome-ignore lint/a11y/noAutofocus: the person asked to rename it.
					autoFocus={true}
					className={styles.renameSector}
					defaultValue={sector.name}
					maxLength={60}
					onBlur={(event) => rename(event.target.value.trim())}
					onKeyDown={(event) => {
						event.stopPropagation();
						if (event.key === "Enter") {
							event.currentTarget.blur();
						}
						if (event.key === "Escape") {
							setNaming(false);
						}
					}}
				/>
			) : null}
			{folded || !mayEdit || sector.kind === "core" || sector.state !== "ready" ? null : (
				<div className={styles.sectorMenu}>
					<Menu.Root>
						<Menu.Trigger
							render={
								<IconButton aria-label={`${sector.name}'s menu`} data-kurowire-sector-menu={sector.name}>
									<MoreHorizIcon />
								</IconButton>
							}
						/>
						<Menu.Portal>
							<Menu.Positioner align="start">
								<Menu.Popup className={styles.menu} data-kurowire-look="">
									<Menu.Item icon={<EditIcon />} onClick={() => setNaming(true)}>
										Rename
									</Menu.Item>
									{sector.kind === "worktree" ? (
										<Menu.Item
											icon={<PublishedWithChangesIcon />}
											onClick={() => acts.open({ kind: "merge", sector: sector.id })}
										>
											Merge…
										</Menu.Item>
									) : null}
									<Menu.Separator />
									<Menu.Item
										icon={<CloseIcon />}
										onClick={() => acts.open({ kind: "close", sector: sector.id })}
									>
										Close sector…
									</Menu.Item>
								</Menu.Popup>
							</Menu.Positioner>
						</Menu.Portal>
					</Menu.Root>
				</div>
			)}
		</li>
	);
}

function GitLine({ state, sector }: { readonly state: GitState | undefined; readonly sector: Sector }) {
	if (state === undefined || !state.repo) {
		return null;
	}
	const parts = [
		state.ahead > 0 ? { text: `↑${state.ahead}`, title: `${state.ahead} commits to merge` } : undefined,
		state.behind > 0
			? { text: `↓${state.behind}`, title: `${state.behind} commits behind ${state.base}` }
			: undefined,
		state.dirty > 0 ? { text: `●${state.dirty}`, title: `${state.dirty} files not committed` } : undefined,
	].filter((part) => part !== undefined);
	return (
		<span className={styles.gitLine} data-conflict={state.conflicts.length > 0 ? "" : undefined}>
			{parts.length === 0
				? sector.kind === "core"
					? state.branch
					: "up to date"
				: parts.map(({ text, title }) => (
						<span key={text} title={title}>
							{text}
						</span>
					))}
		</span>
	);
}
