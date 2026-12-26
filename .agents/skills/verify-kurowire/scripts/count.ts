// Measures verification: which functions of the plugin ran while it was driven. A copy of the plugin gets a counter at
// the start of every function; what the functions do is left as it is. Only for measuring: proofs run on the plugin
// as it is.
//
// The server and the workers write what ran to files in `KUROWIRE_COUNT`; a page keeps it in its localStorage, which
// `test/kit.ts` reads before the page closes.
import { globSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type ParserOptions, parse } from "@babel/parser";
import { sure } from "../../../../sure.ts";

/** A function as people find it: its file, its line, and its name or what it is given to. */
export interface Fn {
	readonly id: string;
	readonly file: string;
	readonly line: number;
	readonly name: string;
}

type Node = {
	readonly type: string;
	readonly start: number;
	readonly end: number;
	readonly loc: { readonly start: { readonly line: number } };
} & Record<string, unknown>;
const isNode = (value: unknown): value is Node =>
	typeof value === "object" && value !== null && typeof (value as { type?: unknown }).type === "string";

const reading = (file: string): ParserOptions => ({
	sourceType: "module",
	plugins: file.endsWith("x") ? ["typescript", "jsx"] : ["typescript"],
});
const FUNCTIONS = new Set([
	"FunctionDeclaration",
	"FunctionExpression",
	"ArrowFunctionExpression",
	"ObjectMethod",
	"ClassMethod",
	"ClassPrivateMethod",
]);

const textOf = (node: unknown, code: string) => (isNode(node) ? code.slice(node.start, node.end) : "");

/** What function `node` is called, by itself or by what it is given to. */
function nameOf(node: Node, parents: readonly Node[], code: string): string {
	const own = textOf(node.id ?? node.key, code);
	if (own !== "") {
		return own;
	}
	const parent = parents.at(-1);
	if (parent === undefined) {
		return "?";
	}
	if (parent.type === "VariableDeclarator") {
		return sure(textOf(parent.id, code).split(":")[0]);
	}
	if (parent.type === "ObjectProperty" || parent.type === "ClassProperty") {
		return textOf(parent.key, code);
	}
	if (parent.type === "JSXExpressionContainer") {
		return textOf(parents.at(-2)?.name, code) || "child";
	}
	if (parent.type === "CallExpression") {
		return `${sure(textOf(parent.callee, code).split("\n").at(-1)).slice(-40)}()`;
	}
	return parent.type;
}

/** What is right below `node` in the tree. */
const childrenOf = (node: Node): readonly Node[] =>
	Object.entries(node)
		.filter(([key]) => key !== "loc" && key !== "extra" && !key.endsWith("Comments"))
		.flatMap(([, value]): readonly unknown[] => (Array.isArray(value) ? value : [value]))
		.filter(isNode);

/** A function in the code, with its body and all it is in, the nearest last. */
interface Found {
	readonly node: Node;
	readonly body: Node;
	readonly parents: readonly Node[];
}

/** Every function from `node` down that has a body, each before those in it. */
function functionsIn(node: Node, parents: readonly Node[] = []): readonly Found[] {
	const { body, type } = node;
	const own = FUNCTIONS.has(type) && isNode(body) ? [{ node, body, parents }] : [];
	const around = [...parents, node];
	return [...own, ...childrenOf(node).flatMap((child) => functionsIn(child, around))];
}

/** What goes into the code at one place; where several do, by their order. */
interface Put {
	readonly at: number;
	readonly text: string;
	readonly order: number;
}

/** What makes `call` the first thing a function with `body` does. */
function putsIn(body: Node, call: string, code: string): readonly Put[] {
	if (body.type === "BlockStatement") {
		const directive = (body.directives as readonly Node[]).at(-1);
		return [{ at: directive?.end ?? body.start + 1, text: `${call};`, order: 0 }];
	}
	// An object in brackets has them outside itself.
	const { parenStart } = (body.extra ?? {}) as { readonly parenStart?: number };
	const end = parenStart === undefined ? body.end : code.indexOf(")", body.end) + 1;
	return [
		{ at: parenStart ?? body.start, text: `(${call}, `, order: 1 },
		{ at: end, text: ")", order: -1 },
	];
}

/** Every function of `code`, and `code` with each counted. */
export function counted(file: string, code: string): { readonly fns: readonly Fn[]; readonly code: string } {
	const fns: Fn[] = [];
	const puts: Put[] = [];
	for (const { node, body, parents } of functionsIn(parse(code, reading(file)).program as unknown as Node)) {
		const { line } = node.loc.start;
		const before = fns.filter((each) => each.line === line).length;
		const id = `${file}:${line}${before === 0 ? "" : `.${before}`}`;
		fns.push({ id, file, line, name: nameOf(node, parents, code) });
		puts.push(...putsIn(body, `globalThis.__kwRan?.(${JSON.stringify(id)})`, code));
	}
	let out = code;
	// From the end, so that nothing before moves; at one place the inner first.
	for (const { at, text } of puts.toSorted((a, b) => b.at - a.at || b.order - a.order)) {
		out = out.slice(0, at) + text + out.slice(at);
	}
	return { fns, code: out };
}

/**
 * Takes down each function the first time it runs: on the server and in a worker in a file that starts with `file`, on a
 * page in its storage. This very code goes into the plugin's files, so it uses nothing from around it.
 */
function counter(file: string): (id: string) => void {
	const ran = new Set<string>();
	const { process } = globalThis as Partial<typeof globalThis>;
	const fs = process?.getBuiltinModule?.("node:fs");
	const takeDown = (id: string) => {
		if (process !== undefined && fs !== undefined) {
			fs.appendFileSync(`${file}${process.pid}.txt`, `${id}\n`);
		} else {
			localStorage.setItem("kurowire-ran", `${localStorage.getItem("kurowire-ran") ?? ""}${id}\n`);
		}
	};
	return (id) => {
		if (ran.has(id)) {
			return;
		}
		ran.add(id);
		try {
			takeDown(id);
		} catch {
			// What can't be written down is missing from the count; the plugin goes on.
		}
	};
}

/** What of the repository isn't the plugin. */
const NOT_THE_PLUGIN = [".agents", "docs", "node_modules", "scripts", "site", "test"];

/** The plugin's own files in `folder`, those in folders of it too. */
export const sources = (folder: string): readonly string[] =>
	globSync("**/*.{ts,tsx}", { cwd: folder, exclude: NOT_THE_PLUGIN })
		.filter((file) => !file.endsWith(".d.ts"))
		.toSorted();

/** Counts the plugin copied to `plugin`, its counts going to `folder`. */
export function count(plugin: string, folder: string): void {
	mkdirSync(folder, { recursive: true });
	const start = `globalThis.__kwRan ??= (${counter.toString()})(${JSON.stringify(join(folder, "ran-"))});`;
	for (const file of sources(plugin)) {
		const { code } = counted(file, readFileSync(join(plugin, file), "utf8"));
		writeFileSync(join(plugin, file), `${start}\n${code}`);
	}
}

/** What ran, of all there is in `plugin`. */
export function tally(
	plugin: string,
	folder: string,
): { readonly all: readonly Fn[]; readonly ran: ReadonlySet<string> } {
	const all = sources(plugin).flatMap((file) => counted(file, readFileSync(join(plugin, file), "utf8")).fns);
	const ran = new Set(
		readdirSync(folder)
			.filter((file) => file.startsWith("ran-"))
			.flatMap((file) => readFileSync(join(folder, file), "utf8").split("\n")),
	);
	return { all, ran };
}
