// The tracks, down the canvas's side: each with where its work stands, who is on it and how its branch does. A press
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
import type { GitState, Track } from "./contract.ts";
import { Keys } from "./menus.tsx";
import styles from "./relay.module.css";
import { doing, useRelay } from "./relay.ts";
import { useStatuses } from "./stores.ts";

const STATE_WORDS = { working: "Working", blocked: "Blocked", review: "Ready to review", done: "Done" } as const;

export function Rail({
	folded,
	onFold,
	over,
}: {
	readonly folded: boolean;
	readonly onFold: () => void;
	/** The track a drag is over. */
	readonly over: string | undefined;
}) {
	const { data, acts, mayEdit } = useRelay();
	return (
		<nav aria-label="Tracks" className={styles.rail} data-folded={folded ? "" : undefined} data-relay-rail="">
			<header className={styles.railHead}>
				{folded ? null : <h2>Tracks</h2>}
				<IconButton
					aria-expanded={!folded}
					aria-label={folded ? "Show the tracks" : "Fold the tracks"}
					onClick={onFold}
				>
					<DockToRightIcon />
				</IconButton>
			</header>
			<ul className={styles.tracks}>
				{data.tracks.map((track) => (
					<TrackRow folded={folded} key={track.id} over={over === track.id} track={track} />
				))}
			</ul>
			{mayEdit ? (
				folded ? (
					<IconButton
						aria-label="New track"
						className={styles.newTrack}
						onClick={() => acts.open({ kind: "track" })}
					>
						<AddIcon />
					</IconButton>
				) : (
					<Button
						className={styles.newTrack}
						data-relay-new-track=""
						hierarchy="tertiary"
						iconStart={<AddIcon />}
						onClick={() => acts.open({ kind: "track" })}
					>
						New track <Keys of="openTrack" />
					</Button>
				)
			) : null}
		</nav>
	);
}

function TrackRow({
	track,
	folded,
	over,
}: {
	readonly track: Track;
	readonly folded: boolean;
	readonly over: boolean;
}) {
	const relay = useRelay();
	useStatuses(relay.statuses);
	const { data, acts, git, mayEdit } = relay;
	const [naming, setNaming] = useState(false);
	const agents = data.agents.filter((agent) => agent.track === track.id);
	const tones = agents.map((agent) => ({ agent, ...doing(relay, agent.id) }));
	const needs = tones.filter(({ tone }) => tone === "needs" || tone === "failed").length;
	const fresh = tones.filter(({ tone }) => tone === "answered").length;
	const shown = relay.track === track.id;
	const state = git.get(track.id);
	const { report } = track;
	// What it said while it worked says little once nobody does.
	const old = report?.state === "working" && !tones.some(({ tone }) => tone === "working" || tone === "waiting");
	const rename = (name: string) => {
		setNaming(false);
		if (name !== "" && name !== track.name)
			void acts.run((edit, ctx) => edit.updateTrack({ id: track.id, name }, ctx));
	};
	return (
		<li
			className={styles.track}
			data-hue={track.hue}
			data-over={over ? "" : undefined}
			data-relay-to-track={track.id}
			data-shown={shown ? "" : undefined}
			data-state={track.state}
		>
			<button
				aria-current={shown ? "true" : undefined}
				className={styles.trackPress}
				data-relay-show-track={track.name}
				onClick={() => acts.show(track.id)}
				onDoubleClick={() => mayEdit && track.kind !== "main" && setNaming(true)}
				title={folded ? track.name : undefined}
				type="button"
			>
				<span className={styles.trackIcon}>{track.kind === "main" ? <HomeIcon /> : <CallSplitIcon />}</span>
				{folded ? (
					needs + fresh > 0 ? (
						<StatusDot tone={needs > 0 ? "needs" : "answered"} />
					) : null
				) : (
					<span className={styles.trackWords}>
						<span className={styles.trackName}>
							{naming ? null : track.name}
							{needs > 0 ? (
								<b data-tone="needs">{needs}</b>
							) : fresh > 0 ? (
								<b data-tone="answered">{fresh}</b>
							) : null}
						</span>
						{track.state === "ready" ? (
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
								{track.state === "preparing" ? "Preparing its folder…" : "Closing…"}
							</span>
						)}
						{report?.progress == null || old ? null : (
							<span className={styles.progress}>
								<span style={{ inlineSize: `${Math.round(report.progress * 100)}%` }} />
							</span>
						)}
						<span className={styles.trackFoot}>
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
							<GitLine state={state} track={track} />
						</span>
					</span>
				)}
			</button>
			{naming ? (
				<input
					// biome-ignore lint/a11y/noAutofocus: the person asked to rename it.
					autoFocus
					className={styles.renameTrack}
					defaultValue={track.name}
					maxLength={60}
					onBlur={(event) => rename(event.target.value.trim())}
					onKeyDown={(event) => {
						event.stopPropagation();
						if (event.key === "Enter") event.currentTarget.blur();
						if (event.key === "Escape") setNaming(false);
					}}
				/>
			) : null}
			{folded || !mayEdit || track.kind === "main" || track.state !== "ready" ? null : (
				<div className={styles.trackMenu}>
					<Menu.Root>
						<Menu.Trigger
							render={
								<IconButton aria-label={`${track.name}'s menu`} data-relay-track-menu={track.name}>
									<MoreHorizIcon />
								</IconButton>
							}
						/>
						<Menu.Portal>
							<Menu.Positioner align="start">
								<Menu.Popup className={styles.menu}>
									<Menu.Item icon={<EditIcon />} onClick={() => setNaming(true)}>
										Rename
									</Menu.Item>
									{track.kind === "worktree" ? (
										<Menu.Item
											icon={<PublishedWithChangesIcon />}
											onClick={() => acts.open({ kind: "land", track: track.id })}
										>
											Land…
										</Menu.Item>
									) : null}
									<Menu.Separator />
									<Menu.Item
										icon={<CloseIcon />}
										onClick={() => acts.open({ kind: "close", track: track.id })}
									>
										Close track…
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

function GitLine({ state, track }: { readonly state: GitState | undefined; readonly track: Track }) {
	if (state === undefined || !state.repo) return null;
	const parts = [
		state.ahead > 0 ? { text: `↑${state.ahead}`, title: `${state.ahead} commits to land` } : undefined,
		state.behind > 0
			? { text: `↓${state.behind}`, title: `${state.behind} commits behind ${state.base}` }
			: undefined,
		state.dirty > 0 ? { text: `●${state.dirty}`, title: `${state.dirty} files not committed` } : undefined,
	].filter((part) => part !== undefined);
	return (
		<span className={styles.gitLine} data-conflict={state.conflicts.length > 0 ? "" : undefined}>
			{parts.length === 0
				? track.kind === "main"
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
