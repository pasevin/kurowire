// Top right: who needs the person, everything stopped or held, the settings, the activity.

import { Button, IconButton, Popover } from "@earendil-works/elanor-react";
import { DockToRightIcon, SearchIcon, SettingsIcon } from "@earendil-works/pi-roam/v1/web";
import { Does } from "../action-icons.tsx";
import { isWaiting } from "../board/daemons.ts";
import { StopEnds } from "../dialogs/ends.tsx";
import shared from "../kurowire.module.css";
import { type Doing, doing, useKurowire } from "../kurowire.ts";
import { isRunning } from "../runs/book.ts";
import { LooksEnd, RunEnds, useAllRuns } from "../runs/ends.tsx";
import { RunSign } from "../runs/line.tsx";
import { useStatuses } from "../stores/statuses.ts";
import styles from "./controls.module.css";
import { Hint } from "./hint.tsx";

export function TopControls({
	activity,
	onActivity,
	onNext,
}: {
	readonly activity: boolean;
	readonly onActivity: () => void;
	readonly onNext: () => void;
}) {
	const kurowire = useKurowire();
	useStatuses(kurowire.statuses);
	const { data, acts, mayEdit } = kurowire;
	const tones = data.agents.map(({ id }) => ({ id, tone: doing(kurowire, id).tone }));
	const commands = mayEdit ? data.daemons.filter(isWaiting).length : 0;
	const needs = tones.filter(({ tone }) => ASKS.has(tone)).length + commands;
	const isWorking = tones.some(({ tone }) => tone === "working");
	const isLooking = data.daemons.some(({ look }) => look !== undefined && look.since !== null);
	const behind = data.runs.filter(isRunning).length;
	const runs = data.runs.filter(({ state }) => state === "running").length;
	return (
		<div className={styles.top} data-kurowire-solid="">
			{data.settings.frozen ? (
				<Button
					data-kurowire-unfreeze=""
					iconStart={<Does.Run />}
					hierarchy="primary"
					onClick={() => acts.freeze(false)}
				>
					Frozen · Unfreeze
				</Button>
			) : null}
			{needs > 0 ? (
				<Hint label="Next agent that needs you" of="nextWaiting">
					<Button data-kurowire-next="" hierarchy="secondary" onClick={onNext}>
						{needs} for you
					</Button>
				</Hint>
			) : null}
			{(isWorking || isLooking || behind > 0) && mayEdit ? <Running /> : null}
			{runs === 0 ? null : (
				<Hint label="What runs without its agent">
					<Button
						aria-label={`${behind} in the background`}
						data-kurowire-behind={behind}
						hierarchy="tertiary"
						iconStart={<RunSign state="running" />}
						onClick={() => acts.open({ kind: "runs" })}
					>
						{/* What is left out of the count is found by its sign alone. */}
						{behind === 0 ? null : `${behind} in the background`}
					</Button>
				</Hint>
			)}
			<Hint label="Find an agent…" of="findAgent">
				<IconButton
					aria-label="Find an agent"
					data-kurowire-find=""
					density="default"
					onClick={() => acts.open({ kind: "find" })}
				>
					<SearchIcon />
				</IconButton>
			</Hint>
			<Hint label="Settings…">
				<IconButton
					aria-label="Settings"
					data-kurowire-settings=""
					density="default"
					onClick={() => acts.open({ kind: "settings" })}
				>
					<SettingsIcon />
				</IconButton>
			</Hint>
			<Hint label="Activity" of="activity">
				<IconButton
					aria-label="Activity"
					aria-pressed={activity}
					data-kurowire-activity=""
					density="default"
					onClick={onActivity}
				>
					<DockToRightIcon />
				</IconButton>
			</Hint>
		</div>
	);
}

/** How an agent does that has something for the person. */
const ASKS: ReadonlySet<Doing["tone"]> = new Set(["needs", "failed", "answered"]);

/** How many run, and the way to hold or to end all of it. */
function Running() {
	const { acts, data } = useKurowire();
	const { working, looking, everybody, also, setAlso, isNothing, end } = useAllRuns();
	const isBehindOnly = working.length === 0;
	return (
		<Popover.Root>
			<Popover.Trigger
				render={
					<Button
						hierarchy="tertiary"
						{...(isBehindOnly
							? { "data-kurowire-kill": "", iconStart: <Does.Stop /> }
							: { "data-kurowire-working": "", iconStart: <span className={shared.dot} data-tone="working" /> })}
					>
						{isBehindOnly ? "Kill switch" : `${working.length} running`}
					</Button>
				}
			/>
			<Popover.Portal>
				<Popover.Positioner align="end">
					<Popover.Popup className={styles.stopCard} data-kurowire-look="">
						<p>
							<b>Freeze</b> lets agents finish, and holds what they send each other until you unfreeze the grid.
							Nothing is lost.
						</p>
						<p>
							The <b>kill switch</b> ends every run on the grid:
						</p>
						{isBehindOnly ? null : <StopEnds agents={working} />}
						<RunEnds also={also} ids={everybody} onAlso={setAlso} />
						<LooksEnd daemons={looking} />
						{data.settings.frozen ? null : (
							<p>Freeze first, and nobody is told or set to work again until you unfreeze.</p>
						)}
						<div className={shared.actions}>
							<Popover.Close render={<Button hierarchy="tertiary">Cancel</Button>} />
							{data.settings.frozen ? null : (
								<Popover.Close
									render={
										<Button
											hierarchy="secondary"
											iconStart={<Does.Freeze />}
											onClick={() => acts.freeze(true)}
										>
											Freeze
										</Button>
									}
								/>
							)}
							<Popover.Close
								render={
									<Button
										disabled={isNothing}
										hierarchy="secondary"
										iconStart={<Does.Stop />}
										onClick={end}
										semantic="negative"
									>
										Kill switch
									</Button>
								}
							/>
						</div>
					</Popover.Popup>
				</Popover.Positioner>
			</Popover.Portal>
		</Popover.Root>
	);
}
