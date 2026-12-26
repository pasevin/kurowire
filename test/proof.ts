// Proofs, kept while the verification skill asks for them (`verify prove`): after each test, what was pressed and seen
// and what the page shows then, under the test's name.
import { appendFile, mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, type SuiteContext, type TestContext } from "node:test";
import type { OpenedPage } from "@earendil-works/pi-roam/v1/testing";

let shown: { readonly browser: OpenedPage["browser"]; readonly trace: string[] } | undefined;

/** The page the proofs are of from now on, and what is done on it. */
export function proven(browser: OpenedPage["browser"], trace: string[] = []): void {
	shown = { browser, trace };
}

/** A test's name as a file's. */
export const slug = (name: string) =>
	name
		.toLowerCase()
		.replace(/[^a-z0-9]+/gu, "-")
		.replace(/^-|-$/gu, "")
		.slice(0, 90);

/** Keeps how a test did in `folder`, what was done in it, and what the page shows after it. */
const keepIn = (folder: string) => async (test: TestContext | SuiteContext) => {
	const passed = "passed" in test && test.passed === true;
	await mkdir(folder, { recursive: true });
	await appendFile(join(folder, "tests.txt"), `${passed ? "pass" : "FAIL"} ${test.name}\n`);
	if (shown === undefined) {
		return;
	}
	const { browser, trace } = shown;
	const steps = trace.splice(0);
	const file = join(folder, slug(test.name));
	const [where, words] = await browser
		.evaluate<[string, string]>("[location.pathname, document.body.innerText]")
		.catch(() => ["the page is closed", ""]);
	await writeFile(`${file}.txt`, [test.name, "", ...steps, "", `at ${where}, the page reads:`, words].join("\n"));
	await browser.screenshot(`${file}.png`).catch(() => undefined);
};

const FOLDER = process.env.KUROWIRE_PROOF;
if (FOLDER !== undefined) {
	afterEach(keepIn(FOLDER));
}
