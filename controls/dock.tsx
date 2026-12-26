// The dock below the grid: the tools, and what can be added.

import { Button, IconButton, Menu } from "@earendil-works/elanor-react";
import {
	AddIcon,
	AutoAwesomeIcon,
	DescriptionIcon,
	LayersIcon,
	LinkIcon,
	MonitoringIcon,
	MoreHorizIcon,
	SettingsIcon,
	ViewAgendaIcon,
} from "@earendil-works/pi-roam/v1/web";
import type { ReactNode } from "react";
import { useAllCollapsed } from "../collapsed.ts";
import { CollapseIcon, ExpandIcon } from "../icons.tsx";
import shared from "../kurowire.module.css";
import { type Tool, useKurowire } from "../kurowire.ts";
import { setNeon, useNeon } from "../look.ts";
import { KeyItem } from "../menus.tsx";
import type { Role } from "../shapes.ts";
import styles from "./controls.module.css";
import { Hint } from "./hint.tsx";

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
	const { mayEdit } = useKurowire();
	return (
		<div className={styles.dock} data-kurowire-solid="" role="toolbar">
			<ToolButton label="Select" name="select" onTool={onTool} tool={tool}>
				<Pointer />
			</ToolButton>
			<ToolButton label="Move around" name="hand" onTool={onTool} tool={tool}>
				<Hand />
			</ToolButton>
			{mayEdit ? (
				<>
					<span className={styles.divider} />
					<span className={styles.split}>
						<SpawnButton />
						<RoleMenu roles={roles} />
					</span>
					<Adding canLink={canLink} onLink={onLink} />
					<MoreMenu daemons={daemons} />
				</>
			) : null}
		</div>
	);
}

/** One of the pointer's tools: pressed while it is the one in use. */
function ToolButton({
	name,
	label,
	tool,
	onTool,
	children,
}: {
	readonly name: Tool;
	readonly label: string;
	readonly tool: Tool;
	readonly onTool: (tool: Tool) => void;
	readonly children: ReactNode;
}) {
	return (
		<Hint label={label} of={name}>
			<IconButton
				aria-label={label}
				aria-pressed={tool === name}
				className={styles.tool}
				data-kurowire-tool={name}
				density="default"
				onClick={() => onTool(name)}
			>
				{children}
			</IconButton>
		</Hint>
	);
}

function SpawnButton() {
	const { acts } = useKurowire();
	return (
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
	);
}

function RoleMenu({ roles }: { readonly roles: readonly Role[] }) {
	const { acts } = useKurowire();
	return (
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
					<Menu.Popup className={shared.menu} data-kurowire-look="">
						<Menu.Group>
							<Menu.GroupLabel>By role</Menu.GroupLabel>
							{roles.map(({ id, name }) => (
								<Menu.Item key={id} onClick={() => acts.open({ kind: "agent", role: name })}>
									{name}
								</Menu.Item>
							))}
						</Menu.Group>
					</Menu.Popup>
				</Menu.Positioner>
			</Menu.Portal>
		</Menu.Root>
	);
}

/** What else is put on the grid: a note, uplinks between what is selected, a protocol. */
function Adding({ canLink, onLink }: { readonly canLink: boolean; readonly onLink: () => void }) {
	const { acts } = useKurowire();
	return (
		<>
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
				<IconButton aria-label="Uplink what is selected" density="default" disabled={!canLink} onClick={onLink}>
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
		</>
	);
}

/** What is needed now and then. */
function MoreMenu({ daemons }: { readonly daemons: number }) {
	const { acts } = useKurowire();
	const neon = useNeon();
	const collapsed = useAllCollapsed();
	return (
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
					<Menu.Popup className={shared.menu} data-kurowire-look="">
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
							data-kurowire-collapse-all=""
							icon={collapsed ? <ExpandIcon /> : <CollapseIcon />}
							keys="collapseAll"
							menu={Menu}
							onClick={() => acts.collapseAll(!collapsed)}
						>
							{collapsed ? "Open every agent" : "Collapse every agent"}
						</KeyItem>
						<KeyItem
							data-kurowire-neon-toggle=""
							icon={<AutoAwesomeIcon />}
							keys="neon"
							menu={Menu}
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
