// What was said in a conversation and done between, as still text (`still.tsx`): each row as Pi's transcript draws it, from
// the same parts.

import { CopyButton, FileCard, Marker, Message, Notice, Ticker } from "@earendil-works/elanor-react";
import {
	BuildIcon,
	ChevronRightIcon,
	RequestCard,
	StopCircleIcon,
	useMe,
	useMessageText,
	useRegistry,
	useRequest,
} from "@earendil-works/pi-roam/v1/web";
import {
	AnswerFoot,
	type AnswerFootProps,
	type MessageSender,
	SenderLine,
	ToolCards,
} from "@earendil-works/pi-roam/v1/web/transcript";
import { type ComponentProps, memo } from "react";
import type { By, Deed, Row } from "../ends/shape.ts";
import { isFromAgent } from "../gist.ts";
import { QuestionsRequest } from "../questions/kept.ts";
import { lasted, SECOND } from "../time.ts";
import { counted } from "../words.ts";
import { FromAgent } from "./from-agent.tsx";
import { Prose, WITH_FILES } from "./prose.tsx";
import { timeOf } from "./said-at.ts";
import styles from "./still.module.css";

/** Which conversation the rows are of. */
type Where = ComponentProps<typeof RequestCard>["at"];

/**
 * One row; those that didn't change are the same objects, and aren't drawn again as others come. `at` stays the same one.
 * `grows`: more of it comes.
 */
export const RowView = memo(function RowViewView({
	row,
	at,
	grows,
}: {
	readonly row: Row;
	readonly at: Where;
	readonly grows: boolean;
}) {
	switch (row.kind) {
		case "request":
			return <OfPi at={{ ...at, entry: row.entry }} request={row.request} />;
		case "asked":
			return <Asked {...row} />;
		case "did":
			return <Did {...row} />;
		case "said":
			return <Said {...row} grows={grows} />;
		default:
			return row.how === "stopped" ? (
				<Marker.Root placement="start">
					<Marker.Label>
						<StopCircleIcon />
						Stopped
					</Marker.Label>
				</Marker.Root>
			) : (
				<Notice.Root defaultOpen={true} live={false} semantic="negative">
					<Notice.Icon />
					<Notice.Title>
						{row.how === "answer" ? "The answer failed" : "The run ended without an answer"}
					</Notice.Title>
					{row.why === "" ? null : <Notice.Detail>{row.why}</Notice.Detail>}
				</Notice.Root>
			);
	}
});

/** What it asked by Pi's own way. What a script of its asked by ours looks the same until Pi says what it is. */
function OfPi({ request, at }: Required<ComponentProps<typeof RequestCard>>) {
	const { view } = useRequest(request);
	return view === undefined || view.type === QuestionsRequest.name ? null : <RequestCard at={at} request={request} />;
}

const senderOf = ({ kind, name }: By): MessageSender => {
	switch (kind) {
		case "person":
			return { kind, name };
		case "plugin":
			return { kind, name };
		default:
			return { kind: "agent", title: name };
	}
};

/** What was said to the agent; without `at`: it hasn't read it yet, without `by`: this moment, by the person here. */
export function Asked({
	text,
	by,
	at,
	more = false,
}: {
	readonly text: string;
	readonly by?: By;
	readonly at?: number;
	/** There was more of it than is kept. */
	readonly more?: boolean;
}) {
	const me = useMe();
	if (by !== undefined && isFromAgent(by, text)) {
		return <FromAgent at={at} isCut={more} kind={by.kind} name={by.name} text={text} />;
	}
	const isOwn = by === undefined || (by.kind === "person" && me?.kind === "person" && by.id === me.person);
	const time = at === undefined ? undefined : timeOf(at);
	return (
		<Message.Root align={isOwn ? "end" : "start"} pending={at === undefined} time={time?.label}>
			<Message.Bubble className={styles.bubble}>
				{isOwn || by === undefined ? null : <SenderLine sender={senderOf(by)} />}
				<Message.Text showLessLabel="Show less" showMoreLabel="Show more">
					<p className={styles.words}>{`${text}${more ? "…" : ""}`}</p>
				</Message.Text>
				{time === undefined ? null : (
					<Message.Info>
						{isOwn ? <Message.Status /> : null}
						<Message.Time dateTime={time.dateTime} />
					</Message.Info>
				)}
			</Message.Bubble>
		</Message.Root>
	);
}

