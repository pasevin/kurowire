// The grid's page in a browser, for a test of its own, with the hands to work on it.
import { rm } from "node:fs/promises";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { openPage, owner, person, TEST_MODEL_PROVIDER, targetPath } from "@earendil-works/pi-roam/v1/testing";
import { STAGE } from "./elements.ts";
import { Hands } from "./hands.ts";
import { closePage, modelsNamed, pluginCopy, type World, world } from "./kit.ts";

export interface Desk {
	readonly h: Hands;
	readonly w: World;
	readonly close: () => Promise<void>;
}

/** Where the page of a world's grid is. */
export const addressOf = ({ pi, home, grid }: World) =>
	targetPath([pi, home], { kind: "thing", workspace: home, thing: grid });

/** A page on a grid of its own. */
export async function desk({
	looksOnly = false,
	phone = false,
	dark = false,
	models,
}: {
	looksOnly?: boolean;
	phone?: boolean;
	dark?: boolean;
	/** More models than the scripted one, by id and name. */
	models?: Readonly<Record<string, string>>;
} = {}): Promise<Desk> {
	const plugin = await pluginCopy();
	const provider = models === undefined ? undefined : await modelsNamed(models);
	const page = await openPage(
		{
			...(provider === undefined
				? { plugins: [plugin, TEST_MODEL_PROVIDER] }
				: { plugins: [plugin], shipped: [provider] }),
			as: looksOnly ? (server, ctx) => person(server, { name: "Mo" }, ctx) : owner,
			viewport: phone ? { width: 390, height: 844, phone } : { width: 1680, height: 980, phone },
			...(dark ? { colorScheme: "dark" as const } : {}),
			idleMs: 60_000,
		},
		context,
	);
	const w = await world(page.server);
	if (looksOnly) {
		await w.share({ kind: "person", person: page.as.person }, "viewer");
	}
	const h = new Hands(page);
	await page.open(addressOf(w));
	await h.there(STAGE);
	return {
		h,
		w,
		close: async () => {
			await closePage(page);
			await w.close();
			await rm(plugin, { recursive: true, force: true });
			if (provider !== undefined) {
				await rm(provider, { recursive: true, force: true });
			}
		},
	};
}
