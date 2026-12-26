// What the grid's page keeps outside React's tree is in this folder: the camera, where the cards are while they are
// dragged, and what each agent does. A pan writes the world's transform and nothing renders; a drag renders the cards
// that move and the links; a status, its own card and row.

/** Listeners to a value that changes as a whole. */
export abstract class Signal {
	readonly #listeners = new Set<() => void>();
	readonly subscribe = (listener: () => void): (() => void) => {
		this.#listeners.add(listener);
		return () => this.#listeners.delete(listener);
	};
	protected tell(): void {
		for (const listener of [...this.#listeners]) {
			listener();
		}
	}
}

/** Listens to several stores at once. */
export const listenTo =
	(stores: readonly Pick<Signal, "subscribe">[]) =>
	(listener: () => void): (() => void) => {
		const stops = stores.map((store) => store.subscribe(listener));
		return () => {
			for (const stop of stops) {
				stop();
			}
		};
	};
