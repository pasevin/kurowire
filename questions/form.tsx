// The form of a matter: every open question at once, each answered by a press, in one's own words, or both. It is the same
// on a card, in an agent opened large, in its session and in Pi's Inbox.
//
// By the keys: a number picks, Enter goes on, a letter begins one's own words, and with ⌘ or Ctrl, Enter sends.

import { Button } from "@earendil-works/elanor-react";
import { CheckIcon, EditIcon, ErrorLine, OpenInNewIcon } from "@earendil-works/pi-roam/v1/web";
import { FileLinks, useFileLink } from "@earendil-works/pi-roam/v1/web/files";
import { type FocusEvent, type KeyboardEvent, type ReactNode, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Does } from "../action-icons.tsx";
import { SuggestedIcon } from "../icons.tsx";
import { isOfWord } from "../parts/composing.ts";
import { usePhone } from "../phone/form.ts";
import { plainLines } from "../words.ts";
import { useReply } from "./held.ts";
import { type Asked, isSaid, type Matter, NOTHING, type One, picked, type Reply, replied, type Said } from "./kept.ts";
import { Linked, namesFile } from "./linked.tsx";
import { bringIntoSight } from "./place.ts";
import styles from "./questions.module.css";

export function MatterForm({
	asked,
	matter,
	kept,
	may,
	others,
	isNamed = false,
	foot,
	onSent,
	takesKeys,
}: {
	readonly asked: Asked;
	/** The questions, as Pi has them. */
	readonly matter: Matter;
	readonly kept: Reply | undefined;
	readonly may: boolean;
	/** Who waits for the agent meanwhile. */
	readonly others: readonly string[];
	/** Whether a question that is alone stands over it already. */
	readonly isNamed?: boolean;
	/** Where its buttons stand, if not below it; `null`: nowhere now. */
	readonly foot?: HTMLElement | null | undefined;
	readonly onSent: (() => void) | undefined;
	/** Whether its first question has the keys as it comes. */
	readonly takesKeys: boolean;
}) {
	const { left } = asked;
	const { questions } = matter;
	const { reply, write, onLeft, pending, error, send } = useReply(asked, matter, kept);
	const [isEmpty, setIsEmpty] = useState(false);
	const form = useRef<HTMLFormElement>(null);
	const [first] = left;
	useEffect(() => {
		if (takesKeys) {
			focusOn(form.current, first);
		}
	}, [takesKeys, first]);
	const many = questions.length > 1;
	const open = left.flatMap((at) => {
		const one = questions[at];
		return one === undefined ? [] : [{ at, one, said: reply.each[at] ?? NOTHING }];
	});
	const answered = open.filter(({ said }) => isSaid(said)).length;
	const isNothing = answered === 0 && reply.all.trim() === "";
	const onSend = async () => {
		if (isNothing) {
			setIsEmpty(true);
			focusOn(form.current, open[0]?.at);
		} else {
			await sends(reply);
		}
	};
	const sends = async (what: Reply | null) => {
		if (await send(what)) {
			onSent?.();
		}
	};
	const onSay = (at: number, said: Said) => {
		setIsEmpty(false);
		write(replied(reply, matter, at, said));
	};
	const disabled = !may || pending;
	const isPhone = usePhone();
	const id = useId();
	const buttons = (
		<Foot
			all={open.length}
			answered={answered}
			form={id}
			isApart={foot !== undefined}
			isEmpty={isEmpty}
			isNothing={isNothing}
			onSkip={() => void sends(null)}
			onSuggested={
				open.length > 1 && open.some(hasSuggestion) ? () => write(withSuggested(matter, reply, left)) : undefined
			}
			pending={pending}
		/>
	);
	return (
		// biome-ignore lint/a11y/noNoninteractiveElementInteractions: the fields in it are what takes the keys.
		<form
			className={styles.form}
			data-kurowire-questions={matter.about}
			data-many={many ? "" : undefined}
			data-phone={isPhone ? "" : undefined}
			id={id}
			onBlur={(event: FocusEvent) => {
				if (!event.currentTarget.contains(event.relatedTarget)) {
					onLeft();
				}
			}}
			onKeyDown={(event) => onKey(event, () => void onSend())}
			onSubmit={(event) => {
				event.preventDefault();
				void onSend();
			}}
			ref={form}
		>
			<div className={styles.scroll}>
				<About matter={matter} others={others} session={asked.session} />
				<WithFiles
					isNeeded={questions.some(({ question, because = "" }) => namesFile(question) || namesFile(because))}
					session={asked.session}
				>
					<ol className={styles.questions}>
						{open.map(({ at, one, said }, n) => (
							<Question
								at={at}
								disabled={disabled}
								isNamed={isNamed && !many}
								key={at}
								many={many}
								one={one}
								onNext={() => (many ? focusOn(form.current, open[n + 1]?.at) : void onSend())}
								onSay={(what) => onSay(at, what)}
								said={said}
								session={asked.session}
							/>
						))}
					</ol>
				</WithFiles>
				{open.length > 1 ? (
					<Words
						disabled={disabled}
						label="To all of it"
						onEnter={() => focusOn(form.current, undefined)}
						onWrite={(all) => write({ ...reply, all })}
						placeholder="Anything to all of it"
						words={reply.all}
					/>
				) : null}
			</div>
			<ErrorLine {...(error === undefined ? {} : { text: error })} />
			{may ? placed(buttons, foot) : <p className={styles.quiet}>Whoever may write to this agent can answer it.</p>}
		</form>
	);
}

