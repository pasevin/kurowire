// The colours cells and sectors get when nobody chooses one: another each time.

import type { Hue } from "../shapes.ts";
import { sure } from "../sure.ts";

const CELLS: readonly Hue[] = ["violet", "green", "amber", "blue", "red", "teal"];
const SECTORS: readonly Hue[] = ["green", "violet", "amber", "teal", "red", "blue"];

export const cellHue = (nth: number): Hue => sure(CELLS[nth % CELLS.length]);
export const sectorHue = (nth: number): Hue => sure(SECTORS[nth % SECTORS.length]);
