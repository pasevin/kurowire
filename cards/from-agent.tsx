// What another agent said to this one: a line with how it begins, as Pi has one for a thought, that opens the whole of it in
// place. Still text and Pi's own conversation (`from-agents.tsx`) have the very same one, as each takes the other's place.

import { Message, Ticker } from "@earendil-works/elanor-react";
import { ExpandMoreIcon, ShapesIcon } from "@earendil-works/pi-roam/v1/web";
import { createContext, memo, type ReactNode, useContext, useMemo, useRef, useState } from "react";
import { gistOf } from "../gist.ts";
import { KuroLineIcon } from "../icons.tsx";
import { flag } from "../parts/flag.ts";
import { openAt } from "../questions/place.ts";
import lines from "./from-agent.module.css";
import { Heard } from "./heard.tsx";
import { timeOf } from "./said-at.ts";
import styles from "./still.module.css";

/**
 * Those that are open on a card, each with all it says, whichever way its conversation is there: a long one that was opened in
 * the agent's own stays so once the end of that stands there again.
 */
const Opened = createContext<{
	readonly all: ReadonlyMap<string, string>;
	readonly turn: (which: string, text: string) => void;
}>({ all: new Map(), turn: () => undefined });

export function WithOpened({ children }: { readonly children: ReactNode }) {
	const [all, setAll] = useState<ReadonlyMap<string, string>>(new Map());
	const value = useMemo(() => {
		const turn = (which: string, text: string) =>
			setAll((now) => new Map(now.has(which) ? [...now].filter(([one]) => one !== which) : [...now, [which, text]]));
		return { all, turn };
	}, [all]);
	return <Opened.Provider value={value}>{children}</Opened.Provider>;
}

const NO_LETTERS = /[^\p{L}\p{N}]+/gu;

export interface SaidByAgent {
	/** An agent's own word, or what Kurowire hands over from several. */
	readonly kind: string;
	readonly name: string;
	readonly text: string;
	/** `undefined`: it waits until the agent reads it. */
	readonly at?: number | undefined;
}

/** `isCut`: there is more of it than `text`; only the agent's own conversation has that, and a press goes on to it (`onward.ts`). */
export const FromAgent = memo(function FromAgentView({
	kind,
	name,
	text,
	at,
	isCut = false,
	from,
	ownWords,
}: SaidByAgent & {
	readonly isCut?: boolean;
	/** Where `text` isn't to the letter: what reads that, and of which row. */
	readonly from?: string;
	readonly ownWords?: (row: string) => Promise<string | undefined>;
}) {
	/** Its own words can't be had: then Pi's message is there, and no line. */
	const [isLost, setLost] = useState(false);
	const { all, turn } = useContext(Opened);
	const row = useRef<HTMLDivElement>(null);
	const { what, words } = useMemo(() => gistOf(text), [text]);
	const time = at === undefined ? undefined : timeOf(at);
	// What an agent reads at once has one time. Pi may have taken signs off it: letters alone tell them apart.
	const which = [name, at, words.replaceAll(NO_LETTERS, "")].join(" ");
	const whole = all.get(which);
	const isOpen = whole !== undefined;
	const goesOn = isCut && !isOpen;
	const show = (own: string | undefined) => {
		if (own === undefined) {
			setLost(true);
		} else if (row.current !== null) {
			openAt(row.current, () => turn(which, own));
		}
	};
	const onClick = () => {
		if (ownWords !== undefined && from !== undefined && !isOpen) {
			void ownWords(from).then(show);
		} else if (!goesOn) {
			show(text);
		}
	};
	if (isLost) {
		return null;
	}
	const Sign = kind === "agent" ? KuroLineIcon : ShapesIcon;
	// Its sign says so to who sees it: an agent may have the name of a person.
	const said = [kind === "agent" ? `Agent ${name}` : name, what, words, time?.label].filter(
		(each) => each !== undefined && each !== "",
	);
	return (
		<div className={lines.from} data-kurowire-from={name} data-pending={flag(at === undefined)} ref={row}>
			<Ticker.Root active={false} live={false}>
				<Ticker.Line
					className={styles.line}
					render={(line) => (
						<button
							{...line}
							aria-expanded={isOpen}
							aria-label={said.join(", ")}
							data-kurowire-line=""
							data-kurowire-onward={goesOn ? "said" : undefined}
							onClick={onClick}
							type="button"
						/>
					)}
				>
					<Ticker.Viewport>
						<Ticker.Item value="said">
							<Sign />
							<span className={lines.name}>{name}</span>
							{what === undefined ? null : <span className={styles.extra}>{what}</span>}
							<span className={styles.extra}>{words}</span>
						</Ticker.Item>
					</Ticker.Viewport>
					<Ticker.End aria-hidden={true}>
						{time === undefined ? null : <time dateTime={time.dateTime}>{time.label}</time>}
						<ExpandMoreIcon className={lines.fold} />
					</Ticker.End>
				</Ticker.Line>
			</Ticker.Root>
			{whole === undefined ? null : (
				<Message.Root align="start" aria-label={name}>
					<Message.Bubble className={`${styles.bubble} ${styles.answer} ${lines.whole}`}>
						<Heard text={whole} />
					</Message.Bubble>
				</Message.Root>
			)}
		</div>
	);
});
