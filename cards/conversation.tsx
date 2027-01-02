// The session's conversation and composer, live.

import type { SessionId } from "@earendil-works/pi-roam/v1";
import type { ConversationKey } from "@earendil-works/pi-roam/v1/harness";
import { useMainConversation } from "@earendil-works/pi-roam/v1/web/sessions";
import {
	SessionComposer,
	SessionSideProvider,
	Transcript,
	TranscriptDock,
	useMarkRead,
} from "@earendil-works/pi-roam/v1/web/transcript";
import { type MouseEvent, memo, useCallback, useRef } from "react";
import { useStill } from "../kurowire.ts";
import { DockedContext, QuestionDock } from "../questions/dock.tsx";
import { backTo, useSide } from "../shown/side.ts";
import { writeIn } from "../writing.ts";
import { AboveBox } from "./above-box.tsx";
import styles from "./cards.module.css";
import { FromAgents } from "./from-agents.tsx";

export const Conversation = memo(function ConversationView({ id }: { readonly id: SessionId }) {
	const { statuses } = useStill();
	const main = useMainConversation(id);
	const { onShown } = useMarkRead(id);
	const shown = useCallback(
		(answeredAt: Parameters<typeof onShown>[0]) => {
			onShown(answeredAt);
			statuses.seen(id, answeredAt);
		},
		[onShown, statuses, id],
	);
	if (main.kind === "loading") {
		return <div className={styles.placeholder} />;
	}
	if (main.kind !== "ready") {
		return <Gone />;
	}
	return <Talk id={id} main={main.main} onShown={shown} />;
});

export const Gone = () => <p className={styles.gone}>This session is archived or no longer yours to see.</p>;

/** A press anywhere in the box one writes in puts the caret there, at the end of what it holds; its buttons keep theirs. */
export function writeAt(event: MouseEvent): void {
	const target = event.target as Element;
	const box = target.closest("[data-composer-field]");
	if (event.button !== 0 || box === null || target.closest("button, a, input, [contenteditable]") !== null) {
		return;
	}
	if (writeIn(box)) {
		// It would take the focus from the field again.
		event.preventDefault();
	}
}

const Talk = memo(function TalkView({
	id,
	main,
	onShown,
}: {
	readonly id: SessionId;
	readonly main: ConversationKey;
	readonly onShown: Parameters<typeof Transcript>[0]["onShown"];
}) {
	const { acts } = useStill();
	const pressed = useRef<ReturnType<typeof backTo>>(undefined);
	const side = useSide(acts, id, main, pressed);
	const onClick = ({ target }: MouseEvent) => {
		const button = (target as Element).closest("button");
		pressed.current = button === null ? undefined : backTo(button);
	};
	return (
		// biome-ignore lint/a11y/noNoninteractiveElementInteractions: the field in it is what takes the keys.
		// biome-ignore lint/a11y/noStaticElementInteractions: the field in it is what takes the keys.
		<div className={styles.talk} onClickCapture={onClick} onMouseDown={writeAt}>
			<FromAgents id={id} main={main} />
			<SessionSideProvider value={side}>
				<Transcript conversation={main} session={id} {...(onShown === undefined ? {} : { onShown })} />
				<QuestionDock id={id} />
				<AboveBox />
				<TranscriptDock>
					<DockedContext.Provider value={true}>
						<SessionComposer conversation={main} session={id} />
					</DockedContext.Provider>
				</TranscriptDock>
			</SessionSideProvider>
		</div>
	);
});