/** Has Pi's links to files in what it holds, where that names one: they ask where the session works. */
const WithFiles = ({
	isNeeded,
	session,
	children,
}: {
	readonly isNeeded: boolean;
	readonly session: Asked["session"];
	readonly children: ReactNode;
}): ReactNode => (isNeeded ? <FileLinks session={session}>{children}</FileLinks> : children);

/** `what` where it belongs: right here, or in `place`. */
const placed = (what: ReactNode, place: HTMLElement | null | undefined): ReactNode =>
	place ? createPortal(what, place) : place === undefined && what;

/** Whether its agent suggests something to a question nothing was said to yet. */
const hasSuggestion = ({ one, said }: { readonly one: One; readonly said: Said }) =>
	!isSaid(said) && (one.suggested?.length ?? 0) > 0;

function Foot({
	form,
	isApart,
	all,
	answered,
	isEmpty,
	isNothing,
	pending,
	onSkip,
	onSuggested,
}: {
	/** The form they are of, wherever they stand. */
	readonly form: string;
	/** Whether they stand elsewhere: in the place of what one writes in. */
	readonly isApart: boolean;
	/** How many questions are open, and how many of them have an answer here. */
	readonly all: number;
	readonly answered: number;
	/** Whether one tried to send nothing. */
	readonly isEmpty: boolean;
	/** Whether there is nothing to send. Where its buttons are the foot of the screen, one sees that before one presses. */
	readonly isNothing: boolean;
	readonly pending: boolean;
	readonly onSkip: () => void;
	/** Fills in what the agent suggests where nothing is said yet; `undefined`: nothing is left to. */
	readonly onSuggested: (() => void) | undefined;
}) {
	return (
		<footer className={isApart ? styles.instead : styles.foot}>
			<Button
				data-kurowire-skip=""
				disabled={pending}
				hierarchy="tertiary"
				onClick={onSkip}
				title="The agent is told that no answer comes, which is neither a yes nor a no"
				type="button"
			>
				Skip
			</Button>
			{isEmpty || !isApart ? (
				<output className={styles.gap}>{isEmpty ? "Pick something, or write" : ""}</output>
			) : null}
			{onSuggested === undefined ? null : (
				<Button
					data-kurowire-suggested=""
					disabled={pending}
					hierarchy="tertiary"
					iconStart={<SuggestedIcon />}
					onClick={onSuggested}
					type="button"
				>
					{answered === 0 ? "All as suggested" : "Rest as suggested"}
				</Button>
			)}
			<Button
				data-kurowire-send=""
				disabled={isApart && isNothing}
				form={form}
				hierarchy="primary"
				iconStart={isApart ? undefined : <Does.Send />}
				pending={pending}
				type="submit"
			>
				{answered > 0 && answered < all ? `Send ${answered} of ${all}` : "Send"}
			</Button>
		</footer>
	);
}

