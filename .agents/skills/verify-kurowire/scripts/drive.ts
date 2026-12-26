// A Kurowire to drive by hand: a Pi of its own with a grid open in a browser, that does what it is told over a socket
// (`verify do …`), one line of JSON each way. Started by `verify launch`, ended by `verify stop`, or by itself when
// nobody told it anything for half an hour.
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { join } from "node:path";
import { sure } from "../../../../sure.ts";
import { desk } from "../../../../test/desk.ts";
import { card, composer, dialog, found, head, item, submit, text, type What } from "../../../../test/elements.ts";
import type { Point } from "../../../../test/hands.ts";
import type { Part } from "../../../../test/kit.ts";

const [folder] = process.argv.slice(2) as [string];
const socket = join(folder, "socket");
const shots = join(folder, "proof");
mkdirSync(shots, { recursive: true });
const { h, w, close } = await desk();

const TARGET = /^(?<kind>[a-z]+):(?<name>.+)$/u;
const TARGETS: Readonly<Record<string, (name: string) => What>> = {
	card,
	head,
	write: composer,
	item,
	dialog,
	button: (name) => text("button", name),
	submit,
};
/** What to press, as one says it: `card:Ann`, `item:Merge`, `dialog:agent`, `button:Done`; or a selector. */
function what(said: string): What {
	const { kind = "", name = "" } = TARGET.exec(said)?.groups ?? {};
	return TARGETS[kind]?.(name) ?? said;
}
/** A key and what is held with it, as one says it: `mod+z`, `shift+!`. */
function keysOf(said: string) {
	const parts = said === "+" ? ["+"] : said.split("+");
	const has = (name: string) => parts.slice(0, -1).includes(name);
	return [sure(parts.at(-1)), { shift: has("shift"), meta: has("mod"), alt: has("alt") }] as const;
}
const SPOT = /^(?<x>\d+),(?<y>\d+)$/u;
/** Where to press: on what one says, or at a spot of the page, `120,340`. */
async function at(said: string | undefined): Promise<Point> {
	const spot = SPOT.exec(sure(said))?.groups;
	return spot === undefined ? await h.at(what(sure(said))) : { x: Number(spot.x), y: Number(spot.y) };
}

const steps: Readonly<Record<string, (...args: string[]) => Promise<unknown>>> = {
	// What a person does.
	click: async (on, held = "") => h.point(await at(on), 1, keysOf(`${held}+x`)[1]),
	double: async (on) => h.point(await at(on), 2),
	menu: async (on) => h.menuAt(await at(on)),
	choose: (words) => h.choose(sure(words)),
	drag: async (from, ...to) => {
		const through: Point[] = [];
		for (const each of to) {
			through.push(await at(each));
		}
		return h.drag(await at(from), through, { hold: 120 });
	},
	type: (words) => h.write(sure(words)),
	fill: (on, words) => h.fill(what(sure(on)), sure(words)),
	key: (keys) => h.key(...keysOf(sure(keys))),
	gridkey: (keys) => h.gridKey(...keysOf(sure(keys))),
	// What there is to see.
	there: (on) => h.there(what(sure(on))),
	gone: (on) => h.gone(what(sure(on))),
	read: (on = "body") => h.js(`${found(what(on))}?.innerText ?? ""`),
	eval: (expression) => h.js(sure(expression)),
	errors: async () => h.page.browser.errors,
	shot: async (name = "now") => {
		const file = join(shots, `${name}.png`);
		await h.page.browser.screenshot(file);
		const page = await h.js<string>("document.body.innerText");
		writeFileSync(join(shots, `${name}.txt`), [...h.trace, "", page].join("\n"));
		return file;
	},
	// The grid's own state, read past the page: what a press really did.
	state: async (pick) => {
		const parts = pick === undefined ? (["agents", "cells", "links", "sectors", "tasks"] as const) : [pick as Part];
		return Object.fromEntries(await Promise.all(parts.map(async (part) => [part, await w.settled(part)])));
	},
	folder: async () => w.folder,
	// Seeds: an agent whose model answers what it is given, one answer a turn, as JSON.
	agent: async (name, answers = '["Done."]', more = "{}") => {
		const place = { x: (await w.agents()).length * 520, y: 0 };
		return w.add(sure(name), JSON.parse(answers) as string[], { ...place, ...(JSON.parse(more) as object) });
	},
};
/** The steps that answer something. */
const SEEN = new Set(["read", "eval", "errors", "shot", "state", "folder", "agent"]);

/** How long a step may take: what isn't there by then won't come. */
const PATIENCE = 10_000;
const late = (step: string, args: readonly string[]) =>
	new Promise<never>((_, failed) =>
		setTimeout(
			() => failed(new Error(`not within ${PATIENCE / 1000} seconds: ${[step, ...args].join(" ")}`)),
			PATIENCE,
		).unref(),
	);
/** Does a step, and says what came of it or why nothing did. */
async function answerTo(step: string, args: readonly string[]): Promise<{ ok: unknown } | { error: string }> {
	if (step === "stop") {
		return { ok: "stopped" };
	}
	const run = steps[step];
	if (run === undefined) {
		return { error: `no such step; there are: ${Object.keys(steps).join(", ")}` };
	}
	try {
		const did = await Promise.race([run(...args), late(step, args)]);
		return { ok: SEEN.has(step) ? did : "done" };
	} catch (error) {
		return { error: error instanceof Error ? error.message : String(error) };
	}
}

let last = Date.now();
let queue: Promise<unknown> = Promise.resolve();
const server = createServer((from) => {
	from.setEncoding("utf8");
	let said = "";
	from.on("error", () => undefined);
	from.on("data", (part) => {
		said += part;
		if (!said.endsWith("\n")) {
			return;
		}
		const [step = "", ...args] = JSON.parse(said) as string[];
		last = Date.now();
		// One after another, however they come.
		queue = queue.then(async () => {
			from.end(`${JSON.stringify(await answerTo(step, args))}\n`);
			if (step === "stop") {
				await end();
			}
		});
	});
});
async function end(): Promise<void> {
	server.close();
	rmSync(socket, { force: true });
	rmSync(join(folder, "pid"), { force: true });
	await close();
	process.exit(0);
}
server.listen(socket, () => {
	writeFileSync(join(folder, "pid"), String(process.pid));
	console.log("ready");
});
setInterval(() => {
	if (Date.now() - last > 30 * 60_000) {
		void end();
	}
}, 60_000);
process.on("SIGTERM", () => void end());
