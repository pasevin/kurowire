// How far letters stand out from what they stand on: colours as the page mixes them, and Pi's own.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

export type Light = readonly [number, number, number];
/** `#rrggbb` in red, green and blue. */
export const light = (colour: string): Light => {
	assert.match(colour, /^#[0-9a-f]{6}$/u, colour);
	return [1, 3, 5].map((at) => Number.parseInt(colour.slice(at, at + 2), 16)) as unknown as Light;
};
const mixed = (colour: Light, share: number, ground: Light): Light =>
	colour.map((part, at) => part * share + (ground[at] ?? 0) * (1 - share)) as unknown as Light;
const shareOf = (percent: string) => Number.parseFloat(percent) / 100;
/** `percent` of `colour` over `ground`: `color-mix(in srgb, …)`. */
export const over = (colour: Light, percent: string, ground: Light): Light => mixed(colour, shareOf(percent), ground);
/** As light adds up, 0 to 1 each. */
const linear = (colour: Light): Light =>
	colour.map((part) => {
		const of = part / 255;
		return of <= 0.040_45 ? of / 12.92 : ((of + 0.055) / 1.055) ** 2.4;
	}) as unknown as Light;
const shine = (colour: Light): number => {
	const [r, g, b] = linear(colour);
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** How much one stands out from the other, by the rule for the web (WCAG). */
export const contrast = (one: Light, other: Light): number => {
	const [a, b] = [shine(one), shine(other)];
	return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
};

const TOKENS = "node_modules/@earendil-works/design-tokens/dist/pi/tokens.css";
const OKLCH = /^oklch\((?<l>[\d.]+)% (?<c>[\d.]+) (?<h>[\d.]+)\)$/u;
const NAMED = /^var\((?<name>--[\w-]+)\)$/u;

/** Pi's own colours, by night or by day, as a screen shows them. */
export async function piColours(scheme: "dark" | "light"): Promise<(token: string) => Light> {
	const css = await readFile(TOKENS, "utf8");
	const blockOf = (selector: string) => {
		const from = css.indexOf(`\n${selector} {`);
		assert.notEqual(from, -1, selector);
		return css.slice(from, css.indexOf("\n}", from));
	};
	const said = [blockOf(":root"), ...(scheme === "dark" ? [blockOf(':root[data-color-scheme="dark"]')] : [])];
	const all = new Map(
		said.flatMap((block) =>
			[...block.matchAll(/(?<name>--[\w-]+):\s*(?<value>[^;]+);/gu)].map(({ groups }) => [
				groups?.name,
				groups?.value,
			]),
		),
	);
	const of = (token: string): Light => {
		const value = all.get(token) ?? "";
		const other = NAMED.exec(value)?.groups?.name;
		return other === undefined ? shown(value) : of(other);
	};
	return of;
}

/** `oklch(…)` in red, green and blue. */
function shown(value: string): Light {
	if (value.startsWith("#")) {
		return light(value);
	}
	const { l, c, h } = OKLCH.exec(value)?.groups ?? {};
	assert.ok(l !== undefined, value);
	const [much, turn] = [Number(c), (Number(h) * Math.PI) / 180];
	return seen([Number(l) / 100, much * Math.cos(turn), much * Math.sin(turn)]);
}

/** Colours as the eye goes from one to the next: how bright, and how far to green or red, blue or yellow. */
type Lab = readonly [number, number, number];
/** https://bottosson.github.io/posts/oklab */
function seen([bright, a, b]: Lab): Light {
	const [long, middle, short] = [
		bright + 0.396_337_777_4 * a + 0.215_803_757_3 * b,
		bright - 0.105_561_345_8 * a - 0.063_854_172_8 * b,
		bright - 0.089_484_177_5 * a - 1.291_485_548 * b,
	].map((part) => part ** 3) as [number, number, number];
	return [
		4.076_741_662_1 * long - 3.307_711_591_3 * middle + 0.230_969_929_2 * short,
		-1.268_438_004_6 * long + 2.609_757_401_1 * middle - 0.341_319_396_5 * short,
		-0.004_196_086_3 * long - 0.703_418_614_7 * middle + 1.707_614_701 * short,
	].map((part) => {
		const lit = Math.min(1, Math.max(0, part));
		return 255 * (lit <= 0.003_130_8 ? 12.92 * lit : 1.055 * lit ** (1 / 2.4) - 0.055);
	}) as unknown as Light;
}
function labOf(colour: Light): Lab {
	const [r, g, b] = linear(colour);
	const [long, middle, short] = [
		0.412_221_470_8 * r + 0.536_332_536_3 * g + 0.051_445_994_9 * b,
		0.211_903_498_2 * r + 0.680_699_545_1 * g + 0.107_396_956_6 * b,
		0.088_302_461_9 * r + 0.281_718_837_6 * g + 0.629_978_700_5 * b,
	].map(Math.cbrt) as [number, number, number];
	return [
		0.210_454_255_3 * long + 0.793_617_785 * middle - 0.004_072_046_8 * short,
		1.977_998_495_1 * long - 2.428_592_205 * middle + 0.450_593_709_9 * short,
		0.025_904_037_1 * long + 0.782_771_766_2 * middle - 0.808_675_766 * short,
	];
}
/** How far apart the eye sees two colours: it just tells 0.02. */
export const apart = (one: Light, other: Light): number => {
	const [a, b] = [labOf(one), labOf(other)];
	return Math.hypot(...a.map((part, at) => part - (b[at] ?? 0)));
};
/** `percent` of `colour` over `ground`, `in oklab`. */
export const overSeen = (colour: Light, percent: string, ground: Light): Light =>
	seen(mixed(labOf(colour), shareOf(percent), labOf(ground)));
