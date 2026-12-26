// The page's few moving parts: the wire, the chat that comes apart, films that play while they are seen or take turns, the
// promo, and Kuro.
import { sure } from "../../sure.ts";
import { cinema, film } from "./films.ts";
import { kuro } from "./kuro.ts";
import { relay } from "./relay.ts";
import { untie } from "./untie.ts";
import { wire } from "./wire.ts";

/** Whoever asks for less motion gets what is there at the end of it. */
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

for (const box of document.querySelectorAll<HTMLElement>("[data-film]")) {
	film(box, still);
}
for (const box of document.querySelectorAll<HTMLElement>("[data-relay]")) {
	relay(box, still);
}
wire(still);
untie(still);

const kuros = [...document.querySelectorAll<SVGSVGElement>("[data-kuro]")].map((svg) => ({ svg, ...kuro(svg, still) }));
// The address of the plugin is taken along: whoever stands beside it is glad.
document.querySelector(".block code")?.addEventListener("click", ({ currentTarget }) => {
	const block = sure((currentTarget as Element).closest(".block"));
	for (const { svg, glad } of kuros) {
		if (block.contains(svg)) {
			glad();
		}
	}
});
cinema();
