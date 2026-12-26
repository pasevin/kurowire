// What the short films beside the words of the page have in common. Each takes a few seconds and ends on the picture that
// stands there while it doesn't play.
import { BACKGROUND_CONTEXT as context, withTicks } from "@earendil-works/pi-roam/v1";
import { DocumentKind } from "@earendil-works/pi-roam/v1/markdown-documents";
import { sure } from "../../../sure.ts";
import { script } from "../../../test/kit.ts";
import { type Frame, later } from "../film.ts";
import { clockStuckAt } from "../inpage.ts";
import { type Act, edits, look, type Stage } from "../kit.ts";

export interface Short {
	readonly frame: Frame;
	readonly act: Act;
}

/** Out of the middle of the page, where nothing of Pi's or the grid's own stands over the cards. */
export const SMALL: Frame = { width: 384, height: 240, left: 480, top: 200, wide: 768 };
export const LARGE: Frame = { width: 800, height: 500, left: 300, top: 120, wide: 1280 };
/** With the list of sectors at its left. */
export const LISTED: Frame = { width: 800, height: 500, left: 64, top: 40, wide: 1280 };
/** Where the grid begins on the page: beside the folded list of sectors. */
export const FOLDED = 120;

/** Shows the grid with its point `x`, `y` in the corner of the picture. */
export const frames = (stage: Stage, { left, top }: Frame, x: number, y: number, zoom: number, shown?: string) =>
	look(stage, x - (left - FOLDED) / zoom, y - (top - 40) / zoom, zoom, "core", shown);

/** Puts a note on the grid; its card's id and its document's. */
export async function note(
	stage: Stage,
	name: string,
	text: string,
	box: { readonly x: number; readonly y: number; readonly w: number; readonly h: number },
) {
	const { id, thing } = await edits(stage, (edit, ctx) => edit.addNote({ name, text }, ctx));
	await edits(stage, (edit, ctx) => edit.place({ boxes: [{ id, ...box }] }, ctx));
	return { id, document: thing as string };
}
/** An agent writes in a document, as it does it by itself: in Pi's code mode. */
export const writes = (document: string, ...changes: readonly (readonly [old: string, words: string])[]) =>
	script(
		`await tools.pi__markdown_documents__document__edit(${JSON.stringify({
			document,
			edits: changes.map(([old, words]) => ({ old, new: words })),
		})});`,
	);
/** Once document `id` says `words`. */
export const written = ({ w }: Stage, id: string, words: string) =>
	w.link.root(async (ctx) => {
		const document = await ctx.get(DocumentKind.contract, { workspace: w.home, thing: id as never });
		while (!(await sure(withTicks(document, "read")).readText({}, ctx)).markdown.includes(words)) {
			await later(50);
		}
	}, context);

/** Has every message say it is `time`: a night passes in a second here. */
export const clockSays = ({ page }: Stage, time: string) => page.browser.evaluate(clockStuckAt(time));
