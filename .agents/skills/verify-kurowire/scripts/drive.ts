// A Kurowire to drive by hand: a Pi of its own with a grid open in a browser, that does what it is told over a socket
// (`verify do …`), one line of JSON each way. Started by `verify launch`, ended by `verify stop`, or by itself when
// nobody told it anything for half an hour.
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { join } from "node:path";
import { card, desk, dialog, item, text } from "../../../../test/hands.ts";

const [folder] = process.argv.slice(2) as [string];
const socket = join(folder, "socket");
const shots = join(folder, "proof");
mkdirSync(shots, { recursive: true });
const { h, w, close } = await desk();

/** What to press, as one says it: `card:Ann`, `item:Merge`, `dialog:agent`, `button:Done`; or a selector. */
function what(said: string): string {
	const [, kind, name] = /^(card|head|write|item|dialog|button|submit):(.+)$/.exec(said) ?? [];
	if (kind === undefined || name === undefined) {
		return said;
	}
	if (kind === "card") {
		return card(name);
	}
	if (kind === "head") {
		return `${card(name)} header strong`;
	}
	if (kind === "write") {
		return `${card(name)} [data-composer-field] [contenteditable]`;
	}
	if (kind === "item") {
		return item(name);
	}
	if (kind === "dialog") {
		return dialog(name);
	}
	if (kind === "submit") {
		return `${dialog(name)} [data-kurowire-submit]`;
	}
	return text("button", name);
}
const keysOf = (said: string) => {
	const parts = said === "+" ? ["+"] : said.split("+");
	const has = (name: string) => parts.slice(0, -1).includes(name);
	return [parts.at(-1)!, { shift: has("shift"), meta: has("mod"), alt: has("alt") }] as const;
};
const at = async (said: string) => {
	const [, x, y] = /^(\d+),(\d+)$/.exec(said) ?? [];
	return x === undefined ? h.at(what(said)) : { x: Number(x), y: Number(y) };
};

const steps: Record<string, (...args: string[]) => Promise<unknown>> = {
	// What a person does.
	click: async (on, keys = "x") => h.point(await at(on!), 1, keysOf(`${keys}+x`)[1]),
	double: async (on) => h.point(await at(on!), 2),
	menu: async (on) => h.point(await at(on!), 1, {}, "right"),
	choose: async (words) => h.choose(words!),
	drag: async (from, ...to) => {
		const through: Awaited<ReturnType<typeof at>>[] = [];
		for (const each of to) {
			through.push(await at(each));
		}
		return h.drag(await at(from!), through, { hold: 120 });
	},
	type: async (words) => h.write(words!),
	fill: async (field, words) => h.fill(what(field!), words!),
	key: async (keys) => h.key(...keysOf(keys!)),
	gridkey: async (keys) => h.gridKey(...keysOf(keys!)),
	// What there is to see.
	there: async (on) => h.there(what(on!)),
	gone: async (on) => h.gone(what(on!)),
	read: async (on = "body") => h.js(`document.querySelector(${JSON.stringify(what(on))})?.innerText ?? ""`),
	eval: async (expression) => h.js(expression!),
	errors: async () => h.page.browser.errors,
	shot: async (name = "now") => {
		const file = join(shots, `${name}.png`);
		await h.page.browser.screenshot(file);
		writeFileSync(
			join(shots, `${name}.txt`),
			[...h.trace, "", await h.js<string>("document.body.innerText")].join("\n"),
		);
		return file;
	},
	// The grid's own state, read past the page: what a press really did.
	state: async (pick) =>
		w.as(async ({ read }, ctx) => {
			const { until } = await import("@earendil-works/pi-roam/v1");
			const wanted =
				pick === undefined ? (["agents", "cells", "links", "sectors", "tasks"] as const) : [pick as "agents"];
			return Object.fromEntries(
				await Promise.all(wanted.map(async (each) => [each, await until(read[each] as never, () => true, ctx)])),
			);
		}),
	folder: async () => w.folder,
	// Seeds: an agent whose model answers what it is given, one answer a turn, as JSON.
	agent: async (name, answers = '["Done."]', more = "{}") =>
		w.add(name!, JSON.parse(answers), { x: (await w.agents()).length * 520, y: 0, ...JSON.parse(more) }),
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

let last = Date.now();
let queue: Promise<unknown> = Promise.resolve();
const end = async () => {
	server.close();
	rmSync(socket, { force: true });
	rmSync(join(folder, "pid"), { force: true });
	await close();
	process.exit(0);
};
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
		queue = queue.then(async () => {
			let answer: { readonly ok?: unknown; readonly error?: string };
			try {
				if (step === "stop") {
					answer = { ok: "stopped" };
				} else if (steps[step] === undefined) {
					throw new Error(`no such step; there are: ${Object.keys(steps).join(", ")}`);
				} else {
					const did = await Promise.race([steps[step](...args), late(step, args)]);
					answer = { ok: SEEN.has(step) ? did : "done" };
				}
			} catch (error) {
				answer = { error: error instanceof Error ? error.message : String(error) };
			}
			from.end(`${JSON.stringify(answer)}\n`);
			if (step === "stop") {
				await end();
			}
		});
	});
});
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
