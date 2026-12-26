// What every dialog is made of: its frame, its form with the way out, its calls to the grid, and the switches in it.

import { Button, Modal, SegmentedControl, Switch } from "@earendil-works/elanor-react";
import { ErrorLine } from "@earendil-works/pi-roam/v1/web";
import { type KeyboardEvent, type ReactNode, useState } from "react";
import { type Edit, useKurowire } from "../kurowire.ts";
import { problemOf, worded } from "../words.ts";
import styles from "./dialogs.module.css";

export type Context = Parameters<Edit["link"]>[1];

/** What a dialog's calls did: whether one is out, and why the last was refused. */
export function useCalls(onDone?: () => void) {
	const { acts } = useKurowire();
	const [pending, setPending] = useState(false);
	const [error, setError] = useState<string>();
	/** Does `call`, and closes the dialog unless it is to `stay`. Whether it was done. */
	const run = async (
		call: (edit: Edit, context: Context) => Promise<unknown>,
		{ stay = false, say }: { readonly stay?: boolean; readonly say?: string } = {},
	): Promise<boolean> => {
		if (pending) {
			return false;
		}
		setPending(true);
		setError(undefined);
		let refusal: string | undefined;
		const done = await acts.run(async (edit, context) => {
			try {
				await call(edit, context);
			} catch (error_) {
				refusal = problemOf(error_);
				throw error_;
			}
		}, say);
		setPending(false);
		if (!done) {
			setError(worded(refusal));
		} else if (!stay) {
			onDone?.();
		}
		return done;
	};
	return { pending, error, run };
}

export function Frame({
	title,
	wide = false,
	onClose,
	children,
	name,
}: {
	readonly title: string;
	readonly wide?: boolean;
	readonly onClose: () => void;
	readonly children: ReactNode;
	readonly name: string;
}) {
	const onOpenChange = (open: boolean) => {
		if (!open) {
			onClose();
		}
	};
	return (
		<Modal.Root onOpenChange={onOpenChange} open={true}>
			<Modal.Portal>
				<Modal.Backdrop />
				<Modal.Viewport>
					<Modal.Popup
						className={wide ? styles.wide : styles.dialog}
						data-kurowire-dialog={name}
						data-kurowire-look=""
					>
						<Modal.Title>{title}</Modal.Title>
						<Modal.Body className={styles.dialogBody}>{children}</Modal.Body>
					</Modal.Popup>
				</Modal.Viewport>
			</Modal.Portal>
		</Modal.Root>
	);
}

/** What a dialog asks for, sent once it is `ready`, by its button or by Enter. */
export function Form({
	ready,
	onSend,
	children,
}: {
	readonly ready: boolean;
	readonly onSend: () => void;
	readonly children: ReactNode;
}) {
	return (
		<form
			className={styles.form}
			onSubmit={(event) => {
				event.preventDefault();
				if (ready) {
					onSend();
				}
			}}
		>
			{children}
		</form>
	);
}

/** Sends the form a field is in, where Enter alone begins a new line. */
export function sendOnEnter(event: KeyboardEvent<HTMLTextAreaElement>): void {
	if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
		event.currentTarget.form?.requestSubmit();
	}
}

/** Why the last call was refused. */
export const Refusal = ({ error }: { readonly error: string | undefined }) => (
	<ErrorLine {...(error === undefined ? {} : { text: error })} />
);

/** The foot of a dialog: what was refused, the way out, and what it does. */
export function Actions({
	onClose,
	children,
	error,
}: {
	readonly onClose: () => void;
	readonly children?: ReactNode;
	readonly error?: string | undefined;
}) {
	return (
		<>
			<Refusal error={error} />
			<Modal.Actions>
				<Button hierarchy="tertiary" onClick={onClose}>
					Cancel
				</Button>
				{children}
			</Modal.Actions>
		</>
	);
}

/** The button a dialog is there for: it sends its form, or does `onClick`. */
export function Submit({
	children,
	onClick,
	...more
}: {
	readonly children: ReactNode;
	readonly disabled?: boolean;
	readonly pending?: boolean;
	readonly semantic?: "negative";
	readonly onClick?: () => void;
}) {
	return (
		<Button
			data-kurowire-submit=""
			hierarchy="primary"
			{...more}
			{...(onClick === undefined ? { type: "submit" } : { onClick })}
		>
			{children}
		</Button>
	);
}

export function Toggle({
	label,
	hint,
	checked,
	onChange,
	name,
}: {
	readonly label: string;
	readonly hint?: string;
	readonly checked: boolean;
	readonly onChange: (checked: boolean) => void;
	readonly name?: string;
}) {
	return (
		// biome-ignore lint/a11y/noLabelWithoutControl: the switch inside is the control.
		<label className={styles.toggle} data-kurowire-toggle={name}>
			<span>
				{label}
				{hint === undefined ? null : <small>{hint}</small>}
			</span>
			<Switch.Root checked={checked} onCheckedChange={onChange}>
				<Switch.Thumb />
			</Switch.Root>
		</label>
	);
}

/** One of a few, side by side. `handle`: what finds them, as `data-kurowire-…`. */
export function Choice<T extends string>({
	label,
	of,
	value,
	onPick,
	handle = "choice",
}: {
	readonly label: string;
	readonly of: readonly (readonly [value: T, words: string])[];
	readonly value: T;
	readonly onPick: (value: T) => void;
	readonly handle?: string;
}) {
	return (
		<SegmentedControl.Root
			aria-label={label}
			onValueChange={([next]) => {
				const picked = of.find(([each]) => each === next);
				if (picked !== undefined) {
					onPick(picked[0]);
				}
			}}
			value={[value]}
		>
			{of.map(([each, words]) => (
				<SegmentedControl.Item key={each} value={each} {...{ [`data-kurowire-${handle}`]: each }}>
					{words}
				</SegmentedControl.Item>
			))}
		</SegmentedControl.Root>
	);
}
