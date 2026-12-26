// What the grid says for a moment, with a button to take it back or to go there.

import { useCallback, useState } from "react";
import styles from "./grid.module.css";

interface Toast {
	readonly id: number;
	readonly text: string;
	/** What its button does. */
	readonly undo?: (() => void) | undefined;
	/** What its button says; "Undo" when left out. */
	readonly act?: string | undefined;
	/** Whether it says that something went wrong. */
	readonly bad?: boolean;
}
export type Say = (text: string, more?: Omit<Toast, "id" | "text">) => void;

/** The most there are at once. */
const MOST = 3;
/** How long one stays: longer where there is something to press, or to understand. */
const STAYS = { short: 3200, long: 8000 };

export function useToasts() {
	const [toasts, setToasts] = useState<readonly Toast[]>([]);
	const close = useCallback((id: number) => setToasts((all) => all.filter((toast) => toast.id !== id)), []);
	const say: Say = useCallback(
		(text, more = {}) => {
			const id = Date.now() + Math.random();
			setToasts((all) => [...all.slice(1 - MOST), { id, text, ...more }]);
			setTimeout(() => close(id), more.undo === undefined && more.bad !== true ? STAYS.short : STAYS.long);
		},
		[close],
	);
	return { toasts, say, close };
}

export function Toasts({
	toasts,
	onClose,
}: {
	readonly toasts: readonly Toast[];
	readonly onClose: (id: number) => void;
}) {
	return (
		<div aria-live="polite" className={styles.toasts}>
			{toasts.map(({ id, text, undo, act = "Undo", bad = false }) => (
				<div className={styles.toast} data-bad={bad ? "" : undefined} data-kurowire-toast="" key={id}>
					<span>{text}</span>
					{undo === undefined ? null : (
						<button
							onClick={() => {
								onClose(id);
								undo();
							}}
							type="button"
						>
							{act}
						</button>
					)}
					<button aria-label="Dismiss" onClick={() => onClose(id)} type="button">
						×
					</button>
				</div>
			))}
		</div>
	);
}
