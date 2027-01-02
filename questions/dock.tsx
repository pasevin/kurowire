// Where one answers: at the end of the conversation with the agent, as its last message, wherever that is shown: on a card,
// in a cell, opened large, in its session, on a phone. And in the person's Inbox in Pi.

import { IconButton } from "@earendil-works/elanor-react";
import { type SessionId, type Static, sessionOf } from "@earendil-works/pi-roam/v1";
import {
	ArrowDownwardIcon,
	ExpandLessIcon,
	ExpandMoreIcon,
	type RequestFormProps,
	useRequest,
} from "@earendil-works/pi-roam/v1/web";
import { TimeAgo, useMainConversation } from "@earendil-works/pi-roam/v1/web/sessions";
import { type ComposerButtonProps, TranscriptColumn } from "@earendil-works/pi-roam/v1/web/transcript";
import { createContext, type SyntheticEvent, useContext, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { QuestionIcon } from "../icons.tsx";
import { useStill } from "../kurowire.ts";
import { usePhone } from "../phone/form.ts";
import { calmsDown } from "../sheets/calm.ts";
import { useCamera } from "../stores/camera.ts";
import { useNow } from "../stores/now.ts";
import { counted, plainLines, plainWords } from "../words.ts";
import { MatterForm } from "./form.tsx";
import { useAsked, useBegun, useSeen } from "./held.ts";
import { type Asked, draftText, type Matter, type QuestionsRequest, type Reply } from "./kept.ts";
import { BY_HAND, type End, followEnd, isAtBottom, STANDS, showForm, stickFoot, useEnd, wasAtEnd } from "./place.ts";
import styles from "./questions.module.css";

const NOBODY: readonly string[] = [];

/** Whether a conversation has its questions put at its end by whoever shows it: its composer leaves it then (`AtEnd`). */
export const DockedContext = createContext(false);

/** The place a page gives a question's buttons, in that of the box one writes in. */
export interface FootPlace {
	readonly element: HTMLElement | null;
	/**
	 * Told as the question comes into sight; what it answers is called as that goes: the box stands there while it is away.
	 * Two may say so at once, as one way to show the conversation takes the place of the other.
	 */
	readonly onSeen: () => () => void;
}
/** Without one its buttons stand below it. */
export const AnswerFoot = createContext<FootPlace | undefined>(undefined);

/** What agent `id` asks, at the end of its conversation on a card; read only once it asks something. */
export function QuestionDock({ id }: { readonly id: SessionId }) {
	const { now, camera } = useStill();
	const zoom = useCamera(camera, ({ value }) => value.zoom);
	// Inside a card on a phone nothing is drawn smaller, however far out the map is.
	const isInside = useContext(AnswerFoot) !== undefined;
	const asks = useNow(now, ({ data }) => data.questions.some(({ session }) => session === id));
	/** Who waits for a task of its, by name. */
	const waiting = useNow(now, ({ data }) =>
		data.tasks
			.filter(({ to, state }) => to === id && state === "open")
			.map(({ from }) => data.agents.find((agent) => agent.id === from)?.name ?? "An agent")
			.join("\n"),
	);
	const others = useMemo(() => [...new Set(waiting.split("\n").filter((name) => name !== ""))], [waiting]);
	return asks ? <Asks id={id} others={others} zoom={isInside ? 1 : zoom} /> : null;
}

/** The same wherever else a conversation is shown: a part of its composer, which it stands with. */
export function AtEnd({ where: { session, conversation } }: ComposerButtonProps) {
	const docked = useContext(DockedContext);
	return docked || session === undefined ? null : <OfMain conversation={conversation} session={session} />;
}

/** Only an agent itself asks, none of its subagents. */
function OfMain({ session, conversation }: { readonly session: SessionId; readonly conversation: string | undefined }) {
	const main = useMainConversation(session);
	return main.kind === "ready" && main.main === conversation ? <Asks id={session} others={NOBODY} zoom={1} /> : null;
}

/** What is pressed or typed there isn't the composer's, though React takes it for a part of that. */
const keep = (event: SyntheticEvent) => event.stopPropagation();

function Asks({
	id,
	others,
	zoom,
}: {
	readonly id: SessionId;
	readonly others: readonly string[];
	/** How large the card it is on is shown. */
	readonly zoom: number;
}) {
	const by = useRef<HTMLElement>(null);
	const asked = useAsked(id);
	const { open } = asked;
	const ended = endedOf(asked);
	const isThere = open.length > 0 || ended.length > 0;
	const end = useEnd(by, isThere);
	// Inside a card on a phone one has come to it, and is at its end; on a desk one may read further up.
	const isAway = useAway(end, useContext(AnswerFoot) === undefined ? SETTLES_MS : LOADS_MS);
	useEffect(() => (end === undefined ? undefined : stickFoot(end, zoom)), [end, zoom]);
	const left = open.reduce((all, one) => all + one.left.length, 0);
	const count = counted(left, "question");
	const isPhone = usePhone();
	const { element: place } = useContext(AnswerFoot) ?? {};
	const foot = useFootPlace(end !== undefined && !isAway && left > 0);
	/** What scrolls the form that was just sent, until that is gone; and how many are left now. */
	const sent = useRef<HTMLElement>(undefined);
	const leftNow = useRef(left);
	/** Once what was sent is gone from the form, and the page is as long as it is then. */
	const follow = (scroller: HTMLElement | undefined) => {
		if (scroller !== undefined) {
			setTimeout(() => followEnd(scroller), GONE_MS);
		}
	};
	useEffect(() => {
		if (leftNow.current !== left) {
			leftNow.current = left;
			follow(sent.current);
			sent.current = undefined;
		}
	});
	const form = (
		<TranscriptColumn>
			{/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: it only keeps from the composer what isn't its own. */}
			<section
				aria-label="Questions for you"
				className={styles.dock}
				data-kurowire-dock=""
				data-kurowire-solid=""
				data-phone={isPhone ? "" : undefined}
				onChange={keep}
				onClick={keep}
				onKeyDown={keep}
				onMouseDown={keep}
				onPaste={keep}
				onPointerDown={keep}
				onSubmit={keep}
			>
				<Matters
					asked={asked}
					foot={foot}
					onSent={() => {
						// That it was sent is often heard only after it is gone.
						if (leftNow.current === left) {
							sent.current = end?.scroller;
						} else {
							follow(end?.scroller);
						}
						// The box comes where Send was: a second tap would send what one had begun to write in it.
						if (place?.parentElement) {
							calmsDown(place.parentElement);
						}
					}}
					others={others}
					session={id}
				/>
			</section>
		</TranscriptColumn>
	);
	return (
		<>
			<i data-kurowire-by="" hidden={true} ref={by} />
			{end === undefined || !isThere ? null : (
				<>
					{createPortal(form, end.last)}
					{createPortal(
						isAway && left > 0 ? (
							<button
								className={styles.pill}
								data-kurowire-to-question=""
								onClick={() => showForm(end, true)}
								onMouseDown={(event) => event.preventDefault()}
								type="button"
							>
								{count} <ArrowDownwardIcon />
							</button>
						) : null,
						end.edge,
					)}
				</>
			)}
		</>
	);
}

/** Where the buttons stand while the question `isSeen`; `undefined`: below it, `null`: nowhere now. */
function useFootPlace(isSeen: boolean): HTMLElement | null | undefined {
	const { element, onSeen } = useContext(AnswerFoot) ?? {};
	useEffect(() => (isSeen ? onSeen?.() : undefined), [onSeen, isSeen]);
	return isSeen || element === undefined ? element : null;
}

/** Those that were closed, and nobody saw that yet. */
const endedOf = ({ closed }: ReturnType<typeof useAsked>) => closed.filter((one) => one.closed?.seen === false);

/** All an agent asks, and what it asked and is over. `takesKeys`: the first question has the keys as it comes. */
export function Matters({
	asked: held,
	session,
	others,
	foot,
	onSent,
	takesKeys = false,
}: {
	readonly asked: ReturnType<typeof useAsked>;
	readonly session: SessionId;
	readonly others: readonly string[];
	/** Where the buttons of the first that is open stand, if not below it. */
	readonly foot?: HTMLElement | null | undefined;
	readonly onSent?: () => void;
	readonly takesKeys?: boolean;
}) {
	const begun = useBegun(session);
	const [turned, setTurned] = useState<ReadonlySet<string>>(new Set());
	const turn = (which: string) =>
		setTurned((was) =>
			was.has(which) ? new Set([...was].filter((one) => one !== which)) : new Set([...was, which]),
		);
	if (begun === undefined) {
		return null;
	}
	const { drafts, may } = begun;
	const keptOf = ({ id }: Asked) => drafts.find((draft) => draft.id === id)?.reply;
	// One it can go on without stands there in a line, until it is opened.
	const isUnfolded = (asked: Asked) => (asked.waits || takesKeys) !== turned.has(asked.id);
	const first = held.open.find(isUnfolded);
	return (
		<>
			{endedOf(held).map((asked) => (
				<Ended asked={asked} key={asked.id} kept={keptOf(asked)} may={may} />
			))}
			{held.open.map((asked, n) => {
				const isOpen = isUnfolded(asked);
				return (
					<article className={styles.asked} data-open={isOpen ? "" : undefined} key={asked.id}>
						<Head asked={asked} isOpen={isOpen} onTurn={() => turn(asked.id)} />
						{isOpen ? (
							<FromPi
								asked={asked}
								foot={asked === first ? foot : undefined}
								kept={keptOf(asked)}
								may={may}
								onSent={onSent}
								others={asked.waits ? others : NOBODY}
								takesKeys={takesKeys && n === 0}
							/>
						) : null}
					</article>
				);
			})}
		</>
	);
}

/** One that ended without an answer: why, and what one had begun to say. */
function Ended({
	asked: { id, session, about, closed },
	kept,
	may,
}: {
	readonly asked: Asked;
	readonly kept: Reply | undefined;
	readonly may: boolean;
}) {
	const see = useSeen(session);
	const begun = kept === undefined ? "" : draftText(kept);
	if (closed === null) {
		return null;
	}
	return (
		<article className={styles.ended} data-kurowire-ended={about}>
			<header className={styles.head}>
				<QuestionIcon />
				<strong>{plainWords(about)}</strong>
				<span>{closed.run === null ? "closed" : "taken back"}</span>
				<TimeAgo at={closed.at} />
			</header>
			<p>{plainLines(closed.because)}</p>
			{begun === "" ? null : <p className={styles.because}>You had begun: {begun}</p>}
			{may ? (
				<button data-kurowire-seen="" onClick={() => see(id)} type="button">
					OK
				</button>
			) : null}
		</article>
	);
}

/** How long after an answer was sent the page is without its question. */
const GONE_MS = 60;

/** How long after the form came its place is seen to: the page may still be laying out what stands before it. */
const SETTLES_MS = 900;
/** How long it is waited for on a phone: on a slow way its head comes first, and what it asks a good while later. */
const LOADS_MS = 8000;
/** A person moved it, or it is where another one was that they read. */
const MOVES = [...BY_HAND, STANDS] as const;

/**
 * Whether the form is out of sight, one having scrolled away. As it comes, one who is at the end sees it from its beginning;
 * from the first move of theirs on, nothing moves them. `waits`: how long it may take to come.
 */
function useAway(end: End | undefined, waits: number): boolean {
	const [isAway, setIsAway] = useState(false);
	useEffect(() => {
		if (end === undefined) {
			return;
		}
		const { scroller, last } = end;
		let settles = performance.now() + waits;
		let isThere = false;
		const stay = () => {
			settles = 0;
		};
		for (const move of MOVES) {
			scroller.addEventListener(move, stay, { passive: true });
		}
		let isFirst = true;
		const grown = new ResizeObserver(() => {
			if (!isThere && last.querySelector("form") !== null) {
				isThere = true;
				settles = Math.min(settles, performance.now() + SETTLES_MS);
			}
			if (performance.now() < settles && (!isFirst || wasAtEnd(end) || isAtBottom(scroller))) {
				isFirst = false;
				showForm(end);
			}
		});
		grown.observe(last);
		if (scroller.firstElementChild !== null) {
			grown.observe(scroller.firstElementChild);
		}
		const seen = new IntersectionObserver((all) => setIsAway(all.at(-1)?.isIntersecting === false), {
			root: scroller,
		});
		seen.observe(last);
		return () => {
			for (const move of MOVES) {
				scroller.removeEventListener(move, stay);
			}
			grown.disconnect();
			seen.disconnect();
			setIsAway(false);
		};
	}, [end, waits]);
	return isAway;
}

/** The form over the questions as Pi has them. Pi tells them to those it asks: to who may answer. */
function FromPi({
	asked,
	may,
	...more
}: {
	readonly asked: Asked;
	readonly kept: Reply | undefined;
	readonly may: boolean;
	readonly others: readonly string[];
	readonly foot: HTMLElement | null | undefined;
	readonly onSent: (() => void) | undefined;
	readonly takesKeys: boolean;
}) {
	const { shown, unavailable } = useRequest(may ? asked.id : undefined);
	if (shown?.available === true) {
		return <MatterForm asked={asked} matter={shown.input as Matter} may={may} {...more} />;
	}
	return may && !unavailable ? null : <p className={styles.note}>Whoever may write to this agent can answer it.</p>;
}

function Head({
	asked: { at, left, about, all },
	isOpen,
	onTurn,
}: {
	readonly asked: Asked;
	readonly isOpen: boolean;
	readonly onTurn: () => void;
}) {
	const count = left.length < all ? `${left.length} left of ${all}` : counted(all, "question");
	const isPhone = usePhone();
	return (
		<header className={styles.head}>
			<QuestionIcon />
			<strong>{plainWords(about)}</strong>
			<span>{count}</span>
			<TimeAgo at={at} />
			{/* On a phone one scrolls away from it. */}
			{isPhone && isOpen ? null : (
				<IconButton
					aria-expanded={isOpen}
					aria-label={isOpen ? `Fold ${plainWords(about)}` : `Open ${plainWords(about)}`}
					onClick={onTurn}
				>
					{isOpen ? <ExpandMoreIcon /> : <ExpandLessIcon />}
				</IconButton>
			)}
		</header>
	);
}

/** The same in Pi's Inbox. Its question stands over it there where it is one alone. */
export function RequestForm({
	request,
	workspace,
	input,
	status,
	compact,
}: RequestFormProps<Matter, Static<typeof QuestionsRequest.answer>>) {
	if (compact) {
		// In a conversation it stands at the end, not where it was asked: its card isn't shown there.
		return <i data-kurowire-docked="" hidden={true} />;
	}
	return status === "resolved" || status === "declined" ? null : (
		<OneForm id={request} matter={input} session={sessionOf(workspace)} />
	);
}

function OneForm({
	id,
	matter,
	session,
}: {
	readonly id: string;
	readonly matter: Matter;
	readonly session: SessionId;
}) {
	const { open, closed } = useAsked(session);
	const begun = useBegun(session);
	const asked = open.find((one) => one.id === id);
	const because = closed.find((one) => one.id === id)?.closed?.because;
	if (asked === undefined || begun === undefined) {
		return because === undefined ? null : <p>{plainLines(because)}</p>;
	}
	return (
		<MatterForm
			asked={asked}
			isNamed={true}
			matter={matter}
			kept={begun.drafts.find((draft) => draft.id === id)?.reply}
			may={begun.may}
			onSent={undefined}
			others={NOBODY}
			takesKeys={false}
		/>
	);
}

/** What Pi says over it: a question that is alone, else what they are about. */
export const RequestName = ({ input: { about, questions } }: { readonly input: Matter }) =>
	questions.length === 1
		? plainWords(questions[0]?.question ?? "")
		: `${plainWords(about)}: ${questions.length} questions`;
