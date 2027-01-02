// The same lines in an agent's own conversation (`from-agent.tsx`). Pi's transcript draws each message itself and has no place
// for another's, so a line is put into the message's row, and Pi's bubble is hidden while it stands there
// (`from-agent.module.css`). All that is known of Pi's row is here. Where it is another one, or our part fails, Pi's stays.

import type { SessionId } from "@earendil-works/pi-roam/v1";
import type { ConversationKey } from "@earendil-works/pi-roam/v1/harness";
import { Component, memo, type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { isFromAgent } from "../gist.ts";
import lines from "./from-agent.module.css";
import { FromAgent, type SaidByAgent } from "./from-agent.tsx";
import { useOwnWords } from "./own-words.ts";

/** One that was looked at says so. */
const LOOKED = "data-kurowire-looked";
const ROW = `:is([data-transcript-user="agent"], [data-transcript-user="plugin"]):not([${LOOKED}])`;
/** A session's own agent has a sign without a name to it: what its own hooks say. */
const SENDER = "[data-transcript-sender='agent']:has(> svg[aria-label]), [data-transcript-sender='plugin']";
/** What a line can't hold: pictures, what a plugin draws, and what it mentions. */
const MORE =
	"[data-transcript-images], [data-transcript-drawn], [data-mention-copy], [data-mention-open], [data-mention-words]";

/** What row `row` of Pi's says; `undefined`: it stays as it is. */
function saidIn(row: HTMLElement): SaidByAgent | undefined {
	const sender = row.querySelector<HTMLElement>(SENDER);
	if (sender === null || row.querySelector(MORE) !== null) {
		return undefined;
	}
	const kind = row.dataset.transcriptUser ?? "";
	const name = sender.textContent.trim();
	// Pi takes the signs off what is quoted: its own words are read as one opens it.
	const text = [...row.querySelectorAll("p, blockquote")]
		.map(({ tagName, textContent }) => (tagName === "P" ? textContent : textContent.replaceAll(/^/gmu, "> ")))
		.join("\n\n");
	const at = row.querySelector("time")?.dateTime;
	return text !== "" && isFromAgent({ kind: kind as "agent", name }, text)
		? { kind, name, text, at: at === undefined ? undefined : Date.parse(at) }
		: undefined;
}

interface Found {
	readonly key: number;
	/** Of a message that quotes something: how Pi's list names its row. */
	readonly quotes?: string | undefined;
	readonly place: HTMLElement;
	readonly said: SaidByAgent;
}

const nameOf = (row: Element): string => row.closest<HTMLElement>("[data-row-key]")?.dataset.rowKey ?? "";

let latest = 0;
/** Those in `talk` that are new, each with a place for its line. */
function newIn(talk: HTMLElement): readonly Found[] {
	return [...talk.querySelectorAll<HTMLElement>(ROW)].flatMap((row) => {
		row.setAttribute(LOOKED, "");
		const said = saidIn(row);
		if (said === undefined) {
			return [];
		}
		const place = document.createElement("div");
		place.className = lines.place ?? "";
		row.append(place);
		latest += 1;
		const quotes = row.querySelector("blockquote") === null ? undefined : nameOf(row);
		return [{ key: latest, quotes, place, said }];
	});
}

/** Draws nothing where its line fails: then Pi's own message is there. */
// biome-ignore lint/style/useReactFunctionComponents: React has no other way to catch what fails.
class OrPis extends Component<{ readonly children: ReactNode }, { readonly isLost: boolean }> {
	static getDerivedStateFromError = () => ({ isLost: true });
	override state = { isLost: false };
	override render() {
		return this.state.isLost ? null : this.props.children;
	}
}

/** Those of the conversation it stands beside. */
export const FromAgents = memo(function FromAgentsView({
	id,
	main,
}: {
	readonly id: SessionId;
	readonly main: ConversationKey;
}) {
	const ownWords = useOwnWords(id, main);
	const by = useRef<HTMLElement>(null);
	const [all, setAll] = useState<readonly Found[]>([]);
	useLayoutEffect(() => {
		const talk = by.current?.parentElement;
		if (!talk) {
			return;
		}
		setAll(newIn(talk));
		const look = () => {
			const found = newIn(talk);
			if (found.length > 0) {
				// Before the browser draws what came: nobody sees the one turn into the other.
				flushSync(() => setAll((now) => [...now.filter(({ place }) => place.isConnected), ...found]));
			}
		};
		const seen = new MutationObserver(look);
		seen.observe(talk, { childList: true, subtree: true });
		return () => seen.disconnect();
	}, []);
	return (
		<>
			<i hidden={true} ref={by} />
			{all.map(({ key, quotes, place, said }) =>
				createPortal(
					<OrPis>
						<FromAgent {...said} {...(quotes === undefined ? {} : { from: quotes, ownWords })} />
					</OrPis>,
					place,
					key,
				),
			)}
		</>
	);
});
