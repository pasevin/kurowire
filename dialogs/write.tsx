// The person's own words to several agents at once, each in its own conversation; to a cell: to all of it, or as one.

import { TextArea } from "@earendil-works/elanor-react";
import type { SessionId } from "@earendil-works/pi-roam/v1";
import { useState } from "react";
import { asOne } from "../briefing.ts";
import styles from "../kurowire.module.css";
import { useKurowire } from "../kurowire.ts";
import { Actions, Choice, Form, Frame, Submit, sendOnEnter } from "./frame.tsx";

export function WriteDialog({
	ids,
	cell: of,
	onClose,
	write,
}: {
	readonly ids: readonly SessionId[];
	readonly cell: string | undefined;
	readonly onClose: () => void;
	readonly write: (ids: readonly SessionId[], text: string) => Promise<void>;
}) {
	const { data, acts, statuses } = useKurowire();
	const [written, setWritten] = useState("");
	const [way, setWay] = useState<"one" | "all">("one");
	const agents = data.agents.filter((agent) => ids.includes(agent.id));
	const cell = data.cells.find(({ id }) => id === of);
	const text = written.trim();
	/** One of a cell answers for all of it: whoever has nothing to do. */
	const giveAsOne = (name: string) => {
		const voice = agents.find(({ id }) => statuses.of(id).activity !== "working") ?? agents[0];
		if (voice === undefined) {
			return;
		}
		const mates = agents.filter((agent) => agent !== voice).map((agent) => agent.name);
		void write([voice.id], mates.length === 0 ? text : `${asOne(name, mates)}\n\n${text}`);
		acts.say(`${voice.name} answers for ${name}`, () => acts.show(voice.sector, voice.id), "Show");
	};
	// A session that sleeps takes a while to take it: nobody waits here for that, and one not sent is told of (`write`).
	const send = () => {
		if (agents.length === 0) {
			return;
		}
		if (cell !== undefined && way === "one") {
			giveAsOne(cell.name);
		} else {
			void write(ids, text);
			acts.say(`Sent to ${agents.length} agents`);
		}
		onClose();
	};
	return (
		<Frame
			name="write"
			onClose={onClose}
			title={cell === undefined ? `Write to ${agents.length} agents` : `Something for ${cell.name}`}
		>
			<Form onSend={send} ready={text !== ""}>
				{cell === undefined || agents.length < 2 ? null : (
					<Choice
						label="Who takes it"
						of={[
							["one", "A task for the cell"],
							["all", "Tell everyone"],
						]}
						onPick={setWay}
						value={way}
					/>
				)}
				<p className={styles.muted}>
					{cell !== undefined && way === "one" && agents.length > 1
						? "They work it out between them, and one of them answers for all."
						: `${agents.map((agent) => agent.name).join(", ")}. Each gets it as your own message.`}
				</p>
				<TextArea
					aria-label="Message"
					autoFocus={true}
					data-kurowire-field="write"
					onKeyDown={sendOnEnter}
					onValueChange={setWritten}
					rows={5}
					value={written}
				/>
				<Actions onClose={onClose}>
					<Submit disabled={text === ""}>Send</Submit>
				</Actions>
			</Form>
		</Frame>
	);
}
