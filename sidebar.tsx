// Pi's sidebar with a grid in it: the grid's row is a folder that holds its agents and notes, so a project lists its
// grids and not every agent of every grid. Drawn with what Pi offers its sidebar's plugins: a look for the grid's row
// (its fold, its end) and a section, which has the sidebar's model and draws nothing of its own, but opens each folder
// in its grid's row. Every row in a folder is Pi's own (its menu, its mark, its pin, a drag). A row a folder lists is
// left out of the list around it, never one no folder lists: with a grid gone, its agents are in the list again.

import { Button, SideNavigation } from "@earendil-works/elanor-react";
import { bool, nullable, type SessionId, type ThingId, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import {
	CallSplitIcon,
	KeyboardArrowDownIcon,
	LanIcon,
	plugin,
	usePageSlot,
	useThing,
} from "@earendil-works/pi-roam/v1/web";
import {
	type CodingRailRow,
	type CodingRailSection,
	type RailAction,
	type RailModel,
	type RailRow,
	RailRowView,
} from "@earendil-works/pi-roam/v1/web/coding";
import { markOf, SessionMark } from "@earendil-works/pi-roam/v1/web/sessions";
import { WorkingMark } from "@earendil-works/pi-roam/v1/web/transcript";
import {
	type CSSProperties,
	memo,
	type ReactNode,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
	useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import { type Agent, GridKind } from "./contract.ts";
import { arranged, type Facts, folders, type GridRow, type Group, mostUrgent } from "./folders.ts";
import { messages } from "./messages.ts";
import { kurowirePlugin } from "./plugin.ts";
import styles from "./sidebar.module.css";

const web = plugin("ghost.kurowire");

/** How the person left each grid's folder; `null`: they never touched it. */
const Chosen = web.pageSlot<boolean | null>("sidebar-folder", {
	initial: null,
	stored: { version: 1, schema: nullable(bool()) },
});
/** The folders something in them was opened of, in this page: open unless the person folded them. */
const Reached = web.pageSlot<boolean>("sidebar-reached", { initial: false });
/** The cells and sectors the person folded in a folder. */
const Folded = web.pageSlot<boolean>("sidebar-group", { initial: false, stored: { version: 1, schema: bool() } });

function useFolder(grid: ThingId): readonly [open: boolean, set: (open: boolean) => void, reach: () => void] {
	const [chosen, choose] = usePageSlot(Chosen, grid);
	const [reached, setReached] = usePageSlot(Reached, grid);
	return [chosen ?? reached, choose, () => setReached(true)];
}

const useFacts = (grid: ThingId): Facts | undefined =>
	useSyncExternalStore(folders.subscribe, () => folders.factsOf(grid));

/** A grid's row where a folder can open below it: living at the level that lists it, not one inherited there. */
const isFolder = (row: RailRow): row is GridRow =>
	row.kind === "thing" && row.from === null && row.inSession !== true && row.letIn;

/** A grid's icon; in the tree its folder's fold, as a project's: a chevron while the row is pointed at. */
function GridIcon({ row }: { readonly row: RailRow }) {
	const here = useRef<HTMLSpanElement>(null);
	const [inTree, setInTree] = useState(false);
	useLayoutEffect(() => {
		// The icon is drawn in the row's sheet on a phone too, where nothing folds.
		const item = here.current?.closest<HTMLElement>("[data-coding-item]");
		if (!item || item.closest("[data-coding-places]") === null || !isFolder(row)) return;
		setInTree(true);
		return folders.put(item, row);
	}, [row]);
	return (
		<span className={styles.lead} ref={here}>
			{inTree && isFolder(row) ? <Fold row={row} /> : <LanIcon />}
		</span>
	);
}

function Fold({ row }: { readonly row: GridRow }) {
	const [open, setOpen] = useFolder(row.thing);
	const facts = useFacts(row.thing);
	if (facts === undefined || facts.listed.size === 0) return <LanIcon />;
	return (
		<button
			aria-expanded={open}
			aria-label={open ? `Hide what is on ${row.name}` : `Show what is on ${row.name}`}
			className={styles.fold}
			data-kurowire-folder={row.name}
			onClick={() => setOpen(!open)}
			type="button"
		>
			<span className={styles.rest}>
				<LanIcon />
			</span>
			<span aria-hidden="true" className={styles.chevron}>
				<KeyboardArrowDownIcon />
			</span>
		</button>
	);
}

/** A grid's row's end: how many agents are on it, and folded, what most needs a look among them. */
function GridEnd({ row }: { readonly row: RailRow }) {
	return isFolder(row) ? <End grid={row.thing} /> : null;
}

function End({ grid }: { readonly grid: ThingId }) {
	const [open] = useFolder(grid);
	const facts = useFacts(grid);
	if (facts === undefined || facts.agents.size === 0) return null;
	const { status } = facts;
	const count = facts.agents.size;
	return (
		<span className={styles.end} data-kurowire-folder-status={open ? "idle" : status}>
			{open || status === "idle" ? null : status === "working" ? (
				<span aria-label="Working" className={styles.working} role="img">
					<WorkingMark working />
				</span>
			) : (
				<SessionMark reason={undefined} status={status} />
			)}
			<span aria-hidden="true">{count}</span>
			<span className={styles.unseen}>{count === 1 ? "1 agent" : `${count} agents`}</span>
		</span>
	);
}

/** The folders of every grid the sidebar shows, each in its grid's row. */
function Folders({ model }: { readonly model: RailModel }) {
	const places = useSyncExternalStore(folders.subscribe, () => folders.places);
	const awaited = useSyncExternalStore(folders.subscribe, () => folders.awaited);
	useLeftOut();
	return [
		...awaited.map((workspace) => <Awaited key={workspace} model={model} workspace={workspace as WorkspaceId} />),
		...places.map(({ key, item, row }) => createPortal(<Folder model={model} row={row} />, item, String(key))),
	];
}

/** How long a place that is open may take to list a grid it had. */
const PATIENCE = 2_000;

/** Waits for the grids remembered at `workspace` while it is open, and forgets those that don't come; draws nothing. */
function Awaited({ workspace, model }: { readonly workspace: WorkspaceId; readonly model: RailModel }) {
	const opening = model.state.useOpening(workspace);
	const open = workspace === model.root || opening !== "folded";
	useEffect(() => {
		if (!open) return;
		const wait = setTimeout(() => folders.forget(workspace), PATIENCE);
		return () => clearTimeout(wait);
	}, [open, workspace]);
	return null;
}

/** Leaves the rows a folder lists out of the list around it: before the paint, so none shows twice. */
function useLeftOut(): void {
	const listed = useSyncExternalStore(folders.subscribe, () => folders.listed);
	const [sheet] = useState(() => new CSSStyleSheet());
	useLayoutEffect(() => {
		document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
		return () => {
			document.adoptedStyleSheets = document.adoptedStyleSheets.filter((each) => each !== sheet);
		};
	}, [sheet]);
	useLayoutEffect(() => {
		// `data-coding-folded`: the same thing listed again where it is inherited, which stays.
		const rows = listed.map(
			(id) => `[data-coding-places] [data-coding-item=${JSON.stringify(id)}]:not([data-coding-folded])`,
		);
		sheet.replaceSync(rows.length === 0 ? "" : `${rows.join(",")}{display:none!important}`);
	}, [sheet, listed]);
}

/** What is on a grid: all a folded one reads. */
const ON_IT = ["agents", "pins"] as const;
/** How an open folder groups it. */
const GROUPS = ["cells", "sectors"] as const;

/** The coding app's own mark on a session the person pinned: Pinned lists it then, and the tree doesn't. */
const PINNED = "pi.coding.pinned";

function Folder({ row, model }: { readonly row: GridRow; readonly model: RailModel }) {
	const { workspace, thing, path } = row;
	const hold = useThing(GridKind, workspace, thing as never, ON_IT);
	const data = hold.kind === "ready" ? hold.held.data : undefined;
	const level = model.source.useLevel(workspace, path);
	const things = model.things(workspace, path, model.source.useThings(workspace), model.source.useGrouping());
	const [open, , reach] = useFolder(thing);

	const sessions = level.kind === "ready" ? model.level(level.value).sessions : undefined;
	const agents = data?.agents;
	const rows = useMemo(() => {
		const on = new Set<string>(agents?.map((agent) => agent.id));
		return new Map(
			sessions?.flatMap((each) =>
				each.kind === "workspace" && on.has(each.workspace) && !isPinned(each)
					? [[each.workspace as string, each] as const]
					: [],
			),
		);
	}, [agents, sessions]);
	const content = things.kind === "ready" ? things.content : undefined;
	const pins = data?.pins;
	const notes = useMemo(
		() => content?.filter((each) => pins?.some((pin) => pin.thing === each.thing)) ?? [],
		[content, pins],
	);

	const facts = useMemo((): Facts | undefined => {
		// All of it at once: with only some of it there, what it lists would seem to be less.
		if (agents === undefined || sessions === undefined || content === undefined) return undefined;
		return {
			agents: new Set(agents.map((agent) => agent.id)),
			listed: new Set([...rows.keys(), ...notes.map((note) => note.thing)]),
			status: mostUrgent(
				[...rows.values()].map((each) => (each.presence.kind === "present" ? markOf(each.presence) : "idle")),
			),
		};
	}, [agents, sessions, content, rows, notes]);
	useLayoutEffect(() => {
		if (facts !== undefined) folders.tellFacts(row, facts);
	}, [row, facts]);
	useLayoutEffect(() => () => folders.leave(thing), [thing]);

	if (data === undefined || facts === undefined || facts.listed.size === 0) return null;
	if (!open)
		return [...notes, ...rows.values()].map((each) => (
			<Reach key={each.kind === "thing" ? each.thing : each.workspace} model={model} onReach={reach} row={each} />
		));
	return <Contents agents={data.agents} model={model} notes={notes} row={row} rows={rows} />;
}

/** An open folder: its notes, its agents, and those of a cell or a sector under its name. */
function Contents({
	row,
	model,
	agents,
	rows,
	notes,
}: {
	readonly row: GridRow;
	readonly model: RailModel;
	readonly agents: readonly Agent[];
	readonly rows: ReadonlyMap<string, SessionRow>;
	readonly notes: readonly GridRow[];
}) {
	const { workspace, thing, path } = row;
	const hold = useThing(GridKind, workspace, thing as never, GROUPS);
	if (hold.kind !== "ready") return null;
	const { cells, sectors } = hold.held.data;
	const { loose, groups } = arranged(
		agents.filter((agent) => rows.has(agent.id)),
		cells,
		sectors,
	);
	// Below the grid's row, which stands as deep as its level's: one step a place under the sidebar's root.
	const depth = path.length - model.rootPath.length + 1;
	return (
		<div className={styles.folder} data-kurowire-folder-of={row.name}>
			<Below depth={depth}>
				{notes.map((note) => (
					<SideNavigation.Item data-kurowire-folder-item={note.thing} key={note.thing}>
						<RailRowView model={model} row={note} />
					</SideNavigation.Item>
				))}
				{loose.map((agent) => (
					<AgentItem depth={depth} key={agent.id} model={model} row={rows.get(agent.id)!} />
				))}
				{groups.map((group) => (
					<GroupItem depth={depth} grid={thing} group={group} key={group.key}>
						{group.agents.map((agent) => (
							<AgentItem depth={depth + 1} key={agent.id} model={model} row={rows.get(agent.id)!} />
						))}
					</GroupItem>
				))}
			</Below>
		</div>
	);
}

type SessionRow = Extract<RailRow, { readonly kind: "workspace" }>;

const isPinned = (row: SessionRow) =>
	row.presence.kind === "present" && (row.presence.marks as Readonly<Record<string, unknown>>)[PINNED] === true;

/** Opens the folder once the page shows `row`, which it holds; draws nothing. */
function Reach({
	row,
	model,
	onReach,
}: {
	readonly row: RailRow;
	readonly model: RailModel;
	readonly onReach: () => void;
}) {
	const shown = model.state.useSelected(row);
	// Told once as it is shown: `onReach` is another function at every render of the folder.
	// biome-ignore lint/correctness/useExhaustiveDependencies: see above.
	useEffect(() => {
		if (shown) onReach();
	}, [shown]);
	return null;
}

/** Rows one level in: `--rail-depth` is what Pi's rows indent themselves by. */
function Below({ depth, children }: { readonly depth: number; readonly children: ReactNode }) {
	return (
		<SideNavigation.Root className={styles.level} style={{ "--rail-depth": depth } as CSSProperties}>
			<SideNavigation.List className={styles.level}>{children}</SideNavigation.List>
		</SideNavigation.Root>
	);
}

/** An agent's row, Pi's for its session, with the session's own things below it while they show and it is open. */
const AgentItem = memo(function AgentItem({
	row,
	model,
	depth,
}: {
	readonly row: SessionRow;
	readonly model: RailModel;
	readonly depth: number;
}) {
	const opening = model.state.useOpening(row.workspace);
	return (
		<SideNavigation.Item data-kurowire-folder-item={row.workspace}>
			<RailRowView model={model} row={row} />
			{model.folds(row) && opening !== "folded" ? (
				<Below depth={depth + 1}>
					<AgentThings model={model} row={row} />
				</Below>
			) : null}
		</SideNavigation.Item>
	);
});

function AgentThings({ row, model }: { readonly row: SessionRow; readonly model: RailModel }) {
	const things = model.sessionThings(
		row.workspace,
		row.path,
		model.source.useThings(row.workspace),
		model.source.useGrouping(),
	);
	if (things.kind !== "ready") return null;
	const all = [...things.content, ...things.here.flatMap((group) => group.rows)];
	if (all.length === 0)
		return (
			<SideNavigation.Item>
				<span className={styles.quiet}>No things</span>
			</SideNavigation.Item>
		);
	return all.map((each) => (
		<SideNavigation.Item key={each.thing}>
			<RailRowView model={model} row={each} />
		</SideNavigation.Item>
	));
}

/** A cell's or a sector's agents under its name, which folds them. */
function GroupItem({
	group,
	grid,
	depth,
	children,
}: {
	readonly group: Group;
	readonly grid: ThingId;
	readonly depth: number;
	readonly children: ReactNode;
}) {
	const [folded, setFolded] = usePageSlot(Folded, `${grid} ${group.key}`);
	return (
		<SideNavigation.Item data-kurowire-folder-group={group.name}>
			<Button
				aria-expanded={!folded}
				className={styles.group}
				data-hue={group.hue}
				hierarchy="tertiary"
				onClick={() => setFolded(!folded)}
			>
				<span aria-hidden="true" className={styles.lead}>
					{group.kind === "sector" ? <CallSplitIcon /> : <span className={styles.cell} />}
				</span>
				<span className={styles.name}>{group.name}</span>
				<span className={styles.groupEnd}>
					<span className={styles.count}>{group.agents.length}</span>
					<span aria-hidden="true" className={styles.caret}>
						<KeyboardArrowDownIcon />
					</span>
				</span>
			</Button>
			{folded ? null : <Below depth={depth + 1}>{children}</Below>}
		</SideNavigation.Item>
	);
}

/** Opens the grid an agent is on, with its card in view. */
const SHOW_ON_GRID: RailAction = {
	id: kurowirePlugin.id("show-on-grid"),
	title: messages.message("showOnGrid"),
	// After Open in.
	order: 12,
	icon: LanIcon,
	appliesTo: (row) => row.kind === "workspace" && folders.gridOf(row.workspace) !== undefined,
	run: async (row, _ctx, links) => {
		const grid = folders.gridOf(row.workspace);
		if (grid === undefined) return;
		// The row is a session's: `appliesTo` found it among a grid's agents.
		folders.ask({ grid: grid.thing, agent: row.workspace as unknown as SessionId });
		links.open({ kind: "thing", workspace: grid.workspace, thing: grid.thing });
	},
};

export const RAIL_ROWS: readonly CodingRailRow[] = [{ kind: GridKind.name, icon: GridIcon, line: GridEnd }];
export const RAIL_ACTIONS: readonly RailAction[] = [SHOW_ON_GRID];
export const RAIL_SECTIONS: readonly CodingRailSection[] = [
	// In the header, where a section stands with no box around it: it draws nothing there.
	{ slot: "header", part: kurowirePlugin.id("folders"), order: 99, component: Folders },
];
