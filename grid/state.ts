// How a person looks at the grid and uses it: theirs alone, and gone with the page but for the sector.

import { useEffect, useState } from "react";
import { type Ask, folders } from "../folders.ts";
import type { Data, Dialog, Tool } from "../kurowire.ts";
import { CORE } from "../shapes.ts";
import { useCamera } from "../stores/camera.ts";
import { useMarks } from "./marks.tsx";
import { NONE, type Scene, type Setters } from "./scene.ts";
import { lastSector } from "./stage.ts";
import type { View } from "./view.ts";

export function useGridState(grid: string) {
	const [sector, setSector] = useState(() => lastSector(grid) ?? CORE);
	const [selected, setSelected] = useState(NONE);
	const [tool, setTool] = useState<Tool>("select");
	const [dialog, setDialog] = useState<Dialog>();
	const [focused, setFocused] = useState<string>();
	const [picked, setPicked] = useState<string>();
	const [hinting, setHinting] = useState<string>();
	const { marks, mark } = useMarks();
	const set: Setters = {
		setSector,
		setSelected,
		setTool,
		setDialog,
		setFocused,
		setPicked,
		setHinting,
		mark,
	};
	return { sector, selected, tool, dialog, focused, picked, hinting, marks, set };
}

/** Does what the sidebar asks this grid for, once the grid has what it names. */
export function useAsked(grid: string, data: Data, scene: Scene, view: View): void {
	useEffect(() => folders.serve(grid, (asked) => doAsked(asked, data, scene, view)), [grid, data, scene, view]);
}

/** Does what is asked; whether what it names is there. */
function doAsked(
	{ add, card: cardId, cell: cellId, sector }: Ask,
	{ agents, cells, pins }: Data,
	{ setDialog, setFocused, setSector }: Scene,
	{ show, showCell }: View,
): boolean {
	const card = [...agents, ...pins].find(({ id }) => id === cardId);
	const cell = cells.find(({ id }) => id === cellId);
	if ((cardId !== undefined && card === undefined) || (cellId !== undefined && cell === undefined)) {
		return false;
	}
	if (card !== undefined) {
		show(card.sector, card.id);
		return true;
	}
	setFocused(undefined);
	if (sector !== undefined) {
		setSector(sector);
	}
	if (add !== undefined) {
		setDialog(
			add === "note" ? { kind: "note" } : { kind: "agent", ...(cell === undefined ? {} : { cell: cell.id }) },
		);
	} else if (cell !== undefined) {
		showCell(cell);
	}
	return true;
}

/** Tells the sidebar what is selected here, while this grid is the one on the page: it marks those agents. */
export function useChosen(grid: string, selected: ReadonlySet<string>, { camera }: Scene): void {
	const onPage = useCamera(camera, ({ size }) => size.width > 0);
	useEffect(() => {
		if (onPage) {
			folders.choose({ grid, ids: selected });
		}
	}, [onPage, grid, selected]);
}
