// The grid: the sectors at its side, the shown sector's cards on an endless stage, the controls floating over it. What it
// is made of is in `grid/`: what is there (`scene.ts`), what the pointer and the keys do with it, and what is drawn.

import "./neon.module.css";
import { Tooltip } from "@earendil-works/elanor-react";
import type { SessionId } from "@earendil-works/pi-roam/v1";
import { type ThingViewProps, useHost } from "@earendil-works/pi-roam/v1/web";
import { useLayoutEffect, useRef, useState } from "react";
import { Activity } from "./activity.tsx";
import type { GridKind } from "./contract.ts";
import { Dock } from "./controls/dock.tsx";
import { SectorBar } from "./controls/sector-bar.tsx";
import { TopControls } from "./controls/top.tsx";
import { ZoomControls } from "./controls/zoom.tsx";
import { Dialogs } from "./dialogs.tsx";
import { handsOf, write } from "./grid/acts.ts";
import { useContexts } from "./grid/contexts.ts";
import { intentHandlers, useKeptFocus } from "./grid/focus.ts";
import { useGit } from "./grid/git.ts";
import { useGridKeys } from "./grid/keys.ts";
import { LargeCard } from "./grid/large.tsx";
import { useLibrary } from "./grid/library.ts";
import { useScene } from "./grid/scene.ts";
import { useCrews, useShown } from "./grid/shown.ts";
import { useEdges, useFollowing, useSectorView } from "./grid/stage.ts";
import { Stage } from "./grid/stage.tsx";
import { useAsked, useChosen, useGridState } from "./grid/state.ts";
import { Toasts, useToasts } from "./grid/toasts.tsx";
import { Watch } from "./grid/watch.tsx";
import styles from "./kurowire.module.css";
import { type Data, KurowireContext } from "./kurowire.ts";
import { usePresses } from "./press.ts";
import { Rail } from "./rail.tsx";
import { CORE } from "./shapes.ts";
import { Welcome } from "./welcome.tsx";
export const GRID_READ = [
	"agents",
	"pins",
	"cells",
	"sectors",
	"links",
	"daemons",
	"settings",
	"tasks",
	"traffic",
] as const;

export function GridScreen({ workspace, thing: grid, held }: ThingViewProps<typeof GridKind, typeof GRID_READ>) {
	const data: Data = held.data;
	const { edit, read } = held.can;
	const mayEdit = edit !== undefined;
	const host = useHost();
	const { toasts, say, close } = useToasts();
	const { set, marks, dialog, focused, hinting, picked, selected, tool, ...state } = useGridState(grid);
	const sector = data.sectors.some(({ id }) => id === state.sector) ? state.sector : CORE;
	const { crews, away, hinted } = useCrews(data, hinting);
	const { cards, cellViews, drawn } = useShown(data, sector, away);
	const scene = useScene({ data, edit, host, sector, selected, crews, tool }, say, set);
	// Before the paint: a card is never drawn where the grid no longer has it.
	useLayoutEffect(() => scene.boxes.base(drawn), [scene, drawn]);

	const git = useGit(read, scene, data);
	const [hands] = useState(() => handsOf(scene, git.look));
	const { acts, isBusy, showNext, steps, view } = hands;
	const { kurowire, still } = useContexts(
		{ workspace, grid, data, mayEdit },
		{ sector, selected, crews, hinted, away },
		scene,
		{ acts, git: git.states },
	);
	const library = useLibrary();
	const [send] = useState(() => (ids: readonly SessionId[], text: string) => write(scene, ids, text));

	const [activity, setActivity] = useState(false);
	const onActivity = () => setActivity(!activity);
	const any = drawn.length > 0;
	const root = useRef<HTMLDivElement>(null);
	const may = mayEdit && dialog === undefined;
	useAsked(grid, data, scene, view);
	useChosen(grid, selected, scene);
	useSectorView(grid, sector, any, { scene, showAll: view.showAll, isBusy });
	useEdges(root);
	usePresses();
	useKeptFocus(root, scene);
	useGridKeys(scene, hands, { data, may, dialog, focused, picked, selected, sector, tool, drawn, onActivity });
	const follow = useFollowing(scene, drawn.length, acts.fit);

	return (
		<KurowireContext.Provider value={kurowire}>
			<Tooltip.Provider delay={450}>
				<div
					className={styles.kurowire}
					data-kurowire={grid}
					data-kurowire-look=""
					ref={root}
					{...intentHandlers(scene)}
				>
					{data.agents.map(({ id }) => (
						<Watch id={id} key={id} statuses={scene.statuses} />
					))}
					<Rail over={marks.overSector} />
					<div className={styles.middle}>
						<Stage
							cards={cards}
							cells={cellViews}
							hands={hands}
							marks={marks}
							picked={picked}
							scene={scene}
							still={still}
							tool={tool}
						/>
						{any ? null : <Welcome onFollow={follow} protocols={library.protocols} write={send} />}
						<SectorBar />
						<TopControls activity={activity} onActivity={onActivity} onNext={showNext} />
						<Dock
							canLink={selected.size > 1}
							daemons={data.daemons.filter((daemon) => daemon.on).length}
							onLink={() => steps.linkAll([...selected])}
							onTool={set.setTool}
							roles={library.roles}
							tool={tool}
						/>
						{any ? <ZoomControls onFit={() => view.showAll()} onTidy={() => void hands.layout.tidy()} /> : null}
						<Toasts onClose={close} toasts={toasts} />
						<LargeCard id={focused} onClose={() => set.setFocused(undefined)} />
					</div>
					{activity ? <Activity onClose={onActivity} /> : null}
					{dialog === undefined ? null : (
						<Dialogs dialog={dialog} {...library} onClose={() => set.setDialog(undefined)} write={send} />
					)}
				</div>
			</Tooltip.Provider>
		</KurowireContext.Provider>
	);
}
