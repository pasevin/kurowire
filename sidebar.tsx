// Pi's sidebar with a grid in it: the grid's row is a folder that holds its sectors, their cells and agents, and its
// notes, so a project lists its grids and not every agent of every grid. A press on one shows where it is on the grid. Drawn with what Pi offers its sidebar's plugins: a look for the grid's row
// (its fold, its end) and a section, which has the sidebar's model and draws nothing of its own, but opens each folder
// in its grid's row. Every row in a folder is Pi's own (its menu, its mark, its pin, a drag). A row a folder lists is
// left out of the list around it, never one no folder lists: with a grid gone, its agents are in the list again.

import { SideNavigation } from "@earendil-works/elanor-react";
import { bool, nullable, type ThingId, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import {
	AddIcon,
	CallSplitIcon,
	HomeIcon,
	KeyboardArrowDownIcon,
	LanIcon,
	OpenInNewIcon,
	plugin,
	useLinks,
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
	type ComponentType,
	type CSSProperties,
	type MouseEvent,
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
import { type Ask, arranged, type Facts, folders, type GridRow, mostUrgent } from "./folders.ts";
import { AgentIcon, CellIcon, NoteIcon, NotesIcon, OperatorIcon } from "./icons.tsx";
import { messages } from "./messages.ts";
import { kurowirePlugin } from "./plugin.ts";
import styles from "./sidebar.module.css";
import { sure } from "./sure.ts";

const web = plugin("pasevin.kurowire");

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
		if (!item || item.closest("[data-coding-places]") === null || !isFolder(row)) {
			return;
		}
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
	if (facts === undefined) {
		return <LanIcon />;
	}
	return <FoldButton Icon={LanIcon} data-kurowire-folder={row.name} name={row.name} onFold={setOpen} open={open} />;
}

/** A line's icon as its fold: a chevron while the line is pointed at or this has the keys. */
function FoldButton({
	Icon,
	name,
	open,
	onFold,
	...data
}: {
	readonly Icon: ComponentType;
	readonly name: string;
	readonly open: boolean;
	readonly onFold: (open: boolean) => void;
	readonly "data-kurowire-folder"?: string;
}) {
	return (
		<button
			aria-expanded={open}
			aria-label={open ? `Hide what is in ${name}` : `Show what is in ${name}`}
			className={styles.fold}
			onClick={() => onFold(!open)}
			type="button"
			{...data}
		>
			<span className={styles.rest}>
				<Icon />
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
	if (facts === undefined || facts.agents.size === 0) {
		return null;
	}
	const { status } = facts;
	const count = facts.agents.size;
	return (
		<span className={styles.end} data-kurowire-folder-status={open ? "idle" : status}>
			{open || status === "idle" ? null : status === "working" ? (
				<span aria-label="Working" className={styles.working} role="img">
					<WorkingMark working={true} />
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
const PATIENCE = 2000;

/** Waits for the grids remembered at `workspace` while it is open, and forgets those that don't come; draws nothing. */
function Awaited({ workspace, model }: { readonly workspace: WorkspaceId; readonly model: RailModel }) {
	const opening = model.state.useOpening(workspace);
	const open = workspace === model.root || opening !== "folded";
	useEffect(() => {
		if (!open) {
			return;
		}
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
	const above = things.kind === "ready" ? things.above : undefined;
	const pins = data?.pins;
	/** Its notes: of the project, and the global ones it shows, which live above it. */
	const notes = useMemo(() => {
		const all = [...(content ?? []), ...(above ?? []).flatMap((group) => group.rows)];
		return all.filter((each) => pins?.some((pin) => pin.thing === each.thing));
	}, [content, above, pins]);

	const facts = useMemo((): Facts | undefined => {
		// All of it at once: with only some of it there, what it lists would seem to be less.
		if (agents === undefined || sessions === undefined || content === undefined) {
			return undefined;
		}
		return {
			agents: new Set(agents.map((agent) => agent.id)),
			pins: new Map(pins?.map((pin) => [pin.thing as string, pin.id])),
			// A global note's own row is where it lives, and stays there: any grid may show it.
			listed: new Set([...rows.keys(), ...notes.flatMap((note) => (note.from === null ? [note.thing] : []))]),
			status: mostUrgent(
				[...rows.values()].map((each) => (each.presence.kind === "present" ? markOf(each.presence) : "idle")),
			),
		};
	}, [agents, pins, sessions, content, rows, notes]);
	useLayoutEffect(() => {
		if (facts !== undefined) {
			folders.tellFacts(row, facts);
		}
	}, [row, facts]);
	useLayoutEffect(() => () => folders.leave(thing), [thing]);

	if (hold.kind !== "ready" || data === undefined || facts === undefined) {
		return null;
	}
	if (!open) {
		return [...notes, ...rows.values()].map((each) => (
			<Reach key={each.kind === "thing" ? each.thing : each.workspace} model={model} onReach={reach} row={each} />
		));
	}
	return (
		<Contents
			agents={data.agents}
			mayEdit={hold.held.can.edit !== undefined}
			model={model}
			notes={notes}
			row={row}
			rows={rows}
		/>
	);
}

/** How much further in what is inside a line stands, in the sidebar's steps: a grid goes deeper than a project does. */
const IN = 0.62;

/** An open folder: its sectors, each with its cells and agents, then its notes. */
function Contents({
	row,
	model,
	agents,
	rows,
	notes,
	mayEdit,
}: {
	readonly row: GridRow;
	readonly model: RailModel;
	readonly agents: readonly Agent[];
	readonly rows: ReadonlyMap<string, SessionRow>;
	readonly notes: readonly GridRow[];
	readonly mayEdit: boolean;
}) {
	const { workspace, thing, path } = row;
	const hold = useThing(GridKind, workspace, thing as never, GROUPS);
	const links = useLinks();
	const operators = agents.flatMap(({ id, operator }) => (operator ? [id] : [])).join();
	const cards = useMemo(() => onGrid(model, row, new Set(operators.split(","))), [model, row, operators]);
	const onPage = model.state.useSelected(row);
	const chosen = useSyncExternalStore(folders.subscribe, () => folders.chosen);
	if (hold.kind !== "ready") {
		return null;
	}
	const { cells, sectors } = hold.held.data;
	const there = arranged(
		agents.filter((agent) => rows.has(agent.id)),
		cells,
		sectors,
	);
	/** Has the grid do something, opened first where it isn't on the page. */
	const ask = (what: Omit<Ask, "grid" | "at">) => {
		folders.ask({ grid: thing, ...what });
		links.open({ kind: "thing", workspace, thing });
	};
	// Below the grid's row, which stands as deep as its level's: one step a place under the sidebar's root.
	const depth = path.length - model.rootPath.length + 1;
	const agentAt = (at: number) => (agent: Agent) => (
		<AgentItem
			chosen={onPage && chosen?.grid === thing && chosen.ids.has(agent.id)}
			depth={at}
			grid={thing}
			key={agent.id}
			model={cards}
			row={sure(rows.get(agent.id))}
		/>
	);
	return (
		<div className={styles.folder} data-kurowire-folder-of={row.name}>
			<Below depth={depth}>
				{there.map(({ sector, cells: inIt, agents: loose }) => (
					<Group
						Icon={sector.kind === "core" ? HomeIcon : CallSplitIcon}
						add={mayEdit && sector.state === "ready" ? () => ask({ sector: sector.id, add: "agent" }) : undefined}
						count={loose.length + inIt.reduce((sum, cell) => sum + cell.agents.length, 0)}
						depth={depth}
						empty={loose.length + inIt.length === 0}
						hue={sector.hue}
						key={sector.id}
						name={sector.name}
						of={`${thing} sector ${sector.id}`}
						onOpen={() => ask({ sector: sector.id })}
					>
						{loose.map(agentAt(depth + IN))}
						{inIt.map(({ cell, agents: members }) => (
							<Group
								Icon={CellIcon}
								add={mayEdit ? () => ask({ sector: sector.id, cell: cell.id, add: "agent" }) : undefined}
								count={members.length}
								depth={depth + IN}
								empty={members.length === 0}
								hue={cell.hue}
								key={cell.id}
								name={cell.name}
								of={`${thing} cell ${cell.id}`}
								onOpen={() => ask({ cell: cell.id })}
							>
								{members.map(agentAt(depth + IN * 2))}
							</Group>
						))}
					</Group>
				))}
				{notes.length === 0 ? null : (
					<Group
						Icon={NotesIcon}
						add={mayEdit ? () => ask({ add: "note" }) : undefined}
						adds="note"
						count={notes.length}
						depth={depth}
						empty={false}
						hue="amber"
						name="Notes"
						of={`${thing} notes`}
					>
						{notes.map((note) => (
							<SideNavigation.Item data-kurowire-folder-item={note.thing} key={note.thing}>
								<RailRowView model={cards} row={note} />
							</SideNavigation.Item>
						))}
					</Group>
				)}
			</Below>
		</div>
	);
}

/**
 * The sidebar's model for the agents on `grid`: each row is Pi's for its session, but it has an agent's icon and leads
 * to its card on the grid; its session is in its menu.
 */
function onGrid(model: RailModel, grid: GridRow, operators: ReadonlySet<string>): RailModel {
	const isAgent = (row: RailRow) => row.kind === "workspace";
	return {
		...model,
		linkOf: (row) => model.linkOf(isAgent(row) ? grid : row),
		look: (row) => {
			const look = model.look(row);
			// A note's in the colour of its card.
			if (!isAgent(row)) {
				return { ...look, icon: { kind: "kind", component: NoteIcon } };
			}
			const component = operators.has(row.workspace) ? OperatorIcon : AgentIcon;
			return { ...look, lead: look.lead === "none" ? "icon" : "fold", icon: { kind: "kind", component } };
		},
		// It would load the session ahead, which isn't what the press opens.
		press: (row, preHold) => (isAgent(row) ? undefined : model.press(row, preHold)),
		menus: {
			...model.menus,
			menu: (row, levels) => {
				const menu = model.menus.menu(row, levels);
				if (menu.kind !== "ready" || !isAgent(row)) {
					return menu;
				}
				return {
					...menu,
					items: [
						{
							id: kurowirePlugin.id("open-session"),
							title: messages.message("openSession"),
							icon: OpenInNewIcon,
							danger: false,
							kind: "link",
							href: model.linkOf(row),
						},
						...menu.items.filter((item) => item.id !== SHOW_ON_GRID.id),
					],
				};
			},
		},
	};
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
		if (shown) {
			onReach();
		}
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

/** An agent's row, which shows its card on the grid; with its session's own things below while they show and it is open. */
const AgentItem = memo(function AgentItem({
	row,
	model,
	grid,
	chosen,
	depth,
}: {
	readonly row: SessionRow;
	readonly model: RailModel;
	readonly grid: ThingId;
	/** Whether its card is selected on the grid shown. */
	readonly chosen: boolean;
	readonly depth: number;
}) {
	const opening = model.state.useOpening(row.workspace);
	const onPress = (event: MouseEvent) => {
		const plain = event.button === 0 && !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey);
		// The row's link opens the grid; which card is told beside it, as it may be the grid's page already.
		if (plain && (event.target as Element).closest("a[data-coding-row]") !== null) {
			folders.ask({ grid, card: row.workspace });
		}
	};
	return (
		<SideNavigation.Item
			data-chosen={chosen ? "" : undefined}
			data-kurowire-folder-item={row.workspace}
			onClickCapture={onPress}
		>
			<div className={styles.agent}>
				<RailRowView model={model} row={row} />
			</div>
			{model.folds(row) && opening !== "folded" ? (
				<Below depth={depth + IN}>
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
	if (things.kind !== "ready") {
		return null;
	}
	const all = [...things.content, ...things.here.flatMap((group) => group.rows)];
	if (all.length === 0) {
		return (
			<SideNavigation.Item>
				<span className={styles.quiet}>No things</span>
			</SideNavigation.Item>
		);
	}
	return all.map((each) => (
		<SideNavigation.Item key={each.thing}>
			<RailRowView model={model} row={each} />
		</SideNavigation.Item>
	));
}

/** A sector, a cell or the notes: a line that opens it on the grid, its icon folding what is in it. */
function Group({
	of,
	name,
	Icon,
	hue,
	count,
	empty,
	depth,
	onOpen,
	add,
	adds = "agent",
	children,
}: {
	/** What its fold is kept by. */
	readonly of: string;
	readonly name: string;
	readonly Icon: ComponentType;
	readonly hue?: string;
	readonly count: number;
	/** Whether there is nothing to fold. */
	readonly empty: boolean;
	readonly depth: number;
	/** Left out: a press folds it. */
	readonly onOpen?: () => void;
	readonly add: (() => void) | undefined;
	readonly adds?: "agent" | "note";
	readonly children: ReactNode;
}) {
	const [folded, setFolded] = usePageSlot(Folded, of);
	return (
		<SideNavigation.Item data-kurowire-folder-group={name}>
			<div className={styles.group} data-hue={hue}>
				<span className={styles.lead}>
					{empty ? (
						<Icon />
					) : (
						<FoldButton Icon={Icon} name={name} onFold={(open) => setFolded(!open)} open={!folded} />
					)}
				</span>
				<button className={styles.name} onClick={onOpen ?? (() => setFolded(!folded))} title={name} type="button">
					{name}
				</button>
				<span className={styles.groupEnd}>
					<span className={styles.count}>{count}</span>
					{add === undefined ? null : (
						<button
							aria-label={`New ${adds} in ${name}`}
							className={styles.add}
							data-kurowire-add-in={name}
							onClick={add}
							title={`New ${adds} in ${name}`}
							type="button"
						>
							<AddIcon />
						</button>
					)}
				</span>
			</div>
			{folded || empty ? null : <Below depth={depth + IN}>{children}</Below>}
		</SideNavigation.Item>
	);
}

const idOf = (row: RailRow): string => (row.kind === "workspace" ? row.workspace : row.thing);

/** Opens the grid an agent or a note is on, with its card in view: where a press on its row opens itself. */
const SHOW_ON_GRID: RailAction = {
	id: kurowirePlugin.id("show-on-grid"),
	title: messages.message("showOnGrid"),
	// After Open in.
	order: 12,
	icon: LanIcon,
	appliesTo: (row) => folders.cardOf(idOf(row)) !== undefined,
	run: async (row, _ctx, links) => {
		const on = folders.cardOf(idOf(row));
		if (on === undefined) {
			return;
		}
		folders.ask({ grid: on.grid.thing, card: on.card });
		links.open({ kind: "thing", workspace: on.grid.workspace, thing: on.grid.thing });
	},
};

export const RAIL_ROWS: readonly CodingRailRow[] = [{ kind: GridKind.name, icon: GridIcon, line: GridEnd }];
export const RAIL_ACTIONS: readonly RailAction[] = [SHOW_ON_GRID];
export const RAIL_SECTIONS: readonly CodingRailSection[] = [
	// In the header, where a section stands with no box around it: it draws nothing there.
	{ slot: "header", part: kurowirePlugin.id("folders"), order: 99, component: Folders },
];
