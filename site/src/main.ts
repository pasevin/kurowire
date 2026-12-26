// The page's few moving parts: the wire, the chat that comes apart, films that play while they are seen or take turns, the
// promo, Kuro, and the addresses to copy. And what is counted of it.
import { sure } from "../../sure.ts";
import { cinema, film } from "./films.ts";
import { insights } from "./insights.ts";
import { install } from "./install.ts";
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
const count = insights();
install((which, address) => {
	count(`install-${which}`);
	const block = sure(address.closest(".block"));
	for (const { svg, glad } of kuros) {
		if (block.contains(svg)) {
			glad();
		}
	}
});
cinema();
