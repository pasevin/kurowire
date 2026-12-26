// What can be taken back.

export interface Step {
	readonly label: string;
	readonly undo: () => Promise<unknown>;
	readonly redo: () => Promise<unknown>;
}

/** How many steps back one can go. */
const STEPS = 100;

/** What the person did last on the grid, to take back and do again. */
export class UndoStack {
	#done: (Step & { readonly doing: Promise<boolean> })[] = [];
	#undone: (Step & { readonly undoing: Promise<unknown> })[] = [];

	/**
	 * Does `step`, there to take back at once: an undo pressed before the grid has it waits for it. One that is refused
	 * is no step.
	 */
	async do(step: Step, run: () => Promise<boolean> = async () => Boolean(await step.redo())): Promise<boolean> {
		const doing = run();
		const kept = { ...step, doing };
		this.#done = [...this.#done.slice(1 - STEPS), kept];
		this.#undone = [];
		const done = await doing;
		if (!done) {
			this.#done = this.#done.filter((each) => each !== kept);
		}
		return done;
	}

	async undo(): Promise<string | undefined> {
		const step = this.#done.pop();
		if (step === undefined) {
			return undefined;
		}
		if (!(await step.doing)) {
			return this.undo();
		}
		// There to do again at once, too.
		const undoing = Promise.resolve(step.undo());
		this.#undone.push({ ...step, undoing });
		await undoing;
		return step.label;
	}

	async redo(): Promise<string | undefined> {
		const step = this.#undone.pop();
		if (step === undefined) {
			return undefined;
		}
		await step.undoing;
		const doing = Promise.resolve(step.redo()).then(() => true);
		this.#done.push({ ...step, doing });
		await doing;
		return step.label;
	}
}
