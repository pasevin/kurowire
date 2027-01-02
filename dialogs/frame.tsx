// What every dialog is made of: its frame, its form with the way out, its calls to the grid, and the switches in it. On a
// phone the frame is a sheet's (`sheets/frame.tsx`), and all that is in it is the same.

import { Button, Modal, SegmentedControl, Switch } from "@earendil-works/elanor-react";
import { ErrorLine } from "@earendil-works/pi-roam/v1/web";
import {
	Children,
	createContext,
	type KeyboardEvent,
	type MouseEvent,
	type ReactNode,
	type RefObject,
	useContext,
	useEffect,
	useId,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import { createPortal } from "react-dom";
import { type Edit, useKurowire } from "../kurowire.ts";
import { usePhone } from "../phone/form.ts";
import { type FrameProps, Sheet, useFoot, useIsPart, Within } from "../sheets/frame.tsx";
import { problemOf, worded } from "../words.ts";
import styles from "./dialogs.module.css";

export type Context = Parameters<Edit["link"]>[1];

/** What a dialog's calls did: whether one is out, and why the last was refused. */
export function useCalls(onDone?: () => void) {
	const { acts } = useKurowire();
	const [pending, setPending] = useState(false);
	const [error, setError] = useState<string>();
	const isThere = useRef(true);
	useEffect(() => {
		isThere.current = true;
		return () => {
			isThere.current = false;
		};
	}, []);
	/**
	 * Does `call`, and closes the dialog unless it is to `stay`: this one, never the next that was opened after somebody left
	 * it while the call went on. Whether it was done.
	 */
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
		} else if (!stay && isThere.current) {
			onDone?.();
		}
		return done;
	};
	return { pending, error, run };
}

/** What is behind a dialog; not the ends of one, by which Tab goes round in it. */
const BEHIND = '[aria-hidden="true"]:not([data-base-ui-focus-guard])';

/** A field one writes in; a switch has a hidden one of its own. */
const FIELD = 'input:not([aria-hidden="true"]), textarea';

/**
 * Keeps the focus in a dialog. What it was opened from, a menu or another dialog, gives the focus back as it closes, a
 * moment after this one is there: to what is behind it by then. One that is behind itself leaves that to the one before it:
 * two would take it from each other for good.
 */
function useFocusIn(): RefObject<HTMLDivElement | null> {
	const popup = useRef<HTMLDivElement>(null);
	useEffect(() => {
		let last: HTMLElement | undefined;
		const comeIn = () => {
			(last ?? popup.current?.querySelector<HTMLElement>(FIELD) ?? popup.current)?.focus();
		};
		const onFocus = ({ target }: FocusEvent) => {
			if (!(target instanceof HTMLElement)) {
				return;
			}
			if (popup.current?.contains(target)) {
				last = target;
			} else if (target.closest(BEHIND) !== null && popup.current?.closest(BEHIND) === null) {
				comeIn();
			}
		};
		document.addEventListener("focusin", onFocus);
		// By the second frame a dialog has the focus where it wants it, unless that was taken before anyone listened here.
		let frame = requestAnimationFrame(() => {
			frame = requestAnimationFrame(() => {
				if (popup.current?.contains(document.activeElement) === false) {
					comeIn();
				}
			});
		});
		return () => {
			cancelAnimationFrame(frame);
			document.removeEventListener("focusin", onFocus);
		};
	}, []);
	return popup;
}

/** How large a window is. A sheet is as wide as the screen. */
interface Sized {
	readonly wide?: boolean;
	/** What makes it another size. */
	readonly className?: string | undefined;
}

export function Frame({ wide, className, ...props }: FrameProps & Sized) {
	const isPhone = usePhone();
	if (useIsPart()) {
		return <Within name={props.name}>{props.children}</Within>;
	}
	return isPhone ? <Sheet {...props} /> : <Window {...props} className={className} wide={wide === true} />;
}

/** Whether the first field of a dialog has the caret as it opens. No sheet brings the keyboard by itself: it would cover half of it. */
export const useCaretFirst = (): boolean => !usePhone();

