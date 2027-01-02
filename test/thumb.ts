// A thumb on the grid's page on a phone: what it taps, the sheets that come of it, and the way to a card and back.
import { setTimeout as nap } from "node:timers/promises";
import { found, text, type What } from "./elements.ts";
import type { Hands } from "./hands.ts";

/** Any sheet, and the one called `name`. */
export const SHEET = "[data-kurowire-sheet][data-kurowire-dialog]";
export const sheet = (name: string) => `[data-kurowire-sheet][data-kurowire-dialog="${name}"]`;
/** A row or a button of sheet `name`, by how its words begin. */
export const row = (name: string, words: string) => text(`${sheet(name)} button`, words);
/** The button that does what sheet `name` is for. */
export const yes = (name: string) => `${sheet(name)} [data-kurowire-submit]`;
/** The page one is on, inside a card. */
export const HERE = "[data-kurowire-page]:not([inert])";
/** Whom one is with. */
export const WHO = '[data-kurowire-bar] [data-place="0"]';
/** The name of the sector the map shows. */
export const SECTOR = "[data-kurowire-sector-name]";
export const TOAST = "[data-kurowire-toast]";
export const onMap = (name: string) => `[data-kurowire-stage] [data-kurowire-name="${name}"]`;
/** As long as a page takes to grow out of its card, and a little. */
const GROWS = 420;
/** Who has just come back to the map isn't heard there for so long: it may be the second tap on the arrow. */
const CAME_BACK = 550;

/** The thumb of the one whose hands `of` answers. */
export function thumbOf(of: () => Hands) {
	const tap = async (what: What) => {
		await of().reach(what);
		await of().tap(await of().at(what));
	};
	/** Says yes in sheet `name`, once that can be pressed. */
	const agrees = async (name: string): Promise<void> => {
		const button = found(yes(name));
		await of().see(`${button}?.disabled === false && ${button}.ariaBusy !== "true"`);
		await tap(yes(name));
		await of().gone(sheet(name));
	};
	/** Thinks again in sheet `name`. */
	const cancels = async (name: string) => {
		await tap(row(name, "Cancel"));
		await of().gone(sheet(name));
	};
	const sectors = async () => {
		await nap(CAME_BACK);
		await tap(SECTOR);
		await of().there(`${sheet("where")} [data-kurowire-show-sector]`);
	};
	const goesTo = async (sector: string) => {
		await sectors();
		await tap(`${sheet("where")} [data-kurowire-show-sector="${sector}"]`);
		await of().gone(SHEET);
		await of().says(SECTOR, sector);
	};
	/** Goes inside card `name` of the sector shown, by the list of what is there. */
	const enters = async (name: string) => {
		await sectors();
		await tap('[data-kurowire-where="here"]');
		await tap(row("where", name));
		await of().gone(SHEET);
		await of().says(`${WHO} strong`, name);
		await nap(GROWS);
	};
	/** Presses the row that begins with `words` in the sheet of the card one is with. */
	const does = async (words: string) => {
		await tap("[data-kurowire-about]");
		await of().there(sheet("card"));
		await tap(row("card", words));
	};
	/** The same in the sheet of sector `name`. */
	const doesWith = async (name: string, words: string) => {
		await sectors();
		await tap(`${sheet("where")} [data-kurowire-sector-menu="${name}"]`);
		await of().says(sheet("card"), name);
		await tap(row("card", words));
	};
	/** Opens everything else there is to do with the grid, and presses the row that begins with `words`. */
	const more = async (words: string) => {
		await tap('[aria-label="Everything else"]');
		await of().there(sheet("more"));
		await tap(row("more", words));
	};
	/** Goes back to the map as the phone does, from whatever is open. */
	const leaves = async () => {
		for (let open = await of().count(SHEET); open > 0; open = await of().count(SHEET)) {
			await of().js("history.back()");
			// One that has a step open within it goes back in that first.
			for (let tries = 0; tries < 15 && (await of().count(SHEET)) === open; tries++) {
				await nap(100);
			}
			await nap(100);
		}
		// A note of a group leads to the list of them first. Never one step more: that leads out of the grid.
		const trail = `${HERE} [data-kurowire-trail]`;
		if (await of().has(trail)) {
			await of().js("history.back()");
			await of().gone(trail);
		}
		if (await of().has(HERE)) {
			await of().js("history.back()");
		}
		await of().gone("[data-kurowire-page]");
	};
	/** Opens what one can do with card `name` of the map: it is held, and let go where it was. */
	const holds = async (name: string) => {
		const at = await of().at(onMap(name));
		await of().fingers("touchStart", at);
		await of().there(`${onMap(name)}[data-held]`);
		await of().fingers("touchEnd");
		await of().says(sheet("card"), name);
	};
	return { tap, agrees, cancels, sectors, goesTo, enters, does, doesWith, more, leaves, holds };
}
