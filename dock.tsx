// The controls that float over the grid: the tools and what can be added, the zoom with a map of the sector, and,
// in a sector of its own, its branch with the way to merge it.

import { Button, IconButton, Menu, Popover, Tooltip } from "@earendil-works/elanor-react";
import {
	AddIcon,
	AutoAwesomeIcon,
	DescriptionIcon,
	DockToRightIcon,
	LayersIcon,
	LinkIcon,
	MonitoringIcon,
	MoreHorizIcon,
	PublishedWithChangesIcon,
	SearchIcon,
	SettingsIcon,
	StopCircleIcon,
	useCommandKeys,
	ViewAgendaIcon,
} from "@earendil-works/pi-roam/v1/web";
import { type PointerEvent, type ReactElement, type ReactNode, useRef } from "react";
import { useAllCollapsed } from "./collapsed.ts";
import { COMMANDS } from "./commands.ts";
import type { Role } from "./contract.ts";
import { boundsOf, centreOf } from "./geometry.ts";
import { CollapseIcon, ExpandIcon } from "./icons.tsx";
import styles from "./kurowire.module.css";
import { doing, type Tool, useKurowire } from "./kurowire.ts";
import { setNeon, useNeon } from "./look.ts";
import { KeyItem } from "./menus.tsx";
import { useBoxes, useCamera, useStatuses } from "./stores.ts";
import { sure } from "./sure.ts";

/** A control with its name and keys on hover. */
export function Hint({
	of,
	label,
	children,
}: {
	readonly of?: keyof typeof COMMANDS;
	readonly label: string;
	readonly children: ReactElement<Record<string, unknown>>;
}) {
	const keys = useCommandKeys(COMMANDS[of ?? "clear"]);
	return (
		<Tooltip.Root>
			<Tooltip.Trigger render={children} />
			<Tooltip.Portal>
				<Tooltip.Positioner>
					<Tooltip.Popup data-kurowire-look="">
						{label}
						{of === undefined || keys === null ? null : <kbd className={styles.keys}>{keys}</kbd>}
					</Tooltip.Popup>
				</Tooltip.Positioner>
			</Tooltip.Portal>
		</Tooltip.Root>
	);
}