/** `reply` with what the agent suggests where nothing was said yet. */
function withSuggested({ questions }: Matter, reply: Reply, left: readonly number[]): Reply {
	return {
		...reply,
		each: questions.map((one, at) => {
			const said = reply.each[at] ?? NOTHING;
			return isSaid(said) || !left.includes(at) ? said : { ...NOTHING, picks: [...(one.suggested ?? [])] };
		}),
	};
}

/** Puts the keys on question `at`; `undefined`: on the button that sends. */
function focusOn(form: HTMLFormElement | null, at: number | undefined): void {
	const where = at === undefined ? "[data-kurowire-send]" : `[data-question="${at}"] :is(input, textarea)`;
	// Its buttons are its own wherever they stand.
	const field = [...(form?.elements ?? [])].find((each): each is HTMLElement => each.matches(where));
	field?.focus({ preventScroll: true });
	if (field) {
		bringIntoSight(field);
	}
}

function onKey(event: KeyboardEvent, onSend: () => void): void {
	if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
		event.preventDefault();
		onSend();
	} else if (event.key === "Escape" && event.currentTarget.closest("[data-kurowire-here]") === null) {
		// What is filled in stays: the keys are the grid's again.
		event.stopPropagation();
		(document.activeElement as HTMLElement | null)?.blur();
	}
}

const WEB = /^https?:\/\//u;

/** What stands over the questions: who waits, what goes on meanwhile, and what to look at first. */
function About({
	matter: { look, meanwhile },
	others,
	session,
}: {
	readonly matter: Matter;
	readonly others: readonly string[];
	readonly session: Asked["session"];
}) {
	return (
		<>
			{meanwhile === undefined ? null : <p className={styles.quiet}>Goes on meanwhile: {meanwhile}</p>}
			{others.length === 0 ? null : (
				<p className={styles.quiet}>
					{others.length > 2
						? `${others.length} agents wait`
						: `${others.join(" and ")} ${others.length === 1 ? "waits" : "wait"}`}{" "}
					for this too.
				</p>
			)}
			{look === undefined || look.length === 0 ? null : (
				<FileLinks session={session}>
					<div className={styles.look}>
						<span>Look first:</span>
						{look.map(({ name, at }) =>
							WEB.test(at) ? (
								<a href={at} key={at} rel="noreferrer" target="_blank" title={at}>
									<OpenInNewIcon />
									{name}
								</a>
							) : (
								<File key={at} name={name} path={at} />
							),
						)}
					</div>
				</FileLinks>
			)}
		</>
	);
}

/** A file to look at: opened where the session has room beside it, else named by its path. */
function File({ name, path }: { readonly name: string; readonly path: string }) {
	const open = useFileLink(path);
	return open === undefined ? (
		<span className={styles.path} title={path}>
			{name}: <code>{path}</code>
		</span>
	) : (
		<button onClick={({ currentTarget }) => open(undefined, currentTarget)} title={path} type="button">
			<OpenInNewIcon />
			{name}
		</button>
	);
}

const LETTER = /^\p{L}$/u;

