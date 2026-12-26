// Top right: who needs the person, everything stopped or held, the activity.

import { Button, IconButton, Popover } from "@earendil-works/elanor-react";
import type { SessionId } from "@earendil-works/pi-roam/v1";
import { DockToRightIcon, SearchIcon, StopCircleIcon } from "@earendil-works/pi-roam/v1/web";
import shared from "../kurowire.module.css";
import { type Doing, doing, useKurowire } from "../kurowire.ts";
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
	const needs = tones.filter(({ tone }) => ASKS.has(tone)).length;
	const working = tones.filter(({ tone }) => tone === "working").map(({ id }) => id);
	return (
		<div className={styles.top} data-kurowire-solid="">
			{data.settings.frozen ? (
				<Button
					data-kurowire-unfreeze=""
					hierarchy="primary"
					onClick={() => void acts.run((edit, ctx) => edit.setSettings({ frozen: false }, ctx))}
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
			{working.length > 0 && mayEdit ? <Running working={working} /> : null}
			<Hint label="Find an agent" of="findAgent">
				<IconButton
					aria-label="Find an agent"
					data-kurowire-find=""
					density="default"
					onClick={() => acts.open({ kind: "find" })}
				>
					<SearchIcon />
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
function Running({ working }: { readonly working: readonly SessionId[] }) {
	const { acts, data } = useKurowire();
	return (
		<Popover.Root>
			<Popover.Trigger
				render={
					<Button
						data-kurowire-working=""
						hierarchy="tertiary"
						iconStart={<span className={shared.dot} data-tone="working" />}
					>
						{working.length} running
					</Button>
				}
			/>
			<Popover.Portal>
				<Popover.Positioner align="end">
					<Popover.Popup className={styles.stopCard} data-kurowire-look="">
						<p>
							<b>Freeze</b> lets agents finish but holds what they send each other. The <b>kill switch</b> ends
							every run now.
						</p>
						<div className={shared.actions}>
							{data.settings.frozen ? null : (
								<Popover.Close
									render={
										<Button
											hierarchy="secondary"
											onClick={() => void acts.run((edit, ctx) => edit.setSettings({ frozen: true }, ctx))}
										>
											Freeze
										</Button>
									}
								/>
							)}
							<Popover.Close
								render={
									<Button
										hierarchy="secondary"
										iconStart={<StopCircleIcon />}
										onClick={() => acts.stop(working)}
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
