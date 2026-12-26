// The next version, from what stands in .changeset: in package.json and plugin.json, the changelog, the README and on the site.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const run = (command: string, args: readonly string[], cwd = ".") =>
	execFileSync(command, args, { cwd, stdio: "inherit" });
const edit = (file: string, change: (all: string) => string) => writeFileSync(file, change(readFileSync(file, "utf8")));
const versionNow = () => (JSON.parse(readFileSync("package.json", "utf8")) as { version: string }).version;

// It takes every changeset and writes at once, so nobody may set it off by asking what it does.
const [argument] = process.argv.slice(2);
if (argument !== undefined) {
	throw new Error(`This takes no arguments, and got ${argument}. How a release is made: CONTRIBUTING.md`);
}

const before = versionNow();
run("node_modules/.bin/changeset", ["version"]);
const after = versionNow();
if (after === before) {
	throw new Error("No changeset asks for a release. Write one: npx changeset");
}

edit("CHANGELOG.md", (all) => {
	// Ours has one list for a version, the biggest changes first.
	const from = all.indexOf(`## ${after}`);
	const to = all.indexOf("\n## [", from);
	const mine = all
		.slice(from, to)
		.replace(`## ${after}`, `## [${after}]`)
		.replace(/^### .* Changes\n+/gmu, "")
		.replace(/\n{2,}- /gu, "\n- ")
		.replace(`## [${after}]\n`, `## [${after}]\n\n`);
	return `${all.slice(0, from)}${mine.trimEnd()}\n${all.slice(to)}`;
});
edit("README.md", (all) =>
	all.replaceAll(`kurowire@v${before}`, `kurowire@v${after}`).replaceAll(`kurowire@${before}`, `kurowire@${after}`),
);
edit("plugin.json", (all) => all.replace(`"version": "${before}"`, `"version": "${after}"`));
run("npm", ["install", "--package-lock-only", "--ignore-scripts", "--no-audit", "--no-fund"]);
if (existsSync("site/assets/promo.mp4")) {
	run("node", ["build.ts"], "site");
} else {
	console.warn(
		"The site still says the last version: its films aren't in git, so build it where they are (site/build.ts).",
	);
}
