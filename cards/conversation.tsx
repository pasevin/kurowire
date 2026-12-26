// The session's conversation and composer, live.

import type { SessionId } from "@earendil-works/pi-roam/v1";
import type { ConversationKey } from "@earendil-works/pi-roam/v1/harness";
import { useMainConversation } from "@earendil-works/pi-roam/v1/web/sessions";
import { SessionComposer, Transcript, TranscriptDock, useMarkRead } from "@earendil-works/pi-roam/v1/web/transcript";
import { type MouseEvent, memo, useCallback } from "react";
import { useStill } from "../kurowire.ts";
import styles from "./cards.module.css";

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
		return <p className={styles.gone}>This session is archived or no longer yours to see.</p>;
	}
	return <Talk id={id} main={main.main} onShown={shown} />;
});

/** A press anywhere in the box one writes in puts the caret there, at the end of what it holds; its buttons keep theirs. */
function writeAt(event: MouseEvent): void {
	const target = event.target as Element;
	const box = target.closest("[data-composer-field]");
	if (event.button !== 0 || box === null || target.closest("button, a, input, [contenteditable]") !== null) {
		return;
	}
	const field = box.querySelector<HTMLElement>("[contenteditable]");
	if (field === null) {
		return;
	}
	// It would take the focus from the field again.
	event.preventDefault();
	field.focus({ preventScroll: true });
	getSelection()?.selectAllChildren(field);
	getSelection()?.collapseToEnd();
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
	return (
		// biome-ignore lint/a11y/noNoninteractiveElementInteractions: the field in it is what takes the keys.
		// biome-ignore lint/a11y/noStaticElementInteractions: the field in it is what takes the keys.
		<div className={styles.talk} onMouseDown={writeAt}>
			<Transcript conversation={main} session={id} {...(onShown === undefined ? {} : { onShown })} />
			<TranscriptDock>
				<SessionComposer conversation={main} session={id} />
			</TranscriptDock>
		</div>
	);
});
