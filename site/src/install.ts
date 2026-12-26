// The plugin's addresses: a button beside each copies it, and a press on the address itself still selects it.
import { sure } from "../../sure.ts";

const SAYS_SO = 1800;

/** `taken` hears which address somebody takes along, and where it stands. */
export function install(taken: (which: string, address: Element) => void): void {
	for (const button of document.querySelectorAll<HTMLButtonElement>("[data-copy]")) {
		const address = sure(button.previousElementSibling);
		const take = () => taken(sure(button.dataset.copy), address);
		address.addEventListener("click", take);
		address.addEventListener("copy", take);

		let timer: ReturnType<typeof setTimeout> | undefined;
		const copied = () => {
			button.textContent = "Copied";
			clearTimeout(timer);
			timer = setTimeout(() => {
				button.textContent = "Copy";
			}, SAYS_SO);
			take();
		};
		// A browser may refuse. Then the address is selected, for the keys to copy.
		const refused = () => getSelection()?.selectAllChildren(address);
		button.addEventListener("click", () => {
			navigator.clipboard.writeText(address.textContent).then(copied, refused);
		});
		// Without this script it would do nothing, so the page has it hidden.
		button.hidden = false;
	}
}