export function Dock({
	tool,
	onTool,
	roles,
	onLink,
	canLink,
	daemons,
}: {
	readonly tool: Tool;
	readonly onTool: (tool: Tool) => void;
	readonly roles: readonly Role[];
	readonly onLink: () => void;
	/** Whether what is selected can be linked. */
	readonly canLink: boolean;
	/** How many daemons are on. */
	readonly daemons: number;
}) {
	const { acts, mayEdit } = useKurowire();
	const neon = useNeon();
	const collapsed = useAllCollapsed();
	const press = (name: Tool, label: string, glyph: ReactNode) => (
		<Hint label={label} of={name}>
			<IconButton
				aria-label={label}
				aria-pressed={tool === name}
				className={styles.tool}
				data-kurowire-tool={name}
				density="default"
				onClick={() => onTool(name)}
			>
				{glyph}
			</IconButton>
		</Hint>
	);
	return (
		<div className={styles.dock} data-kurowire-solid="" role="toolbar">
			{press("select", "Select", <Pointer />)}
			{press("hand", "Move around", <Hand />)}
			{mayEdit ? (
				<>
					<span className={styles.divider} />
					<span className={styles.split}>
						<Hint label="Spawn agent" of="addAgent">
							<Button
								data-kurowire-add-agent=""
								hierarchy="primary"
								iconStart={<AddIcon />}
								onClick={() => acts.open({ kind: "agent" })}
							>
								Agent
							</Button>
						</Hint>
						<Menu.Root>
							<Menu.Trigger
								render={
									<Button aria-label="Spawn an agent by role" data-kurowire-roles="" hierarchy="primary">
										▾
									</Button>
								}
							/>
							<Menu.Portal>
								<Menu.Positioner align="end" side="top">
									<Menu.Popup className={styles.menu} data-kurowire-look="">
										<Menu.Group>
											<Menu.GroupLabel>By role</Menu.GroupLabel>
											{roles.map((role) => (
												<Menu.Item
													key={role.id}
													onClick={() => acts.open({ kind: "agent", role: role.name })}
												>
													{role.name}
												</Menu.Item>
											))}
										</Menu.Group>
									</Menu.Popup>
								</Menu.Positioner>
							</Menu.Portal>
						</Menu.Root>
					</span>
					<Hint label="Add note" of="addNote">
						<IconButton
							aria-label="Add note"
							data-kurowire-add-note=""
							density="default"
							onClick={() => acts.open({ kind: "note" })}
						>
							<DescriptionIcon />
						</IconButton>
					</Hint>
					<Hint label="Uplink what is selected" of="link">
						<IconButton
							aria-label="Uplink what is selected"
							density="default"
							disabled={!canLink}
							onClick={onLink}
						>
							<LinkIcon />
						</IconButton>
					</Hint>
					<Hint label="Protocols" of="protocols">
						<IconButton
							aria-label="Protocols"
							data-kurowire-protocols=""
							density="default"
							onClick={() => acts.open({ kind: "protocols" })}
						>
							<ViewAgendaIcon />
						</IconButton>
					</Hint>
					<Menu.Root>
						<Menu.Trigger
							render={
								<IconButton aria-label="More" data-kurowire-more="" density="default">
									<MoreHorizIcon />
								</IconButton>
							}
						/>
						<Menu.Portal>
							<Menu.Positioner side="top">
								<Menu.Popup className={styles.menu} data-kurowire-look="">
									<Menu.Item icon={<LayersIcon />} onClick={() => acts.open({ kind: "existing" })}>
										Add something already here…
									</Menu.Item>
									<Menu.Item
										data-kurowire-save-protocol=""
										icon={<ViewAgendaIcon />}
										onClick={() => acts.open({ kind: "protocols", saving: true })}
									>
										Save as protocol…
									</Menu.Item>
									<Menu.Item icon={<MonitoringIcon />} onClick={() => acts.open({ kind: "daemons" })}>
										Daemons{daemons === 0 ? "" : ` (${daemons} on)`}…
									</Menu.Item>
									<KeyItem
										menu={Menu}
										keys="collapseAll"
										data-kurowire-collapse-all=""
										icon={collapsed ? <ExpandIcon /> : <CollapseIcon />}
										onClick={() => acts.collapseAll(!collapsed)}
									>
										{collapsed ? "Open every agent" : "Collapse every agent"}
									</KeyItem>
									<KeyItem
										menu={Menu}
										keys="neon"
										data-kurowire-neon-toggle=""
										icon={<AutoAwesomeIcon />}
										onClick={() => setNeon(!neon)}
									>
										{neon ? "Neon theme off" : "Neon theme on"}
									</KeyItem>
									<Menu.Item icon={<SettingsIcon />} onClick={() => acts.open({ kind: "settings" })}>
										Grid settings…
									</Menu.Item>
								</Menu.Popup>
							</Menu.Positioner>
						</Menu.Portal>
					</Menu.Root>
				</>
			) : null}
		</div>
	);
}

/** Top right: who needs the person, everything stopped or held, the activity. */
export function TopControls({
	activity,
	onActivity,
	onNext,
}: {
	readonly activity: boolean;
	readonly onActivity: () => void;
	readonly onNext: () => void;
}) {
	const kurowire = useKurowire();
	useStatuses(kurowire.statuses);
	const { data, acts, mayEdit } = kurowire;
	const tones = data.agents.map((agent) => ({ id: agent.id, tone: doing(kurowire, agent.id).tone }));
	const needs = tones.filter(({ tone }) => tone === "needs" || tone === "failed" || tone === "answered").length;
	const working = tones.filter(({ tone }) => tone === "working").map(({ id }) => id);
	const { frozen } = data.settings;
	return (
		<div className={styles.top} data-kurowire-solid="">
			{frozen ? (
				<Button
					data-kurowire-unfreeze=""
					hierarchy="primary"
					onClick={() => void acts.run((edit, ctx) => edit.setSettings({ frozen: false }, ctx))}
				>
					Frozen · Unfreeze
				</Button>
			) : null}
			{needs > 0 ? (
				<Hint label="Next agent that needs you" of="nextWaiting">
					<Button data-kurowire-next="" hierarchy="secondary" onClick={onNext}>
						{needs} for you
					</Button>
				</Hint>
			) : null}
			{working.length > 0 && mayEdit ? (
				<Popover.Root>
					<Popover.Trigger
						render={
							<Button
								data-kurowire-working=""
								hierarchy="tertiary"
								iconStart={<span className={styles.dot} data-tone="working" />}
							>
								{working.length} running
							</Button>
						}
					/>
					<Popover.Portal>
						<Popover.Positioner align="end">
							<Popover.Popup className={styles.stopCard} data-kurowire-look="">
								<p>
									<b>Freeze</b> lets agents finish but holds what they send each other. The <b>kill switch</b>{" "}
									ends every run now.
								</p>
								<div className={styles.actions}>
									{frozen ? null : (
										<Popover.Close
											render={
												<Button
													hierarchy="secondary"
													onClick={() =>
														void acts.run((edit, ctx) => edit.setSettings({ frozen: true }, ctx))
													}
												>
													Freeze
												</Button>
											}
										/>
									)}
									<Popover.Close
										render={
											<Button
												hierarchy="secondary"
												iconStart={<StopCircleIcon />}
												onClick={() => acts.stop(working)}
												semantic="negative"
											>
												Kill switch
											</Button>
										}
									/>
								</div>
							</Popover.Popup>
						</Popover.Positioner>
					</Popover.Portal>
				</Popover.Root>
			) : null}
			<Hint label="Find an agent" of="findAgent">
				<IconButton
					aria-label="Find an agent"
					data-kurowire-find=""
					density="default"
					onClick={() => acts.open({ kind: "find" })}
				>
					<SearchIcon />
				</IconButton>
			</Hint>
			<Hint label="Activity" of="activity">
				<IconButton
					aria-label="Activity"
					aria-pressed={activity}
					data-kurowire-activity=""
					density="default"
					onClick={onActivity}
				>
					<DockToRightIcon />
				</IconButton>
			</Hint>
		</div>
	);
}