type DidRow = Extract<Row, { kind: "did" }>;

/** How long it took, in whole seconds as Pi counts them. */
const took = (ms: number): string => lasted(Math.max(0, Math.floor(ms / SECOND)) * SECOND);

/** What it did between two texts, in one line, and in one each what Pi has as a row of its own: what it opened or made. */
function Did({ tools, inside, steps, failed, from, to }: DidRow) {
	const known = useRegistry(ToolCards);
	const say = useMessageText();
	/** What was done, in the words Pi's own cards have for it. */
	const wordsOf = ({ tool, times }: Deed, at: number): string => {
		const place = at === 0 ? "first" : "later";
		const { message, count } = known?.get(tool)?.value.card.summary?.(times, place) ?? {};
		if (message !== undefined) {
			return say(message.params.length === 0 ? { ...message, params: [count ?? times] } : message);
		}
		return `${at === 0 ? "Used" : "used"} ${tool}${times === 1 ? "" : ` ${times} times`}`;
	};
	const isOwn = ({ tool }: Deed): boolean => known?.get(tool)?.value.card.standalone === true;
	const rest = tools.filter((deed) => !isOwn(deed));
	const left = tools.filter(isOwn).reduce((sum, { times }) => sum - times, steps);
	return (
		<>
			{left > 0 ? (
				<Ticker.Root active={false}>
					<Ticker.Line
						className={styles.line}
						render={(line) => (
							<button {...line} data-kurowire-onward="steps" title="Show its steps" type="button" />
						)}
					>
						<Ticker.Viewport>
							<Ticker.Item value="done">
								{rest.map(wordsOf).join(", ") || "Thought"}
								<span className={styles.extra}>{counted(left, "step")}</span>
								{failed === 0 ? null : (
									<span className={styles.extra} data-negative="">
										{`${failed} failed`}
									</span>
								)}
							</Ticker.Item>
						</Ticker.Viewport>
						<Ticker.End aria-hidden={true}>
							<span>{took(to - from)}</span>
							<ChevronRightIcon />
						</Ticker.End>
					</Ticker.Line>
				</Ticker.Root>
			) : null}
			{[...tools, ...inside].filter(isOwn).map((deed) => (
				<FileCard.Root className={styles.made} key={deed.tool}>
					<FileCard.Icon>
						<BuildIcon />
					</FileCard.Icon>
					<FileCard.Title render={<button data-kurowire-onward="made" title="Show it" type="button" />}>
						{wordsOf(deed, 0)}
					</FileCard.Title>
				</FileCard.Root>
			))}
		</>
	);
}

function Said({ text, at, final, grows }: Extract<Row, { kind: "said" }> & { readonly grows: boolean }) {
	const time = timeOf(at);
	const copy = <CopyButton aria-label="Copy answer" density="compact" value={text} />;
	return (
		<article className={styles.answer}>
			<Prose grows={grows} parts={WITH_FILES} text={text} />
			{final === true ? (
				<AnswerFoot
					answer={{ key: String(at), markdown: text }}
					arrived={false}
					BuiltIn={PlainFoot}
					copy={copy}
					quote={null}
					quoteButton={null}
					time={time}
					timeNode={
						<time className={styles.time} dateTime={time.dateTime}>
							{time.label}
						</time>
					}
				/>
			) : null}
		</article>
	);
}

const PlainFoot = ({ copy, timeNode }: AnswerFootProps) => (
	<>
		{copy}
		{timeNode}
	</>
);
