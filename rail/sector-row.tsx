// One sector in the list: a press shows it, a double click names it anew, and its menu does the rest.

import { Menu } from "@earendil-works/elanor-react";
import { CallSplitIcon, CloseIcon, EditIcon, HomeIcon, PublishedWithChangesIcon } from "@earendil-works/pi-roam/v1/web";
import { type MouseEvent, useState } from "react";
import { useKurowire } from "../kurowire.ts";
import { DotsMenu } from "../parts/dots-menu.tsx";
import { Rename } from "../parts/rename.tsx";
import { twiceIn } from "../press.ts";
import type { Sector } from "../shapes.ts";
import styles from "./rail.module.css";
import { SectorDot, SectorWords } from "./sector-words.tsx";

/** What a sector is, for who points at it. */
const KIND: Record<Sector["kind"], string> = {
	core: "The project's own folder and branch",
	worktree: "A git worktree: its own branch, in its own folder",
	shared: "Works in the project's folder, without a worktree",
};

export function SectorRow({
	sector,
	folded,
	over,
}: {
	readonly sector: Sector;
	readonly folded: boolean;
	readonly over: boolean;
}) {
	const { acts, mayEdit, sector: at } = useKurowire();
	const [naming, setNaming] = useState(false);
	const { id, name, hue, kind, state } = sector;
	const isCore = kind === "core";
	const shown = at === id;
	const onDoubleClick = ({ currentTarget }: MouseEvent) => {
		if (mayEdit && !isCore && twiceIn(currentTarget)) {
			setNaming(true);
		}
	};
	return (
		<li
			className={styles.sector}
			data-hue={hue}
			data-kurowire-to-sector={id}
			data-over={over ? "" : undefined}
			data-shown={shown ? "" : undefined}
			data-state={state}
		>
			<button
				aria-current={shown ? "true" : undefined}
				className={styles.sectorPress}
				data-kurowire-show-sector={name}
				onClick={() => acts.show(id)}
				onDoubleClick={onDoubleClick}
				title={folded ? name : KIND[kind]}
				type="button"
			>
				<span className={styles.sectorIcon}>{isCore ? <HomeIcon /> : <CallSplitIcon />}</span>
				{folded ? <SectorDot id={id} /> : <SectorWords naming={naming} sector={sector} />}
			</button>
			{naming ? (
				<Rename
					className={styles.renameSector}
					name={name}
					onClose={() => setNaming(false)}
					onRename={(next) => void acts.run((edit, ctx) => edit.updateSector({ id, name: next }, ctx))}
				/>
			) : null}
			{folded || !mayEdit || isCore || state !== "ready" ? null : (
				<SectorMenu onRename={() => setNaming(true)} sector={sector} />
			)}
		</li>
	);
}

function SectorMenu({
	sector: { id, name, kind },
	onRename,
}: {
	readonly sector: Sector;
	readonly onRename: () => void;
}) {
	const { acts } = useKurowire();
	return (
		<div className={styles.sectorMenu}>
			<DotsMenu align="start" handle="sector-menu" label={`${name}'s menu`} value={name}>
				<Menu.Item icon={<EditIcon />} onClick={onRename}>
					Rename
				</Menu.Item>
				{kind === "worktree" ? (
					<Menu.Item icon={<PublishedWithChangesIcon />} onClick={() => acts.open({ kind: "merge", sector: id })}>
						Merge…
					</Menu.Item>
				) : null}
				<Menu.Separator />
				<Menu.Item icon={<CloseIcon />} onClick={() => acts.open({ kind: "close", sector: id })}>
					Close sector…
				</Menu.Item>
			</DotsMenu>
		</div>
	);
}