function Window({ title, wide, className = "", onClose, children, name, back, bare = false }: FrameProps & Sized) {
	const popup = useFocusIn();
	const onOpenChange = (open: boolean, { event, reason }: { readonly event: Event; readonly reason: string }) => {
		// A terminal in it takes Escape for its program.
		const isTaken = reason === "escape-key" && event.defaultPrevented;
		if (!(open || isTaken)) {
			onClose();
		}
	};
	return (
		<Modal.Root onOpenChange={onOpenChange} open={true}>
			<Modal.Portal>
				{/* Over another dialog too: else the two look like one. */}
				<Modal.Backdrop forceRender={true} />
				<Modal.Viewport>
					<Modal.Popup
						className={`${wide ? styles.wide : styles.dialog} ${className}`}
						data-kurowire-dialog={name}
						data-kurowire-look=""
						{...(back === undefined ? {} : { finalFocus: back })}
						ref={popup}
					>
						<Modal.Title>{title}</Modal.Title>
						<Modal.Body className={bare ? undefined : styles.dialogBody}>{children}</Modal.Body>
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
	const id = useId();
	return (
		<FormContext.Provider value={id}>
			<form
				className={styles.form}
				id={id}
				onSubmit={(event) => {
					event.preventDefault();
					if (ready) {
						onSend();
					}
				}}
			>
				{children}
			</form>
		</FormContext.Provider>
	);
}
/** The form its button sends, from wherever that stands. */
const FormContext = createContext<string | undefined>(undefined);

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

/**
 * Keeps the foot of a dialog where it was as it opened: what is read or happens meanwhile makes the dialog grow upwards,
 * and what one is about to press stays under the pointer.
 */
function useHeld(holds: boolean): RefObject<HTMLDivElement | null> {
	const foot = useRef<HTMLDivElement>(null);
	useLayoutEffect(() => {
		const dialog = foot.current?.closest<HTMLElement>("[data-kurowire-dialog]");
		if (holds && dialog) {
			dialog.style.setProperty("--opened", `${dialog.offsetHeight}px`);
			dialog.dataset.kurowireHolds = "";
		}
	}, [holds]);
	return foot;
}

/** The foot of a dialog, in view however far one scrolls: what was refused, the way out, and what it does. */
export function Actions({
	onClose,
	children,
	error,
	holds = false,
	asks = false,
}: {
	readonly onClose: () => void;
	readonly children?: ReactNode;
	readonly error?: string | undefined;
	/** Whether it stays where it is though what stands above it changes by itself. */
	readonly holds?: boolean;
	/** Whether it answers a question: a sheet too has the way out beside it then. */
	readonly asks?: boolean;
}) {
	const isInSheet = useFoot() !== undefined;
	const held = useHeld(holds && !isInSheet);
	const cancel = (
		<Button hierarchy={isInSheet ? "secondary" : "tertiary"} onClick={onClose}>
			Cancel
		</Button>
	);
	if (isInSheet) {
		return (
			<AtFoot error={error}>
				{asks ? cancel : null}
				{children}
			</AtFoot>
		);
	}
	return (
		<div className={styles.foot} ref={held}>
			<Refusal error={error} />
			<Modal.Actions>
				{cancel}
				{children}
			</Modal.Actions>
		</div>
	);
}

/** The buttons of a sheet, side by side at its foot, from wherever in it they are said. Without any there is no foot. */
function AtFoot({ children, error }: { readonly children: ReactNode; readonly error?: string | undefined }) {
	const foot = useFoot();
	const isEmpty = error === undefined && Children.toArray(children).length === 0;
	return foot && !isEmpty
		? createPortal(
				<>
					<Refusal error={error} />
					<div className={styles.ways}>{children}</div>
				</>,
				foot,
			)
		: null;
}

/** The buttons of a dialog that has no way back from what it says. */
export function Ways({ children }: { readonly children: ReactNode }) {
	return useFoot() === undefined ? <Modal.Actions>{children}</Modal.Actions> : <AtFoot>{children}</AtFoot>;
}

/** The button a dialog is there for: it sends its form, or does `onClick`. */
export function Submit({
	children,
	icon,
	onClick,
	...more
}: {
	readonly children: ReactNode;
	readonly icon?: ReactNode;
	readonly disabled?: boolean;
	readonly pending?: boolean;
	readonly semantic?: "negative";
	readonly onClick?: (event: MouseEvent) => void;
}) {
	const form = useContext(FormContext);
	const isInSheet = useFoot() !== undefined;
	return (
		<Button
			data-kurowire-submit=""
			hierarchy="primary"
			// Alone and as wide as the screen, it needs no sign.
			iconStart={isInSheet ? undefined : icon}
			{...more}
			{...(onClick === undefined ? { form, type: "submit" } : { onClick })}
		>
			{children}
		</Button>
	);
}

export function Toggle({
	label,
	hint,
	checked,
	disabled = false,
	onChange,
	name,
}: {
	readonly label: string;
	readonly hint?: string;
	readonly checked: boolean;
	readonly disabled?: boolean;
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
			<Switch.Root checked={checked} disabled={disabled} onCheckedChange={onChange}>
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
			className={styles.choice}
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
