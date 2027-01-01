// The grid: the sectors at its side, the shown sector's cards on an endless stage, the controls floating over it. What it
// is made of is in `grid/`: what is there (`scene.ts`), what the pointer and the keys do with it, and what is drawn. On a
// phone the same grid is drawn by `phone/`.

import { Tooltip } from "@earendil-works/elanor-react";
import type { SessionId } from "@earendil-works/pi-roam/v1";
import { type ThingViewProps, useHost } from "@earendil-works/pi-roam/v1/web";
import { type ReactNode, useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Activity } from "./activity.tsx";
import { groupWith } from "./board.ts";
import type { GridKind } from "./contract.ts";
import controls from "./controls/controls.module.css";
import { Dock } from "./controls/dock.tsx";
import { SectorBar } from "./controls/sector-bar.tsx";
import { TopControls } from "./controls/top.tsx";
import { ZoomControls } from "./controls/zoom.tsx";
import { Dialogs } from "./dialogs.tsx";
import { handsOf, write } from "./grid/acts.ts";
import { useArranged } from "./grid/arranged.ts";
import { useLeftAlone } from "./grid/awake.ts";
import { useAwaitedCaret } from "./grid/caret.ts";
import { CodeColors } from "./grid/code-colors.tsx";
import { useContexts } from "./grid/contexts.ts";
import { intentHandlers, useKeptFocus } from "./grid/focus.ts";
import { useGit } from "./grid/git.ts";
import { useGuided } from "./grid/guided.ts";
import { useGridKeys } from "./grid/keys.ts";
import { LargeCard } from "./grid/large.tsx";
import { useLibrary } from "./grid/library.ts";
import { useScene } from "./grid/scene.ts";
import { useCrews, useShown } from "./grid/shown.ts";
import { useEdges, useFollowing, useSectorView } from "./grid/stage.ts";
import { Stage } from "./grid/stage.tsx";
import { useAsked, useChosen, useGridState } from "./grid/state.ts";
import { Toasts } from "./grid/toasts.tsx";
import { Watches } from "./grid/watch.tsx";
import { useFollowed, useLostField, useWritten } from "./grid/written.ts";
import styles from "./kurowire.module.css";
import { type Data, KurowireContext, StillContext, useKurowire } from "./kurowire.ts";
import { flag } from "./parts/flag.ts";
import { usePhone } from "./phone/form.ts";
import { Phone } from "./phone/phone.tsx";
import { type Place, usePlace } from "./phone/place.ts";
import { usePresses } from "./press.ts";
import { Rail } from "./rail.tsx";
import { useRoles } from "./roles/held.ts";
import { useRunBook } from "./runs/book.ts";
import { Welcome } from "./welcome.tsx";

export const GRID_READ = [
	"agents",
	"pins",
	"groups",
	"cells",
	"sectors",
	"links",
	"daemons",
	"settings",
	"tasks",
	"traffic",
	"questions",
	"runs",
	"arranged",
	"homes",
] as const;

