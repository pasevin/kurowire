// The website's footage: Kurowire itself on a Pi of its own, with agents whose words are written in scenes/. Nothing in it
// is drawn by hand: every card, uplink, sector and merge is the app's, on a real git repository.
//
//   node --import @earendil-works/pi-roam/v1/testing/register site/studio/studio.ts [scene…]
//
// Needs CHROMIUM_BIN and ffmpeg. Writes to site/footage. The short ones, beside the words of the page, want STUDIO_SCALE=2,
// so that what is small on the page is sharp.
import { mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { openPage, owner, targetPath } from "@earendil-works/pi-roam/v1/testing";
// The camera's own line to the page, beside the driver's.
import { pageSession } from "../../node_modules/@earendil-works/pi-roam/dist/src/api/v1/testing/browser.js";
import { sure } from "../../sure.ts";
import { modelsNamed, pluginCopy, world } from "../../test/kit.ts";
import { MODELS, PROJECT } from "./cast.ts";
import { Film, type Frame } from "./film.ts";
import type { Act } from "./kit.ts";
import { BY_HAND } from "./scenes/byhand.ts";
import { CONCEPTS } from "./scenes/concepts.ts";
import { CREW } from "./scenes/crew.ts";
import { IDEAS } from "./scenes/ideas.ts";
import { LOOKS } from "./scenes/looks.ts";
import { NOTES } from "./scenes/notes.ts";
import { SECTORS } from "./scenes/sectors.ts";
import { SHOP } from "./scenes/shop.ts";
import type { Short } from "./scenes/short.ts";
import { TOGETHER } from "./scenes/together.ts";

const SCENES: Readonly<Record<string, Act>> = {
	...CREW,
	...SECTORS,
	...BY_HAND,
	...TOGETHER,
	...SHOP,
	...NOTES,
	...LOOKS,
};
const SHORT: Readonly<Record<string, Short>> = { ...CONCEPTS, ...IDEAS };

const OUT = fileURLToPath(new URL("../footage/", import.meta.url));
const VIEW = { width: 1344, height: 760, phone: false } as const;
/** Pi's top bar is above the picture, its list beside it folded. */
const FRAME: Frame = { width: 1280, height: 720, top: 40, left: 64 };
/** How many of the screen's points a page's point is (chromium.sh): 1.5 makes a picture 1920 wide. */
const SCALE = Number(process.env.STUDIO_SCALE ?? 1.5);

async function main(): Promise<void> {
	const wanted = process.argv.slice(2);
	const names = wanted.length === 0 ? Object.keys({ ...SCENES, ...SHORT }) : wanted;
	await mkdir(OUT, { recursive: true });
	const plugin = await pluginCopy();
	// The words come at a pace one can read.
	const model = await modelsNamed(MODELS, { named: "demo", pace: 85 });
	try {
		for (const name of names) {
			await scene(name, plugin, model);
		}
	} finally {
		await rm(plugin, { recursive: true, force: true });
		await rm(model, { recursive: true, force: true });
	}
}

/** Where on earth it is between ten and eleven in the morning now: the clock on the films says so, whenever they are made. */
function morning(): string {
	const east = ((10 - new Date().getUTCHours() + 36) % 24) - 12;
	return east === 0 ? "Etc/GMT" : `Etc/GMT${east > 0 ? "-" : "+"}${Math.abs(east)}`;
}

async function scene(name: string, plugin: string, model: string): Promise<void> {
	const { act, frame } = SHORT[name] ?? { act: sure(SCENES[name]), frame: FRAME };
	const page = await openPage(
		{
			plugins: [plugin],
			shipped: [model],
			as: owner,
			viewport: VIEW,
			idleMs: 60_000,
			colorScheme: name === "neon" ? "light" : "dark",
			allowWarnings: "footage",
		},
		context,
	);
	const w = await world(page.server, PROJECT);
	try {
		await page.browser.call("Emulation.setDeviceMetricsOverride", {
			width: VIEW.width,
			height: VIEW.height,
			deviceScaleFactor: 0,
			mobile: false,
		});
		await page.browser.call("Emulation.setTimezoneOverride", { timezoneId: morning() });
		await page.browser.evaluate(`localStorage.setItem("pasevin.kurowire.neon", "on")`);
		await page.browser.evaluate(`localStorage.setItem("pasevin.kurowire.rail", "folded")`);
		await page.open(targetPath([w.pi, w.home], { kind: "thing", workspace: w.home, thing: w.grid }));
		await page.browser.wait(`document.querySelector("[data-kurowire-stage]") !== null`);
		const film = new Film(page, await pageSession(page.browser), OUT, frame, SCALE, VIEW.width);
		await page.browser.click('button[aria-label*="sidebar" i]');
		await film.cursor();
		await act({ w, film, page });
	} catch (error) {
		await page.browser.screenshot(join(OUT, `failed-${name}.png`)).catch(() => undefined);
		throw error;
	} finally {
		await page.close(context);
		await w.close();
	}
}

await main();