/** Top left, in a sector with a branch of its own: how it stands, and its merging. */
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
export function SectorBar() {
	const { data, sector: shown, git, acts, mayEdit } = useKurowire();
	const sector = data.sectors.find((each) => each.id === shown);
	const state = git.get(shown);
	if (sector === undefined || sector.kind !== "worktree" || sector.state !== "ready") {
		return null;
	}
	const facts =
		state === undefined
			? []
			: [
					state.ahead === 0
						? "nothing to merge yet"
						: `${state.ahead} commit${state.ahead === 1 ? "" : "s"} to merge`,
					state.dirty === 0 ? "" : `${state.dirty} uncommitted`,
					state.behind === 0 ? "" : `${state.behind} behind ${state.base}`,
				].filter((fact) => fact !== "");
	return (
		<div className={styles.sectorBar} data-kurowire-solid="" data-kurowire-sector-bar="">
			<code title={`This sector is a git worktree, on this branch, in ${sector.folder}`}>{sector.branch}</code>
			<span className={styles.muted}>git worktree</span>
			<span className={styles.muted}>{facts.join(" · ")}</span>
			{state === undefined || state.added + state.removed === 0 ? null : (
				<span className={styles.lineCount}>
					<ins>+{state.added}</ins> <del>−{state.removed}</del>
				</span>
			)}
			{state !== undefined && state.conflicts.length > 0 ? (
				<span className={styles.conflict} title={state.conflicts.join("\n")}>
					Conflicts with {state.base}
				</span>
			) : null}
			{mayEdit ? (
				<Button
					data-kurowire-merge=""
					density="compact"
					hierarchy={state !== undefined && state.ahead > 0 ? "primary" : "secondary"}
					iconStart={<PublishedWithChangesIcon />}
					onClick={() => acts.open({ kind: "merge", sector: sector.id })}
				>
					Merge…
				</Button>
			) : null}
			{sector.problem === "" ? null : <span className={styles.conflict}>{sector.problem}</span>}
		</div>
	);
}