function Question({
	at,
	one: { question, because, choices, several = false, suggested = [] },
	said,
	many,
	isNamed,
	disabled,
	session,
	onSay,
	onNext,
}: {
	/** Its place in the matter. */
	readonly at: number;
	readonly one: One;
	readonly said: Said;
	/** Whether there are more: it has a number then. */
	readonly many: boolean;
	readonly isNamed: boolean;
	readonly disabled: boolean;
	readonly session: Asked["session"];
	readonly onSay: (said: Said) => void;
	readonly onNext: () => void;
}) {
	const id = useId();
	const isPhone = usePhone();
	const [writing, setWriting] = useState(false);
	const pick = (choice: string) => onSay(picked(said, choice, several));
	const onKeyDown = (event: KeyboardEvent) => {
		if (event.metaKey || event.ctrlKey || event.altKey || event.target instanceof HTMLTextAreaElement) {
			return;
		}
		const choice = choices?.[Number(event.key) - 1];
		if (choice !== undefined) {
			event.preventDefault();
			pick(choice);
			// The arrows go on from there.
			event.currentTarget
				.querySelectorAll<HTMLElement>("input")
				[Number(event.key) - 1]?.focus({ preventScroll: true });
		} else if (event.key === "Enter" && event.target instanceof HTMLInputElement) {
			event.preventDefault();
			onNext();
		} else if (LETTER.test(event.key)) {
			// What one begins to write goes into the field that opens.
			setWriting(true);
		}
	};
	return (
		<li className={styles.question} data-question={at}>
			{/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: the choices in it are what takes the keys. */}
			<fieldset aria-labelledby={id} onKeyDown={onKeyDown}>
				<p className={isNamed ? styles.unseen : styles.words} id={id}>
					{many && !isPhone ? <span className={styles.number}>{at + 1}</span> : null}
					{/* Where Pi says it over the form, nobody sees it here: there is nothing to press. */}
					<span>{isNamed ? plainLines(question) : <Linked session={session} words={question} />}</span>
				</p>
				{because === undefined || because === "" ? null : (
					<p className={styles.because}>
						<Linked session={session} words={because} />
					</p>
				)}
				{several ? <p className={styles.because}>Pick as many as you like.</p> : null}
				<div className={styles.choices}>
					{choices?.map((choice, n) => (
						<label
							className={styles.choice}
							data-kurowire-choice={choice}
							data-several={several ? "" : undefined}
							key={choice}
						>
							<input
								checked={said.picks.includes(choice)}
								disabled={disabled}
								name={id}
								onChange={() => pick(choice)}
								// A picked one can be let go again.
								onClick={() => (!several && said.picks.includes(choice) ? pick(choice) : undefined)}
								type={several ? "checkbox" : "radio"}
							/>
							<span aria-hidden="true" className={styles.mark}>
								{isPhone ? <CheckIcon /> : n + 1}
							</span>
							<span className={styles.said}>{plainLines(choice)}</span>
							{suggested.includes(choice) ? (
								<span className={styles.hint} data-kurowire-hint="" title="Suggested">
									<SuggestedIcon />
									{isPhone ? "Suggested" : <span className={styles.unseen}>, suggested</span>}
								</span>
							) : null}
						</label>
					))}
					{writing || choices === undefined || said.words !== "" || !(many || isPhone) ? (
						<Words
							disabled={disabled}
							focus={writing}
							label={`In your words: ${plainLines(question)}`}
							onEnter={onNext}
							onLeave={() => setWriting(false)}
							onWrite={(words) => onSay({ ...said, words })}
							placeholder={choices === undefined ? "Your answer" : "Or in your words"}
							words={said.words}
						/>
					) : (
						<button
							className={styles.say}
							data-kurowire-say=""
							disabled={disabled}
							onClick={() => setWriting(true)}
							title="Instead of a choice, or to add to it"
							type="button"
						>
							<EditIcon />
							In your words
						</button>
					)}
				</div>
			</fieldset>
		</li>
	);
}

/** Whether the browser itself makes a field as tall as its words, and what its edges add to them. */
const GROWS = typeof CSS !== "undefined" && CSS.supports("field-sizing", "content");
const EDGES = 2;

/** A field for one's own words: Enter goes on, with Shift it begins a new line. */
function Words({
	label,
	placeholder,
	words,
	disabled,
	focus = false,
	onWrite,
	onEnter,
	onLeave,
}: {
	readonly label: string;
	readonly placeholder: string;
	readonly words: string;
	readonly disabled: boolean;
	/** Whether it takes the keys as it comes. */
	readonly focus?: boolean;
	readonly onWrite: (words: string) => void;
	readonly onEnter: () => void;
	readonly onLeave?: () => void;
}) {
	const isPhone = usePhone();
	return (
		<textarea
			aria-label={label}
			className={styles.field}
			data-words={words === "" ? undefined : ""}
			disabled={disabled}
			onBlur={onLeave}
			onChange={({ target }) => onWrite(target.value)}
			onKeyDown={(event) => {
				if (
					// A phone's has no Shift beside it: it begins a new line.
					!isPhone &&
					event.key === "Enter" &&
					!(event.shiftKey || event.metaKey || event.ctrlKey || isOfWord(event))
				) {
					event.preventDefault();
					onEnter();
				}
			}}
			placeholder={placeholder}
			ref={(field) => {
				if (field !== null && !GROWS) {
					// As tall as what is in it: only the conversation scrolls.
					field.style.blockSize = "auto";
					field.style.blockSize = `${field.scrollHeight + EDGES}px`;
				}
				if (focus && field !== null && document.activeElement !== field) {
					field.focus({ preventScroll: true });
				}
			}}
			rows={1}
			value={words}
		/>
	);
}
