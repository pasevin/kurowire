// What a window of the grid's is on a phone: a sheet that comes up from below, as wide as the screen. All of them have this
// one frame. What it is called stands at the top and what it is there for at the foot, in reach of the thumb and over the
// keyboard; what is between them scrolls. It is Elanor's drawer, as Pi's own sheets are.

import { Button, Drawer } from "@earendil-works/elanor-react";
import { ArrowBackIcon } from "@earendil-works/pi-roam/v1/web";
import {
	createContext,
	type ReactNode,
	useContext,
	useInsertionEffect,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import dialogs from "../dialogs/dialogs.module.css";
import { flag } from "../parts/flag.ts";
import { useKeyboardUp } from "../phone/keyboard.ts";
import { sure } from "../sure.ts";
import { keepsCalm } from "./calm.ts";
import { keepsInSight } from "./in-sight.ts";
import { useLeaves } from "./leaves.ts";
import styles from "./sheets.module.css";
import { keepsClear } from "./untold.ts";
import { useWayBack } from "./way-back.ts";

export interface FrameProps {
	readonly title: string;
	/** What finds it, as `data-kurowire-dialog`. */
	readonly name: string;
	/** Closes it. `false`: it asks something first, and stays meanwhile. */
	readonly onClose: () => unknown;
	readonly children: ReactNode;
	/** What has the focus again once it is closed. */
	readonly back?: (() => HTMLElement | undefined) | undefined;
	/** Whether what is in it is Pi's, and looks as it does there. */
	readonly bare?: boolean;
	/** As a sheet: only as high as what is in it, with a handle and no Close; else it is over the whole screen. */
	readonly low?: boolean;
	/** As a sheet: what stands in the title's place, which is still read out. */
	readonly head?: ReactNode;
	/** As a sheet: what stands below the title and stays there. */
	readonly parts?: ReactNode;
}

const CloseContext = createContext<(() => unknown) | undefined>(undefined);
/** Closes the sheet one is in. */
export const useCloseSheet = (): (() => unknown) => sure(useContext(CloseContext));

/** Something that is open within a sheet: its name stands in the place of the title, with the way back to what led to it. The phone's own way back goes there too. */
interface Step {
	readonly title: string;
	readonly onBack: () => void;
}
const StepsContext = createContext<((step: Step) => () => void) | undefined>(undefined);
/** Says so for as long as it is there. Nothing in a window, which has room for both side by side. */
export function SheetStep({ title, onBack }: Step): null {
	const enter = useContext(StepsContext);
	const back = useRef(onBack);
	useInsertionEffect(() => {
		back.current = onBack;
	});
	useLayoutEffect(() => enter?.({ title, onBack: () => back.current() }), [enter, title]);
	return null;
}
/** The steps one took in a sheet, the last one at the end. */
function useSteps() {
	const [steps, setSteps] = useState<readonly Step[]>([]);
	const [enter] = useState(() => (step: Step) => {
		setSteps((all) => [...all, step]);
		return () => setSteps((all) => all.filter((each) => each !== step));
	});
	return { step: steps.at(-1), enter };
}

/** What goes on with a sheet from the moment it is on the page. */
function hasView(view: HTMLElement | null): () => void {
	const ends = [keepsCalm(view), keepsClear(view)];
	return () => {
		for (const end of ends) {
			end?.();
		}
	};
}

/** Where a sheet has its buttons; `undefined`: there is no sheet around. `null`: not for now. */
const FootContext = createContext<HTMLElement | null | undefined>(undefined);
export const useFoot = (): HTMLElement | null | undefined => useContext(FootContext);

export function Sheet({ title, name, onClose, children, back, bare = false, low = false, head, parts }: FrameProps) {
	const { step, enter } = useSteps();
	const popup = useRef<HTMLDivElement>(null);
	const [foot, setFoot] = useState<HTMLElement | null>(null);
	const isOpen = useLeaves(popup);
	useWayBack(popup, () => {
		if (step === undefined) {
			return onClose();
		}
		step.onBack();
		return false;
	});
	const onOpenChange = (opens: boolean, { event, reason }: { readonly event: Event; readonly reason: string }) => {
		// A terminal in it takes Escape for its program.
		const isTaken = reason === "escape-key" && event.defaultPrevented;
		if (!(opens || isTaken)) {
			onClose();
		}
	};
	return (
		<Drawer.Root onOpenChange={onOpenChange} open={isOpen}>
			<Drawer.VirtualKeyboardProvider>
				<Drawer.Portal>
					<Drawer.Backdrop forceRender={true} />
					<Drawer.Viewport className={styles.view} data-low={flag(low)} ref={hasView}>
						<Drawer.Popup
							className={`${dialogs.sheet} ${styles.sheet}`}
							data-kurowire-dialog={name}
							data-kurowire-look=""
							data-kurowire-sheet=""
							data-low={flag(low)}
							{...(back === undefined ? {} : { finalFocus: back })}
							ref={popup}
						>
							{low ? <span aria-hidden="true" className={styles.handle} /> : null}
							<Head low={low} onBack={step?.onBack} title={step?.title ?? title}>
								{head}
							</Head>
							{parts === undefined ? null : <div className={styles.parts}>{parts}</div>}
							<div
								className={`${styles.body} ${bare ? "" : dialogs.dialogBody}`}
								data-bare={flag(bare)}
								ref={keepsInSight}
							>
								<StepsContext.Provider value={enter}>
									<CloseContext.Provider value={onClose}>
										<FootContext.Provider value={foot}>{children}</FootContext.Provider>
									</CloseContext.Provider>
								</StepsContext.Provider>
							</div>
							<Foot onFoot={setFoot} />
							{low ? <Drawer.Close className={styles.unseen}>Close</Drawer.Close> : null}
						</Drawer.Popup>
					</Drawer.Viewport>
				</Drawer.Portal>
			</Drawer.VirtualKeyboardProvider>
		</Drawer.Root>
	);
}

/** What it is called, or what stands there instead; the way back in it, and the way out of it. */
function Head({
	title,
	low,
	onBack,
	children,
}: {
	readonly title: string;
	readonly low: boolean;
	readonly onBack: (() => void) | undefined;
	readonly children: ReactNode;
}) {
	const isPlain = children === undefined && onBack === undefined;
	return (
		<header className={styles.head}>
			<Drawer.Title className={isPlain ? styles.title : styles.unseen}>{title}</Drawer.Title>
			{onBack === undefined ? (
				children
			) : (
				<button aria-label={`Back from ${title}`} className={styles.back} onClick={onBack} type="button">
					<ArrowBackIcon />
					{title}
				</button>
			)}
			{low ? null : (
				<Drawer.Close render={<Button data-kurowire-close="" hierarchy="tertiary" />}>Close</Drawer.Close>
			)}
		</header>
	);
}

/** What it is there for: its buttons come here from wherever they are said (`Actions`). It isn't seen while there is none. */
function Foot({ onFoot }: { readonly onFoot: (foot: HTMLElement | null) => void }) {
	const isWriting = useKeyboardUp();
	return <footer className={styles.foot} data-kurowire-foot="" data-writing={flag(isWriting)} ref={onFoot} />;
}

const PartContext = createContext(false);
/** Whether what one draws is a part of a sheet that is open: then it has no frame of its own. */
export const useIsPart = (): boolean => useContext(PartContext);

/** One of several things a sheet has side by side. Out of sight it keeps what was written in it, and has no buttons. */
export function SheetPart({ isShown, children }: { readonly isShown: boolean; readonly children: ReactNode }) {
	const foot = useFoot();
	return (
		<PartContext.Provider value={true}>
			<FootContext.Provider value={isShown ? foot : null}>
				<div hidden={!isShown}>{children}</div>
			</FootContext.Provider>
		</PartContext.Provider>
	);
}

/** What stands in the place of a frame there. A window opened from it has one again. */
export const Within = ({ name, children }: Pick<FrameProps, "name" | "children">) => (
	<PartContext.Provider value={false}>
		<div data-kurowire-dialog={name}>{children}</div>
	</PartContext.Provider>
);
