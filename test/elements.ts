// How a test says what is on the grid's page.

/** An element: a selector, or an expression that answers it when it starts with "js:". */
export type What = string;

/** The expression that finds `what` on the page. */
export const found = (what: What) =>
	what.startsWith("js:") ? what.slice(3) : `document.querySelector(${JSON.stringify(what)})`;

/** The expression that counts what `selector` matches. */
export const countOf = (selector: string) => `document.querySelectorAll(${JSON.stringify(selector)}).length`;

/** The last element shown of those `selector` matches whose text starts with `words`. */
export const text = (selector: string, words: string): What =>
	`js:[...document.querySelectorAll(${JSON.stringify(selector)})].findLast((each) => each.checkVisibility() && each.textContent.trim().startsWith(${JSON.stringify(words)}))`;

export const STAGE = "[data-kurowire-stage]";
/** A card of any kind: an agent's, a note's. */
export const CARD = "[data-kurowire-card]";
export const SELECTED = `${CARD}[data-selected]`;
export const card = (name: string) => `[data-kurowire-name="${name}"]`;
/** A card while it is collapsed. */
export const collapsed = (name: string) => `${card(name)}[data-collapsed]`;
/** The name on a card: what one takes it by. */
export const head = (name: string) => `${card(name)} header strong`;
/** The field on a card in which one writes to its agent. */
export const composer = (name: string) => `${card(name)} [data-composer-field] [contenteditable]`;
/** What an agent or a note is shown in when it is opened large. */
export const LARGE = "[data-kurowire-large]";
/** A card that is a note or another thing of the project. */
export const NOTE = `${CARD}[data-kind="pin"]`;
/** Where one writes in it. Pi's editor is in a tree of its own: seen from outside it is one element. */
export const EDITOR: What = `js:[...document.querySelectorAll('${NOTE} *')].find((each) => each.shadowRoot !== null)?.shadowRoot`;

export const CELL = "[data-kurowire-cell]";
/** An agent's row in its cell. */
export const member = (name: string) => `[data-kurowire-member="${name}"]`;
/** What one agent of a cell is read in, beside the rows. */
export const READER = "[data-kurowire-reader]";
/** A sector's row in the list of them. */
export const sectorRow = (name: string) => `[data-kurowire-show-sector="${name}"]`;

export const item = (words: string) => text('[role="menuitem"]', words);
export const dialog = (name: string) => `[data-kurowire-dialog="${name}"]`;
export const field = (name: string) => `[data-kurowire-field="${name}"]`;
/** The button that does what a dialog is for. */
export const submit = (name: string) => `${dialog(name)} [data-kurowire-submit]`;