export function GridScreen({
	workspace,
	thing: grid,
	held,
	route,
}: ThingViewProps<typeof GridKind, typeof GRID_READ, Place>) {
	const data: Data = held.data;
	// Looked at only as something is pressed or asked: Pi takes what isn't read here for left over.
	void data.homes;
	void data.questions;
	// A phone shows them only in a sheet.
	void data.daemons;
	void data.settings;
	void data.traffic;
	const { edit, read } = held.can;
	const mayEdit = edit !== undefined;
	const host = useHost();
	const isPhone = usePhone();
	const place = usePlace(route, isPhone, (note) => groupWith(data, note)?.id);
	const { set, marks, sector, ...state } = useGridState(grid, data, { isPhone, place });
	const { dialog, focused, isPicking, kept, hinting, picked, selected, tool } = state;
	const { setDialog } = set;
	const closeDialog = useCallback(() => setDialog(undefined), [setDialog]);
	const { crews, away, hinted } = useCrews(data, hinting, isPhone);
	const scene = useScene(
		{ data, edit, host, grid, workspace, sector, selected, picked, crews, tool, isPhone, isPicking },
		set,
	);
	const { written, off } = useWritten(data, scene);
	/** What is drawn whatever becomes of it: one writes in it. */
	const holds = written ?? kept;
	const shown = useShown(data, sector, { away, kept: holds, off, isPhone });
	const { drawn, aside, within } = shown;
	// Before the paint: a card is never drawn where the grid no longer has it, or on its way from there.
	useLayoutEffect(() => scene.boxes.base(drawn, { aside, within }), [scene, drawn, aside, within]);

	const git = useGit(read, scene, data);
	const book = useRunBook(read, data.runs);
	const [hands] = useState(() => handsOf(scene, git.look));
	const { acts, isBusy, view } = hands;
	const { kurowire, still } = useContexts(
		{ workspace, grid, data, mayEdit },
		{ sector, selected, crews, hinted, away, kept: holds },
		scene,
		{ acts, git: git.states, book },
	);
	const roles = useRoles(workspace);
	const library = useLibrary(roles);
	const [send] = useState(() => (ids: readonly SessionId[], text: string) => write(scene, ids, text));

	const agentIds = useMemo(() => data.agents.map(({ id }) => id), [data.agents]);
	const [activity, setActivity] = useState(false);
	const onActivity = () => setActivity(!activity);
	const any = drawn.length > 0;
	const root = useRef<HTMLDivElement>(null);
	const may = mayEdit && dialog === undefined;
	useAsked(grid, data, scene, view);
	useChosen(grid, selected, scene);
	useEdges(root, scene);
	useSectorView(grid, sector, any, { scene, open: view.open, isBusy });
	usePresses();
	useKeptFocus(root, scene);
	useAwaitedCaret();
	useLeftAlone(scene);
	useFollowed(written, data, scene, { view, focused });
	useLostField();
	useArranged(grid, data, scene, hands.steps);
	useGuided(read, scene, { view, isBusy, sector, focused, kept });
	useGridKeys(scene, hands, { data, may, dialog, focused, picked, selected, sector, tool, drawn, onActivity });
	const follow = useFollowing(scene, drawn.length, acts.fit);
	const welcome = any ? null : <Welcome onFollow={follow} protocols={library.protocols} write={send} />;
	const parts = { scene, hands, still, cards: shown.cards, cells: shown.cellViews, groups: shown.groupViews };

	return (
		<KurowireContext.Provider value={kurowire}>
			<Tooltip.Provider delay={450}>
				<div
					className={styles.kurowire}
					data-kurowire={grid}
					data-kurowire-look=""
					data-kurowire-phone={flag(isPhone)}
					ref={root}
					{...intentHandlers(scene)}
				>
					<Watches ids={agentIds} scene={scene} workspace={workspace} />
					<CodeColors />
					{isPhone ? (
						<Phone {...parts} at={focused} isCovered={dialog !== undefined} isPicking={isPicking} marks={marks}>
							{welcome}
						</Phone>
					) : (
						<Desk
							{...parts}
							activity={activity}
							any={any}
							focused={focused}
							marks={marks}
							off={off}
							onActivity={onActivity}
							picked={picked}
							roles={roles}
							tool={tool}
							welcome={welcome}
						/>
					)}
					{dialog === undefined ? null : (
						<StillContext.Provider value={still}>
							<Dialogs
								at={focused}
								dialog={dialog}
								library={library}
								onClose={closeDialog}
								roles={roles}
								write={send}
							/>
						</StillContext.Provider>
					)}
				</div>
			</Tooltip.Provider>
		</KurowireContext.Provider>
	);
}

/** On a desk: the sectors at the side, the cards on their stage, and over it the controls. */
function Desk({
	scene,
	hands,
	still,
	cards,
	cells,
	groups,
	marks,
	picked,
	tool,
	focused,
	off,
	any,
	activity,
	onActivity,
	roles,
	welcome,
}: Omit<Parameters<typeof Stage>[0], "off"> & {
	/** The card shown large. */
	readonly focused: string | undefined;
	/** A note somebody took off the grid while one writes in it. */
	readonly off: Parameters<typeof LargeCard>[0]["off"];
	readonly any: boolean;
	readonly activity: boolean;
	readonly onActivity: () => void;
	readonly roles: Parameters<typeof Dock>[0]["roles"];
	readonly welcome: ReactNode;
}) {
	const { steps, showNext, view } = hands;
	const { data, selected } = useKurowire();
	return (
		<>
			<Rail marks={marks} />
			<div className={styles.middle}>
				<Stage
					cards={cards}
					cells={cells}
					groups={groups}
					hands={hands}
					marks={marks}
					off={off?.id}
					picked={picked}
					scene={scene}
					still={still}
					tool={tool}
				/>
				<div className={controls.over} data-kurowire-over="">
					<div className={controls.bars}>
						<SectorBar />
						<TopControls activity={activity} onActivity={onActivity} onNext={showNext} />
					</div>
					{welcome}
				</div>
				<Dock
					canLink={selected.size > 1}
					daemons={data.daemons.filter((daemon) => daemon.on).length}
					onLink={() => steps.linkAll([...selected])}
					onTool={scene.setTool}
					roles={roles}
					tool={tool}
				/>
				{any ? <ZoomControls onFit={() => view.showAll()} onTidy={() => void hands.layout.tidy()} /> : null}
				<Toasts history={scene.history} onUndo={(step) => void steps.undo(step)} store={scene.toasts} />
				<LargeCard id={focused} off={off} onClose={() => scene.setFocused(undefined)} />
			</div>
			{activity ? <Activity onClose={onActivity} /> : null}
		</>
	);
}
