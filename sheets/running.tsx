// Who is at work, on a phone, and the ways to hold or to end all of it.

import { Button } from "@earendil-works/elanor-react";
import { TerminalIcon } from "@earendil-works/pi-roam/v1/web";
import { Does } from "../action-icons.tsx";
import { Actions, Frame } from "../dialogs/frame.tsx";
import shared from "../kurowire.module.css";
import { useKurowire } from "../kurowire.ts";
import { isRunning, nameIn } from "../runs/book.ts";
import { LooksEnd, RunEnds, useAllRuns } from "../runs/ends.tsx";
import { firstOf } from "../words.ts";
import { OneAgent } from "./agent-row.tsx";
import { LongList } from "./long.tsx";
import { Row, Rows } from "./row.tsx";
import styles from "./running.module.css";

export function RunningSheet({ onClose }: { readonly onClose: () => void }) {
	const { acts, book, data } = useKurowire();
	const { working, looking, everybody, also, setAlso, isNothing, end } = useAllRuns();
	const behind = data.runs.filter(isRunning);
	const { frozen } = data.settings;
	const done = (then: () => void) => () => {
		onClose();
		then();
	};
	return (
		<Frame
			low={true}
			name="running"
			onClose={onClose}
			title={working.length === 0 ? "Nobody at work" : `${working.length} running`}
		>
			<Rows>
				<LongList
					draw={(agent, told) => (
						<OneAgent
							agent={agent}
							facts={told?.(agent)}
							key={agent.id}
							onPick={({ id }) => done(() => acts.focus(id))()}
						/>
					)}
					rows={working}
				/>
				{behind.length === 0 ? null : (
					<Row
						end={behind.length}
						icon={<TerminalIcon />}
						leads={true}
						line={firstOf(behind.map(({ id }) => nameIn(book, id)))}
						name="In the background"
						onPress={() => acts.open({ kind: "runs" })}
					/>
				)}
			</Rows>
			<RunEnds also={also} ids={everybody} onAlso={setAlso} />
			<LooksEnd daemons={looking} />
			<p className={`${shared.muted} ${styles.ways}`}>
				{frozen ? (
					<>
						<b>Unfreeze</b> has them send each other tasks and messages again, those that were held too.
					</>
				) : (
					<>
						<b>Freeze</b> lets them finish, and holds what they send each other. Nothing is lost.
					</>
				)}{" "}
				The <b>kill switch</b> ends every run now.
			</p>
			<Actions onClose={onClose}>
				<Button
					data-kurowire-freeze=""
					hierarchy="secondary"
					iconStart={frozen ? <Does.Run /> : <Does.Freeze />}
					onClick={done(() => acts.freeze(!frozen))}
				>
					{frozen ? "Unfreeze" : "Freeze"}
				</Button>
				<Button
					data-kurowire-kill=""
					disabled={isNothing || working.length + behind.length + looking.length === 0}
					hierarchy="secondary"
					iconStart={<Does.Stop />}
					onClick={done(end)}
					semantic="negative"
				>
					Kill switch
				</Button>
			</Actions>
		</Frame>
	);
}
