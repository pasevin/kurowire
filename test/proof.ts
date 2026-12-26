// Proofs, kept while the verification skill asks for them (`verify prove`): after each test, what was pressed and seen
// and what the page shows then, under the test's name.
import { appendFile, mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach } from "node:test";
import type { OpenedPage } from "@earendil-works/pi-roam/v1/testing";

const FOLDER = process.env.KUROWIRE_PROOF;
let shown: { readonly browser: OpenedPage["browser"]; readonly trace: string[] } | undefined;

/** The page the proofs are of from now on, and what is done on it. */
export function proven(browser: OpenedPage["browser"], trace: string[] = []): void {
	shown = { browser, trace };
}

export const slug = (name: string) =>
	name
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "")
		.slice(0, 90);

if (FOLDER !== undefined) {
	afterEach(async (test) => {
		const passed = "passed" in test && test.passed === true;
		await mkdir(FOLDER, { recursive: true });
		await appendFile(join(FOLDER, "tests.txt"), `${passed ? "pass" : "FAIL"} ${test.name}\n`);
		if (shown === undefined) {
			return;
		}
		const { browser, trace } = shown;
		const steps = trace.splice(0);
		const name = join(FOLDER, slug(test.name));
		const [where, words] = await browser
			.evaluate<[string, string]>("[location.pathname, document.body.innerText]")
			.catch(() => ["the page is closed", ""]);
		await writeFile(`${name}.txt`, [test.name, "", ...steps, "", `at ${where}, the page reads:`, words].join("\n"));
		await browser.screenshot(`${name}.png`).catch(() => undefined);
	});
}
