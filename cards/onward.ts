// A press in the end of a conversation on what only Pi's own can do: open a file, show the steps. The agent's own
// conversation comes, and the press goes on to the same thing in it.

/** What is pressed, by what it is: in the still text it says so, and where it is in Pi's. */
const PIS = {
	file: "[data-file-chip='name']",
	steps: "[data-row-key^='act:'] button",
	made: ":is([data-transcript-call], [data-transcript-shown]) button",
	context: "[data-figure='context']",
	cost: "[data-figure='cost']",
	/** What another agent said, longer than what is kept of it. */
	said: "[data-kurowire-line]",
} as const;
export type Onward = keyof typeof PIS;

const ONWARD = "[data-kurowire-onward]";
/** How long what was pressed is waited for in the conversation once that is there. */
const PATIENCE = 5000;
/**
 * So many pictures after it is there it is pressed. Pi gives a row it has just drawn the height it had at first once more for
 * one of them: what opened in it by then would be gone for that long, and its list at the end, where it stays.
 */
const STANDS = 5;

/** Whether all that is pressed in `still`, the end of a conversation, is in `there` by now: Pi has a file's name as plain words first. */
export const hasAll = (still: Element, there: Element): boolean =>
	(Object.entries(PIS) as [Onward, string][]).every(
		([kind, pis]) =>
			there.querySelectorAll(pis).length >= still.querySelectorAll(`[data-kurowire-onward="${kind}"]`).length,
	);

/** The line in `there` that is `line` in the other one of a card's two conversations; counted from the end, as above. */
export function twinOf(line: Element | null, here: Element | null, there: Element | null): HTMLElement | undefined {
	const alike = (within: Element | null) =>
		[...(within?.querySelectorAll<HTMLElement>(PIS.said) ?? [])]
			.filter((one) => one.textContent === line?.textContent)
			.toReversed();
	return line?.matches(PIS.said) === true ? alike(there)[alike(here).indexOf(line as HTMLElement)] : undefined;
}

/**
 * Presses in a conversation what was pressed at `target` in `still`, its end, which looks pressed until then; without that
 * conversation it only stops to. `undefined`: that is nothing of the kind.
 */
export function onwardFrom(still: Element, target: Element): ((there: Element | undefined) => void) | undefined {
	const pressed = target.closest<HTMLElement>(ONWARD);
	if (pressed === null) {
		return undefined;
	}
	const kind = pressed.dataset.kurowireOnward as Onward;
	const says = pressed.textContent;
	const isAlike = (one: Element) => !(kind === "file" || kind === "said") || one.textContent === says;
	// Counted from the end: a conversation has more before what is kept of it.
	const after = [...still.querySelectorAll<HTMLElement>(ONWARD)]
		.filter((one) => one.dataset.kurowireOnward === kind && isAlike(one))
		.toReversed()
		.indexOf(pressed);
	pressed.ariaBusy = "true";
	return (there) => {
		pressed.ariaBusy = null;
		const until = performance.now() + PATIENCE;
		let pictures = 0;
		const press = () => {
			const found = [...(there?.querySelectorAll(PIS[kind]) ?? [])].filter(isAlike).at(-1 - after);
			pictures += found === undefined ? 0 : 1;
			if (found !== undefined && pictures > STANDS) {
				found.closest<HTMLElement>("button, a")?.click();
			} else if (there?.isConnected === true && performance.now() < until) {
				// Where the page is busy it isn't there yet: a file's name is plain words at first.
				requestAnimationFrame(press);
			}
		};
		press();
	};
}