/** Bottom right: the zoom, and a map of the sector that moves the view. */
export function ZoomControls({ onFit, onTidy }: { readonly onFit: () => void; readonly onTidy: () => void }) {
	const { acts, camera, mayEdit } = useKurowire();
	const collapsed = useAllCollapsed();
	const percent = useCamera(camera, ({ value }) => Math.round(value.zoom * 100));
	return (
		<div className={styles.zoom} data-kurowire-solid="">
			<Minimap />
			<div className={styles.zoomRow}>
				{mayEdit ? (
					<Hint label="Tidy up" of="tidy">
						<IconButton aria-label="Tidy up" data-kurowire-tidy="" onClick={onTidy}>
							<AutoAwesomeIcon />
						</IconButton>
					</Hint>
				) : null}
				<Hint label={collapsed ? "Open every agent" : "Collapse every agent"} of="collapseAll">
					<IconButton
						aria-label="Collapse every agent"
						aria-pressed={collapsed}
						data-kurowire-all=""
						onClick={() => acts.collapseAll(!collapsed)}
					>
						{collapsed ? <ExpandIcon /> : <CollapseIcon />}
					</IconButton>
				</Hint>
				<Hint label="Zoom out" of="zoomOut">
					<button
						aria-label="Zoom out"
						className={styles.zoomStep}
						onClick={() => camera.zoomBy(1 / 1.25)}
						type="button"
					>
						−
					</button>
				</Hint>
				<Hint label="Zoom to 100%" of="zoomReset">
					<button
						className={styles.percent}
						data-kurowire-zoom={percent}
						onClick={() => camera.zoomBy(1 / camera.value.zoom)}
						type="button"
					>
						{percent}%
					</button>
				</Hint>
				<Hint label="Zoom in" of="zoomIn">
					<button
						aria-label="Zoom in"
						className={styles.zoomStep}
						onClick={() => camera.zoomBy(1.25)}
						type="button"
					>
						+
					</button>
				</Hint>
				<Hint label="Fit the sector" of="fit">
					<button className={styles.percent} data-kurowire-fit="" onClick={onFit} type="button">
						Fit
					</button>
				</Hint>
			</div>
		</div>
	);
}

const MAP = { w: 188, h: 116 };

function Minimap() {
	const kurowire = useKurowire();
	const { boxes, camera, selected, data, statuses } = kurowire;
	useBoxes(boxes);
	useStatuses(statuses);
	useCamera(camera, ({ value }) => value);
	useCamera(camera, ({ size }) => size);
	const map = useRef<SVGSVGElement>(null);
	const all = boxes.all();
	if (all.length < 2) {
		return null;
	}
	const view = camera.view();
	const bounds = sure(boundsOf([...all, view]));
	const scale = Math.min(MAP.w / bounds.w, MAP.h / bounds.h);
	const [left, top] = [(MAP.w - bounds.w * scale) / 2, (MAP.h - bounds.h * scale) / 2];
	const at = (box: { x: number; y: number; w: number; h: number }) => ({
		x: left + (box.x - bounds.x) * scale,
		y: top + (box.y - bounds.y) * scale,
		width: box.w * scale,
		height: box.h * scale,
	});
	const go = (event: PointerEvent<SVGSVGElement>) => {
		const box = sure(map.current).getBoundingClientRect();
		const x = (event.clientX - box.left - left) / scale + bounds.x;
		const y = (event.clientY - box.top - top) / scale + bounds.y;
		const middle = centreOf(camera.view());
		camera.set({ ...camera.value, x: camera.value.x + x - middle.x, y: camera.value.y + y - middle.y });
	};
	const agents = new Set(data.agents.map((agent) => agent.id as string));
	return (
		<svg
			aria-hidden="true"
			className={styles.map}
			height={MAP.h}
			onPointerDown={(event) => {
				event.currentTarget.setPointerCapture(event.pointerId);
				go(event);
			}}
			onPointerMove={(event) => event.currentTarget.hasPointerCapture(event.pointerId) && go(event)}
			ref={map}
			width={MAP.w}
		>
			{all.map((box) => (
				<rect
					{...at(box)}
					data-pin={agents.has(box.id) ? undefined : ""}
					data-selected={selected.has(box.id) ? "" : undefined}
					data-tone={agents.has(box.id) ? doing(kurowire, box.id).tone : "idle"}
					key={box.id}
					rx={1.5}
				/>
			))}
			<rect className={styles.mapView} {...at(view)} rx={2} />
		</svg>
	);
}

const Pointer = () => (
	<svg aria-hidden="true" fill="currentColor" height="18" viewBox="0 0 24 24" width="18">
		<path d="M5 3l14 8.2-6.1 1.5L9.6 19z" />
	</svg>
);
const Hand = () => (
	<svg
		aria-hidden="true"
		fill="none"
		height="18"
		stroke="currentColor"
		strokeLinecap="round"
		strokeWidth="1.8"
		viewBox="0 0 24 24"
		width="18"
	>
		<path d="M12 3v18M3 12h18M12 3l-2.5 2.5M12 3l2.5 2.5M12 21l-2.5-2.5M12 21l2.5-2.5M3 12l2.5-2.5M3 12l2.5 2.5M21 12l-2.5-2.5M21 12l-2.5 2.5" />
	</svg>
);
