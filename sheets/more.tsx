// What else one does with the grid, on a phone: its map, all of it at once, what runs, what went by, the daemons and the
// settings.

import { Button } from "@earendil-works/elanor-react";
import { AutoAwesomeIcon, HistoryIcon, LayersIcon, MonitoringIcon, SettingsIcon } from "@earendil-works/pi-roam/v1/web";
import { Does } from "../action-icons.tsx";
import { isWaiting } from "../board/daemons.ts";
import { Frame } from "../dialogs/frame.tsx";
import { useKurowire } from "../kurowire.ts";
import { isRunning } from "../runs/book.ts";
import { useAllRuns } from "../runs/ends.tsx";
import type { Daemon } from "../shapes.ts";
import { clockAt } from "../time.ts";
import { SectorMap } from "./map.tsx";
import styles from "./more.module.css";
import { Row, Rows } from "./row.tsx";

export function MoreSheet({ onClose }: { readonly onClose: () => void }) {
	const { acts, boxes, data, mayEdit } = useKurowire();
	const isEmpty = boxes.all().length === 0;
	return (
		<Frame low={true} name="more" onClose={onClose} title="The grid">
			{data.settings.frozen ? <Frozen onClose={onClose} /> : null}
			<SectorMap onGo={onClose} />
			{isEmpty ? null : (
				<div className={styles.two}>
					<Button
						data-kurowire-fit=""
						hierarchy="secondary"
						onClick={() => {
							onClose();
							acts.showAll();
						}}
					>
						All of it
					</Button>
					{mayEdit ? (
						<Button
							data-kurowire-tidy=""
							hierarchy="secondary"
							iconStart={<AutoAwesomeIcon />}
							onClick={() => {
								onClose();
								acts.tidy();
							}}
						>
							Tidy up
						</Button>
					) : null}
				</div>
			)}
			<Rows>
				{mayEdit ? <RunningRow /> : null}
				<Row
					handle={{ "data-kurowire-activity": "" }}
					icon={<MonitoringIcon />}
					leads={true}
					line="Tasks between the agents, and what went by"
					name="Activity"
					onPress={() => acts.open({ kind: "activity" })}
				/>
				{isEmpty ? null : (
					<Row
						handle={{ "data-kurowire-pick": "" }}
						icon={<LayersIcon />}
						leads={true}
						line="To write to them, link or group them at once"
						name="Pick several"
						onPress={() => {
							onClose();
							acts.pick();
						}}
					/>
				)}
				{mayEdit ? (
					<Row
						icon={<HistoryIcon />}
						leads={true}
						line={daemonWords(data.daemons)}
						name="Daemons"
						onPress={() => acts.open({ kind: "daemons" })}
					/>
				) : null}
				<Row
					handle={{ "data-kurowire-settings": "" }}
					icon={<SettingsIcon />}
					leads={true}
					line="This grid, roles, protocols, look"
					name="Settings"
					onPress={() => acts.open({ kind: "settings" })}
				/>
			</Rows>
		</Frame>
	);
}

/** Before all else while it is: the way out of it. */
function Frozen({ onClose }: { readonly onClose: () => void }) {
	const { acts, mayEdit } = useKurowire();
	return (
		<section className={styles.frozen} data-kurowire-frozen="">
			<Does.Freeze />
			<p>
				<b>Frozen.</b> Agents send each other nothing, and operators spawn nobody.
			</p>
			{mayEdit ? (
				<Button
					data-kurowire-unfreeze=""
					hierarchy="primary"
					onClick={() => {
						onClose();
						acts.freeze(false);
					}}
				>
					Unfreeze
				</Button>
			) : null}
		</section>
	);
}

/** Who is at work and what goes on behind them, and the way to hold or to end it. */
function RunningRow() {
	const { acts, data } = useKurowire();
	const { working } = useAllRuns();
	const behind = data.runs.filter(isRunning).length;
	const words = [
		working.length === 0 ? "Nobody at work" : `${working.length} running`,
		...(behind === 0 ? [] : [`${behind} in the background`]),
	];
	return (
		<Row
			handle={{ "data-kurowire-working": String(working.length) }}
			icon={<Does.Freeze />}
			leads={true}
			line="Hold what they send each other, or end every run"
			name={words.join(", ")}
			onPress={() => acts.open({ kind: "running" })}
		/>
	);
}

/** Which wait for the person, or how many of them are on and when the next one goes. */
function daemonWords(daemons: readonly Daemon[]): string {
	const waiting = daemons.filter(isWaiting).length;
	if (waiting > 0) {
		return waiting === 1
			? "One waits for you to allow its command"
			: `${waiting} wait for you to allow their commands`;
	}
	const on = daemons.filter((daemon) => daemon.on);
	if (on.length === 0) {
		return daemons.length === 0 ? "Prompts sent to an agent by the clock" : "None is on";
	}
	const times = on.flatMap(({ next }) => (next === null ? [] : [next]));
	return `${on.length} on${times.length === 0 ? "" : `, the next at ${clockAt(Math.min(...times))}`}`;
}
