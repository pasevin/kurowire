// Pictures of each look on the same grid, Pi's own and those in the making too: the grid at work, one agent opened large, a file
// an agent named, the settings, and all of Pi with a session. They go to the folder it is called with, one by one and side by
// side; more words are the looks to draw.

import { setTimeout as nap } from "node:timers/promises";
import { desk } from "../../../../test/desk.ts";
import { card, dialog, fileChip, head, LARGE, section } from "../../../../test/elements.ts";
import { asked } from "./asked.ts";
import { Camera } from "./contact.ts";
import { harbour } from "./harbour.ts";
import { type State, walk } from "./walk.ts";

const [proof = ".", ...ids] = process.argv.slice(2);

const { h, w, close } = await desk();
await harbour(w);
await w.makeSession("Solo");
await h.there(`${card("Tomas")}[data-tone="working"]`);
await h.there(`${card("Lune")}[data-tone="needs"]`);
await h.there(`${card("Rafa")}[data-tone="failed"]`);
await h.says(card("Pia"), "See the plan for the rest");
await nap(1500);
await h.calm();

/** All of the sector, and nobody chosen. */
const all = async () => {
	await h.gridKey("Escape");
	await h.fit();
	await nap(700);
};
/** Goes near one and selects it, by the finder: from afar it has no head to press. */
const near = async (name: string) => {
	await h.gridKey("/");
	await h.there(dialog("find"));
	await h.write(name);
	await h.key("Enter");
	await h.there(`${card(name)}[data-selected] header`);
	await nap(900);
};
const settings = (name: string, more: Partial<State> = {}): State => ({
	name: `settings-${name}`,
	go: () => h.click(section(name)),
	...more,
});
const STATES: readonly State[] = [
	{ name: "grid", go: all },
	{ name: "selected", go: () => near("Pia").then(() => h.gridKey("i")), leave: () => h.gridKey("i") },
	{
		name: "asks",
		go: async () => {
			await near("Lune");
			await h.click(`${card("Lune")} [data-kurowire-choice="Amber, with the minutes"]`);
		},
		leave: all,
	},
	{ name: "plan", go: () => near("Tomas") },
	{ name: "said", go: () => near("Mira") },
	{ name: "said-open", go: () => h.click(`${card("Mira")} [data-kurowire-line]`) },
	{
		name: "notes",
		go: async () => {
			await all();
			await h.point(await h.at(`[data-kurowire-stage] [data-kurowire-name="Roadmap"]`));
			await h.gridKey("@", { shift: true });
			await nap(900);
		},
		leave: all,
	},
	{
		name: "large",
		go: () => near("Pia").then(() => h.gridKey("f")),
		leave: () => h.gridKey("Escape").then(() => h.gone(LARGE)),
	},
	{
		name: "file",
		go: async () => {
			await near("Pia");
			await h.click(fileChip("today.ts", card("Pia")));
			await h.there(`${dialog("shown")} [data-files-pane-file]`);
		},
		leave: () => h.key("Escape").then(() => h.gone(dialog("shown"))),
	},
	settings("look", { go: () => h.click("[data-kurowire-settings]").then(() => h.click(section("look"))) }),
	settings("roles"),
	settings("grid", { leave: () => h.key("Escape").then(() => h.gone(dialog("settings"))) }),
	{
		name: "session",
		go: async () => {
			await near("Pia");
			await h.menuOn(head("Pia"));
			await h.choose("Go to its session");
			await h.there("[data-coding-session]");
		},
	},
];

const camera = new Camera(h, proof);
await walk({ what: "desk", states: STATES, looks: asked(ids) }, camera, async () => {
	await h.page.browser.reload();
	await h.there("[data-kurowire-stage]");
	await nap(1500);
});
await camera.sheets("desk", { wide: 1120, across: 3 });
await close();
process.exit();
