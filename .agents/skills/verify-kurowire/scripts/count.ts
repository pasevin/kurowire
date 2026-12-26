// Measures verification: which functions of the plugin ran while it was driven. A copy of the plugin gets a counter at
// the start of every function; what the functions do is left as it is. Only for measuring: proofs run on the plugin
// as it is.
//
// The server and the workers write what ran to files in `KUROWIRE_COUNT`; a page keeps it in its localStorage, which
// `test/kit.ts` reads before the page closes.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type ParserOptions, parse } from "@babel/parser";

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
		return textOf(parent.id, code).split(":")[0]!;
	}
	if (parent.type === "ObjectProperty" || parent.type === "ClassProperty") {
		return textOf(parent.key, code);
	}
	if (parent.type === "JSXExpressionContainer") {
		return textOf(parents.at(-2)?.name, code) || "child";
	}
	if (parent.type === "CallExpression") {
		return `${textOf(parent.callee, code).split("\n").at(-1)!.slice(-40)}()`;
	}
	return parent.type;
}

/** Every function of `code`, and `code` with each counted. */
export function counted(file: string, code: string): { readonly fns: readonly Fn[]; readonly code: string } {
	const fns: Fn[] = [];
	const puts: { readonly at: number; readonly text: string; readonly order: number }[] = [];
	const visit = (node: Node, parents: readonly Node[]) => {
		const body = node.body;
		if (FUNCTIONS.has(node.type) && isNode(body)) {
			const line = node.loc.start.line;
			const same = fns.filter((each) => each.line === line).length;
			const id = `${file}:${line}${same === 0 ? "" : `.${same}`}`;
			fns.push({ id, file, line, name: nameOf(node, parents, code) });
			const call = `globalThis.__kwRan?.(${JSON.stringify(id)})`;
			if (body.type === "BlockStatement") {
				const first = (body.directives as readonly Node[]).at(-1);
				puts.push({ at: first?.end ?? body.start + 1, text: `${call};`, order: 0 });
			} else {
				// An object in brackets has them outside itself.
				const open = (body.extra as { parenStart?: number } | undefined)?.parenStart;
				const [from, to] = open === undefined ? [body.start, body.end] : [open, closing(code, body.end)];
				puts.push({ at: from, text: `(${call}, `, order: 1 }, { at: to, text: ")", order: -1 });
			}
		}
		for (const [key, value] of Object.entries(node)) {
			if (key === "loc" || key === "extra" || key.endsWith("Comments")) {
				continue;
			}
			for (const each of Array.isArray(value) ? value : [value]) {
				if (isNode(each)) {
					visit(each, [...parents, node]);
				}
			}
		}
	};
	visit(parse(code, reading(file)).program as unknown as Node, []);
	let out = code;
	// From the end, so that nothing before moves; at one place the inner first.
	for (const { at, text } of puts.toSorted((a, b) => b.at - a.at || b.order - a.order)) {
		out = out.slice(0, at) + text + out.slice(at);
	}
	return { fns, code: out };
}
const closing = (code: string, from: number) => code.indexOf(")", from) + 1;

/** What every counted file starts with: it takes down each function the first time it runs. */
const counter = (folder: string) =>
	`globalThis.__kwRan ??= (() => { const ran = new Set(); const fs = globalThis.process?.getBuiltinModule?.("node:fs"); const file = ${JSON.stringify(join(folder, "ran-"))} + (globalThis.process?.pid ?? "") + ".txt"; return (id) => { if (ran.has(id)) return; ran.add(id); try { if (fs) fs.appendFileSync(file, id + "\\n"); else if (globalThis.localStorage) localStorage.setItem("kurowire-ran", (localStorage.getItem("kurowire-ran") ?? "") + id + "\\n"); } catch {} }; })();`;

/** The plugin's own files in `folder`. */
export const sources = (folder: string) =>
	readdirSync(folder).filter((file) => /\.tsx?$/.test(file) && !file.endsWith(".d.ts"));

/** Counts the plugin copied to `plugin`, its counts going to `folder`. */
export function count(plugin: string, folder: string): void {
	mkdirSync(folder, { recursive: true });
	for (const file of sources(plugin)) {
		const { code } = counted(file, readFileSync(join(plugin, file), "utf8"));
		writeFileSync(join(plugin, file), `${counter(folder)}\n${code}`);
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
