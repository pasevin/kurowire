// What an agent's tools are for, and what a call of one does, in a few words.

import { oneOf, type Static } from "@earendil-works/pi-roam/v1";
import { capital, shortened } from "./words.ts";

/** What a tool is for: a card shows one icon for each. */
export const Using = oneOf("run", "read", "edit", "script", "crew", "web", "note", "plug", "tool");
export type Using = Static<typeof Using>;

const KNOWN = new Map<string, Using>([
	["bash", "run"],
	["read", "read"],
	["ls", "read"],
	["grep", "read"],
	["find", "read"],
	["glob", "read"],
	["edit", "edit"],
	["write", "edit"],
	["codemode", "script"],
	["assign_task", "crew"],
	["message_agent", "crew"],
	["spawn_agent", "crew"],
	["open_sector", "crew"],
]);
const WEB = /web|search|fetch|browse|url/iu;
const NOTE = /document|note/iu;

/** What a tool is for; `undefined`: nothing worth an icon. */
export function usingOf(tool: string): Using | undefined {
	if (tool === "report_status") {
		return undefined;
	}
	const known = KNOWN.get(tool);
	if (known !== undefined) {
		return known;
	}
	if (WEB.test(ownName(tool))) {
		return "web";
	}
	if (NOTE.test(tool)) {
		return "note";
	}
	return tool.startsWith("mcp__") ? "plug" : "tool";
}

/** `mcp__github__create_issue`: `create_issue`. */
const ownName = (tool: string): string => tool.split("__").at(-1) ?? tool;

/** The most letters of what an agent does now. */
const MOST = 160;
/** How much of a path says which file it is. */
const FOLDER_AND_FILE = -2;
const JOINT = /[_-]+/gu;

/** What a call does, in a few words. */
export function toolWords(tool: string, args: Readonly<Record<string, unknown>>): string {
	const said = (key: string): string => {
		const value = args[key];
		return typeof value === "string" ? value : "";
	};
	const file = said("path").split("/").slice(FOLDER_AND_FILE).join("/");
	switch (tool) {
		case "bash":
			return shortened(`$ ${said("command").trim().split("\n")[0] ?? ""}`, MOST);
		case "read":
			return `Reading ${file}`;
		case "write":
			return `Writing ${file}`;
		case "edit":
			return `Editing ${file}`;
		case "codemode":
			return "Running a script";
		case "assign_task":
			return assigning(args.tasks);
		case "message_agent":
			return `Writing to ${said("to") || "another agent"}`;
		case "report_status":
			return "Reporting where it stands";
		case "spawn_agent":
			return `Spawning ${said("name") || "an agent"}`;
		case "open_sector":
			return `Opening sector ${said("name")}`;
		default:
			return capital(ownName(tool).replaceAll(JOINT, " ").trim()) || "Working";
	}
}

/** What handing out `tasks` is called: as its agent wrote them, so nothing about them is sure. */
function assigning(tasks: unknown): string {
	const all = (Array.isArray(tasks) ? tasks : []) as readonly { readonly to?: string; readonly title?: string }[];
	const [first] = all;
	if (first !== undefined && all.length === 1) {
		return shortened(`Assigning ${first.to ?? "a task"}: ${first.title ?? ""}`, MOST);
	}
	return `Assigning ${all.length === 0 ? "some" : all.length} tasks`;
}
