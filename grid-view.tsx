// The grid: the sectors at its side, the shown sector's cards on an endless stage, the controls floating over it. This
// file holds what the person does with the pointer and the keys, and turns it into calls; what is drawn is in the files
// it places. A gesture paints through the stores and reaches the server once, at its end.

import { ContextMenu, Tooltip } from "@earendil-works/elanor-react";
import { BACKGROUND_CONTEXT, PI_WORKSPACE, type SessionId, uuidv7, withTicks } from "@earendil-works/pi-roam/v1";
import { AgentConversation, ROOT_MAIN, type SessionSummary } from "@earendil-works/pi-roam/v1/sessions";
import {
	HostedView,
	type ThingViewProps,
	useCommand,
	useHost,
	useThing,
	useThings,
	useWorkspace,
} from "@earendil-works/pi-roam/v1/web";
import { SessionFrame } from "@earendil-works/pi-roam/v1/web/coding";
import { useSessionModels } from "@earendil-works/pi-roam/v1/web/providers";
import {
	memo,
	type PointerEvent,
	useCallback,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
	useSyncExternalStore,
} from "react";
import { Activity } from "./activity.tsx";
import { awayIn, CARD, cellBox, crewsOf, membersOf, notesOf, UNIT } from "./board.ts";
import { AgentCard, PinCard } from "./cards.tsx";
import {
	collapse,
	collapseAll,
	foldCrews,
	foldedCrews,
	isCollapsed,
	readCell,
	readIn,
	SMALL,
	useAllCollapsed,
	useCollapses,
} from "./collapsed.ts";
import { COMMANDS } from "./commands.ts";
import { CORE, type GitState, type GridKind, LibraryKind, type NoteScope, type Role } from "./contract.ts";
import { Dialogs, worded } from "./dialogs.tsx";
import { Dock, SectorBar, TopControls, ZoomControls } from "./dock.tsx";
import {
	type Box,
	between,
	centreOf,
	fitted,
	type Guide,
	inside,
	overlapping,
	type Placed,
	type Point,
	type Side,
	snapped,
	tidied,
	toGrid,
	toShow,
} from "./geometry.ts";
import { Turns } from "./glimpses.ts";
import { keyOf } from "./kept.ts";
import { PROTOCOLS, ROLES } from "./library.ts";
import { Links } from "./links.tsx";
import { setNeon, useNeon } from "./look.ts";
import "./neon.module.css";
import { CellCard, type CellView } from "./cells.tsx";
import { folders } from "./folders.ts";
import styles from "./kurowire.module.css";
import {
	type Acts,
	type Data,
	type Dialog,
	doing,
	type Edit,
	type Grab,
	type Kurowire,
	KurowireContext,
	type Read,
	type Still,
	StillContext,
	type Tool,
} from "./kurowire.ts";
import { AgentItems, CellItems, GridItems, KeyItem, LinkItems, PinItems } from "./menus.tsx";
import { twiceOn, usePresses } from "./press.ts";
import { Rail } from "./rail.tsx";
import { elbow, routeOf } from "./routing.ts";
import {
	BoxStore,
	CameraStore,
	GlimpseStore,
	INSETS,
	LiveStore,
	NowStore,
	type Activity as Run,
	StatusStore,
	type Step,
	UndoStack,
	useCamera,
} from "./stores.ts";
import { sure } from "./sure.ts";
import { Welcome } from "./welcome.tsx";
import { focused, useWriting } from "./writing.ts";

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

const SMALLEST = { w: 300, h: 220 };
/** What the conversation of an agent opened in its cell takes beside the rows. */
const READER = { w: 440, h: 560 };
/** How near an edge aligns, in screen pixels. */
const SNAP = 7;
/** How far a press moves before it is a drag. */
const SLACK = 4;

type Gesture =
	| { readonly kind: "pan"; last: Point }
	| { readonly kind: "marquee"; readonly from: Point; readonly before: ReadonlySet<string> }
	| {
			readonly kind: "move";
			readonly from: Point;
			readonly boxes: readonly Placed[];
			readonly others: readonly Placed[];
			readonly press: string;
			moved: boolean;
	  }
	| { readonly kind: "size"; readonly from: Point; readonly box: Placed; moved: boolean }
	/** An agent's row on its way out of its cell. */
	| { readonly kind: "pull"; readonly id: SessionId; readonly from: Point; moved: boolean }
	| {
			readonly kind: "link";
			readonly id: string;
			readonly side: Side;
			readonly sector: string;
			hold?: ReturnType<typeof setTimeout>;
			held?: string;
	  };

interface Toast {
	readonly id: number;
	readonly text: string;
	readonly undo?: () => void;
	readonly act?: string;
	readonly bad?: boolean;
}

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
export function GridScreen({ workspace, thing, held }: ThingViewProps<typeof GridKind, typeof GRID_READ>) {
	const data: Data = held.data;
	const edit = held.can.edit;
	const read = held.can.read;
	const host = useHost();
	const [boxes] = useState(() => new BoxStore());
	const [camera] = useState(() => new CameraStore());
	const [statuses] = useState(() => new StatusStore());
	const [live] = useState(() => new LiveStore(() => camera.moving));
	const [glimpses] = useState(() => new GlimpseStore());
	const [turns] = useState(() => new Turns());
	const [history] = useState(() => new UndoStack());
	const [sector, setSector] = useState(() => lastSector(thing) ?? CORE);
	const [selected, setSelected] = useState<ReadonlySet<string>>(NONE);
	const [tool, setTool] = useState<Tool>("select");
	const [dialog, setDialog] = useState<Dialog>();
	const [focused, setFocused] = useState<string>();
	const [picked, setPicked] = useState<string>();
	const [activity, setActivity] = useState(false);
	const [folded, setFolded] = useState(railFolded);
	const [toasts, setToasts] = useState<readonly Toast[]>([]);
	const stage = useRef<HTMLDivElement>(null);
	const world = useRef<HTMLDivElement>(null);
	const gesture = useRef<Gesture>(undefined);
	/** What the person last pressed or typed in: a field focused without that did it itself. */
	const intent = useRef<Intent>(NO_INTENT);
	const root = useRef<HTMLDivElement>(null);
	// What a drag shows: the guides it aligned with, the marquee, the link being drawn, what it is over.
	const [guides, setGuides] = useState<readonly Guide[]>([]);
	const [marquee, setMarquee] = useState<Box>();
	const [loose, setLoose] = useState<{ readonly path: string; readonly target: string | undefined }>();
	const [overCell, setOverCell] = useState<string>();
	const [overSector, setOverSector] = useState<string>();
	const [pulled, setPulled] = useState<{ readonly name: string; readonly at: Point }>();
	const [hinting, setHinting] = useState<string>();
	const [panning, setPanning] = useState(false);
	const [menuAt, setMenuAt] = useState<{ readonly on: string; readonly id: string; readonly at: Point }>({
		on: "grid",
		id: "",
		at: { x: 0, y: 0 },
	});

	const shownSector = data.sectors.some((each) => each.id === sector) ? sector : CORE;
	const collapses = useCollapses();
	const { agents, cells, links } = data;
	const crews = useMemo(() => crewsOf({ agents, cells, links }), [agents, cells, links]);
	/** Who is folded away behind an operator. */
	// biome-ignore lint/correctness/useExhaustiveDependencies: `collapses` stands for whose crews are folded.
	const away = useMemo(() => awayIn({ agents, cells, links }, foldedCrews()), [agents, cells, links, collapses]);
	/** What a press on the fold button pointed at would put away too. */
	const hinted = useMemo((): ReadonlySet<string> => {
		if (hinting === undefined) {
			return NONE;
		}
		const next = awayIn({ agents, cells, links }, [...foldedCrews(), hinting]);
		return new Set([...next].filter((id) => !away.has(id)));
	}, [hinting, agents, cells, links, away]);
	/** What has a card of its own here: an agent in a cell is a row of the cell's. */
	const here = useMemo(
		() =>
			[...agents.filter((agent) => agent.cell === null), ...data.pins].filter(
				(each) => each.sector === shownSector && !away.has(each.id),
			),
		[agents, data.pins, shownSector, away],
	);
	const cellsHere = useMemo(() => {
		const board = { agents, pins: data.pins, cells, links };
		return cells
			.filter((cell) => cell.sector === shownSector && !away.has(cell.id))
			.map((cell): CellView => ({ cell, members: membersOf(board, cell.id), notes: notesOf(board, cell.id) }));
	}, [agents, data.pins, cells, links, shownSector, away]);
	const allCollapsed = useAllCollapsed();
	/** The boxes on the grid: each card as this person has it. */
	// biome-ignore lint/correctness/useExhaustiveDependencies: `collapses` stands for what is collapsed, and read in a cell.
	const drawn = useMemo((): readonly Placed[] => {
		const board = { agents, pins: data.pins, cells, links };
		return [
			...here.map((each) => {
				const kind = "thing" in each ? "pin" : "agent";
				return isCollapsed({ id: each.id, kind }) ? { ...each, ...SMALL[kind] } : each;
			}),
			...cellsHere.map(({ cell, members }) => {
				const box = { id: cell.id, ...cellBox(board, cell) };
				const reads = readIn(cell.id);
				return members.some(({ id }) => id === reads)
					? { ...box, w: box.w + READER.w, h: Math.max(box.h, READER.h) }
					: box;
			}),
		];
	}, [here, cellsHere, collapses, agents, data.pins, cells, links]);
	// Before the paint: a card is never drawn where the grid no longer has it.
	useLayoutEffect(() => boxes.base(drawn), [boxes, drawn]);
	const [nowOn] = useState(() => new NowStore<Still["now"]["value"]>({ data, selected, crews, hinted, away }));
	useLayoutEffect(
		() => nowOn.set({ data, selected, crews, hinted, away }),
		[nowOn, data, selected, crews, hinted, away],
	);
	const offered = useSessionModels(workspace, "new");
	const models = offered.kind === "ready" ? offered.rows : undefined;

	const library = useLibrary();
	const roles = library.roles;
	const protocols = library.protocols;

	// What every handler reads as it is when it runs, so `acts` stays one object for the grid's life.
	const now = { data, edit, read, sector: shownSector, selected, focused, here, host, crews };
	const latest = useRef(now);
	latest.current = now;

	const say = useCallback((text: string, undo?: () => void, bad?: boolean, act = "Undo") => {
		const id = Date.now() + Math.random();
		setToasts((all) => [
			...all.slice(-2),
			{ id, text, ...(undo === undefined ? {} : { undo, act }), ...(bad === true ? { bad } : {}) },
		]);
		setTimeout(
			() => setToasts((all) => all.filter((toast) => toast.id !== id)),
			undo === undefined && bad !== true ? 3200 : 8000,
		);
	}, []);

	const git = useGit(read, statuses, data);

	const fit = useCallback(
		(ids?: readonly string[], glide = true) => {
			const all = boxes.all().filter((box) => ids === undefined || ids.includes(box.id));
			if (all.length === 0) {
				return;
			}
			const { width, height } = camera.size;
			// Clear of the map in the corner: beside it or above it, whichever shows the cards larger.
			const beside = fitted(all, width, height, { ...INSETS, right: 230 });
			const above = fitted(all, width, height, { ...INSETS, bottom: 190 });
			const to = beside.zoom >= above.zoom ? beside : above;
			if (glide) {
				camera.glide(to);
			} else {
				camera.jump(to);
			}
		},
		[boxes, camera],
	);

	const undoRef = useRef<() => Promise<void>>(async () => undefined);
	const tidyRef = useRef<() => Promise<void>>(async () => undefined);
	const leaveRef = useRef<(agents: readonly Data["agents"][number][]) => Promise<void>>(async () => undefined);
	// biome-ignore lint/correctness/useExhaustiveDependencies: every handler reads `latest`; what is listed never changes.
	const acts = useMemo((): Acts => {
		const run = async (call: (edit: Edit, context: typeof BACKGROUND_CONTEXT) => Promise<unknown>, done?: string) => {
			const { edit: may } = latest.current;
			if (may === undefined) {
				return false;
			}
			try {
				await call(may, BACKGROUND_CONTEXT);
				if (done !== undefined) {
					say(done);
				}
				return true;
			} catch (error) {
				say(worded(error instanceof Error ? error.message : String(error)), undefined, true);
				return false;
			}
		};
		/** Does `step`, and keeps it to take back. */
		const step = (label: string, doIt: () => Promise<boolean>, undo: () => Promise<unknown>) =>
			history.do({ label, undo, redo: doIt } satisfies Step);
		const show = (to: string, at?: string) => {
			const { sector: from } = latest.current;
			setFocused(undefined);
			if (to !== from) {
				setSector(to);
			}
			if (at === undefined) {
				return;
			}
			// Folded away, it comes back with those it is folded with.
			const over = foldedCrews().filter((id) => latest.current.crews.get(id)?.includes(at) === true);
			if (over.length > 0) {
				foldCrews(over, false);
			}
			// One in a cell is read there.
			const inside = latest.current.data.agents.find((agent) => agent.id === at)?.cell ?? undefined;
			if (inside !== undefined) {
				readCell(inside, at);
			}
			setSelected(new Set([at]));
			// Once its cards are there: a new one arrives with the grid's next state.
			let tries = 0;
			// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
			const look = () => {
				// No size yet: the grid itself is only being opened.
				const cell = latest.current.data.agents.find((agent) => agent.id === at)?.cell ?? undefined;
				if (cell !== undefined && readIn(cell) !== at) {
					readCell(cell, at);
				}
				const box = latest.current.sector === to && camera.size.width > 0 ? boxes.of(cell ?? at) : undefined;
				if (box === undefined) {
					if (tries++ < PATIENCE) {
						requestAnimationFrame(look);
					}
					return;
				}
				const { width, height } = camera.size;
				const view = camera.view();
				const zoom = Math.min(1, Math.max(camera.value.zoom, 0.7));
				const seen =
					box.x >= view.x &&
					box.y >= view.y &&
					box.x + box.w <= view.x + view.w &&
					box.y + box.h <= view.y + view.h;
				if (seen && camera.value.zoom >= 0.7) {
					return;
				}
				const middle = centreOf(box);
				camera.glide({ x: middle.x - width / 2 / zoom, y: middle.y - height / 2 / zoom, zoom });
			};
			requestAnimationFrame(look);
		};
		/** Opened, `ids` may reach over their neighbours: says so, with the way out. */
		const opened = (ids: (id: string) => boolean) =>
			requestAnimationFrame(() =>
				requestAnimationFrame(() => {
					const all = boxes.all();
					const over = all.some(
						(box) => ids(box.id) && all.some((other) => other.id !== box.id && overlapping(box, other)),
					);
					if (over && latest.current.edit !== undefined) {
						say("Cards lie over each other now", () => void tidyRef.current(), false, "Tidy up");
					}
				}),
			);
		return {
			collapse: (ids, collapsed) => {
				const { data: all } = latest.current;
				// A cell is small as it is: what goes is the conversation read in it.
				for (const cell of all.cells) {
					if (collapsed && (ids.includes(cell.id) || ids.includes(readIn(cell.id) ?? ""))) {
						readCell(cell.id, undefined);
					}
				}
				const which = [
					...all.agents
						.filter(({ id, cell }) => cell === null && ids.includes(id))
						.map(({ id }) => ({ id, kind: "agent" as const })),
					...all.pins.filter(({ id }) => ids.includes(id)).map(({ id }) => ({ id, kind: "pin" as const })),
				];
				collapse(which, collapsed);
				// Opened to be read: none of them takes the caret as it comes.
				intent.current = NO_INTENT;
				// The caret may have been in what is gone now.
				if (collapsed) {
					stage.current?.focus({ preventScroll: true });
				} else {
					opened((id) => ids.includes(id));
				}
			},
			collapseAll: (collapsed) => {
				collapseAll(collapsed);
				intent.current = NO_INTENT;
				if (!collapsed) {
					opened(() => true);
				}
			},
			foldCrew: (operator, folded) => {
				foldCrews([operator], folded);
				const crew = latest.current.crews.get(operator) ?? [];
				setSelected((before) => {
					const left = [...before].filter((id) => !folded || !crew.includes(id));
					return left.length === before.size ? before : new Set(left);
				});
				setHinting(undefined);
				if (!folded) {
					opened((id) => crew.includes(id));
				}
			},
			hint: setHinting,
			read: (cell, agent) => {
				readCell(cell, agent);
				// Opened to be read: it doesn't take the caret as it comes.
				intent.current = NO_INTENT;
				if (agent === undefined) {
					return;
				}
				// The conversation opens beside the rows: at the edge of the window the view goes along, as far as it must.
				requestAnimationFrame(() => {
					const box = boxes.of(cell);
					if (box === undefined) {
						return;
					}
					const { x, y, zoom } = camera.value;
					const by = toShow(box, camera.view(), zoom, INSETS);
					if (by.x !== 0 || by.y !== 0) {
						camera.glide({ x: x + by.x, y: y + by.y, zoom });
					}
				});
			},
			run: (call, done) => run(call as Parameters<typeof run>[0], done),
			say: (text, undo, act) => say(text, undo, false, act),
			open: setDialog,
			focus: setFocused,
			look: git.look,
			// Two frames on: the grid's new state is drawn by then.
			fit: () => requestAnimationFrame(() => requestAnimationFrame(() => fit())),
			show,
			select: (ids, add) => {
				setPicked(undefined);
				setSelected((before) => {
					if (add !== true) {
						return new Set(ids);
					}
					const next = new Set(before);
					for (const id of ids) {
						if (!next.delete(id)) {
							next.add(id);
						}
					}
					return next;
				});
			},
			grab: (grab, event) => start(grab, event),
			remove: (ids, archive = true) => {
				const { data: all } = latest.current;
				const cells = all.cells.filter((cell) => ids.includes(cell.id));
				// A cell goes with who is in it.
				const agents = all.agents.filter(
					(agent) => ids.includes(agent.id) || cells.some((cell) => cell.id === agent.cell),
				);
				const pins = all.pins.filter((pin) => ids.includes(pin.id));
				if (agents.length + pins.length + cells.length === 0) {
					return;
				}
				const gone = [...agents, ...pins, ...cells].map(({ id }) => id as string);
				const links = all.links.filter((link) => gone.includes(link.a) || gone.includes(link.b));
				const cards =
					pins.length + cells.length + agents.filter(({ cell }) => !cells.some(({ id }) => id === cell)).length;
				const what = cards === 1 ? (cells[0]?.name ?? agents[0]?.name ?? sure(pins[0]).name) : `${cards} cards`;
				const back = () =>
					run((may, ctx) =>
						may.putBack(
							{
								agents: [...agents],
								pins: [...pins],
								links: [...links],
								cells: cells.map((cell) => ({ cell, members: [] })),
							},
							ctx,
						),
					);
				void step(
					`Remove ${what}`,
					() =>
						run(async (may, ctx) => {
							await may.remove({ ids: gone, archive }, ctx);
							for (const cell of cells) {
								await may.dissolveCell({ id: cell.id }, ctx);
							}
						}),
					back,
				).then((done) => {
					if (!done) {
						return;
					}
					setSelected(NONE);
					say(`${what} removed`, () => void undoRef.current());
				});
			},
			link: (a, b) =>
				void step(
					"Uplink",
					() => run((may, ctx) => may.link({ a, b }, ctx)),
					() => run((may, ctx) => may.unlink({ a, b }, ctx)),
				),
			unlink: (a, b) =>
				void step(
					"Cut uplink",
					() => run((may, ctx) => may.unlink({ a, b }, ctx)),
					() => run((may, ctx) => may.link({ a, b }, ctx)),
				),
			scope: (id, to, leave = false) => {
				const pin = latest.current.data.pins.find((each) => each.id === id);
				if (pin === undefined || pin.scope === to) {
					return;
				}
				const { scope: from, name } = pin;
				let others = 0;
				const put = (scope: NoteScope, gone: boolean) =>
					run(async (may, ctx) => {
						({ others } = await may.setScope({ id, scope, leave: gone }, ctx));
					}).then((done) => done && others === 0);
				void step(
					"Change who sees it",
					() => put(to, leave),
					// Taken back, it leaves the grids it was put on meanwhile.
					() => put(from, true),
				).then((done) => {
					if (others > 0) {
						setDialog({ kind: "scope", id, scope: to, others });
					} else if (done) {
						say(seenBy(name, to), () => void undoRef.current());
					}
				});
			},
			move: (ids, to) => {
				const { data: all } = latest.current;
				const from = all.agents.find((agent) => agent.id === ids[0])?.sector ?? CORE;
				const name = all.sectors.find((each) => each.id === to)?.name ?? "the sector";
				void step(
					"Move to sector",
					() => run((may, ctx) => may.moveAgents({ ids: [...ids], sector: to }, ctx)),
					() => run((may, ctx) => may.moveAgents({ ids: [...ids], sector: from }, ctx)),
				).then((done) => {
					if (done) {
						say(
							`${ids.length === 1 ? "Moved" : `${ids.length} agents moved`} to ${name}`,
							() => show(to, ids[0]),
							false,
							"Show",
						);
					}
				});
			},
			cell: (ids) => {
				if (ids.length === 0) {
					return;
				}
				const { data: all } = latest.current;
				const were = boxes.all().filter((box) => ids.includes(box.id as SessionId));
				let made: string | undefined;
				void step(
					"Group into a cell",
					() =>
						run(async (may, ctx) => {
							({ id: made } = await may.makeCell(
								{ name: freeCell(all.cells), members: [...ids], hue: hueOf(all.cells) },
								ctx,
							));
						}),
					() =>
						run(async (may, ctx) => {
							await may.dissolveCell({ id: sure(made) }, ctx);
							await may.place({ boxes: were.map(({ id, x, y }) => ({ id, x, y })) }, ctx);
						}),
				).then((done) => {
					if (done && made !== undefined) {
						setSelected(new Set([made]));
					}
				});
			},
			ungroup: (id) => {
				const { data: all } = latest.current;
				const cell = all.cells.find((each) => each.id === id);
				if (cell === undefined) {
					return;
				}
				const members = all.agents.filter((agent) => agent.cell === id).map((agent) => agent.id);
				const links = all.links.filter(({ a, b }) => a === id || b === id);
				void step(
					"Dissolve the cell",
					() => run((may, ctx) => may.dissolveCell({ id }, ctx)),
					() =>
						run((may, ctx) =>
							may.putBack({ agents: [], pins: [], links: [...links], cells: [{ cell, members }] }, ctx),
						),
				);
			},
			letOut: (ids) => void leaveRef.current(latest.current.data.agents.filter(({ id }) => ids.includes(id))),
			stop: (ids) =>
				void run(
					(may, ctx) => may.stop({ ids: [...ids] }, ctx),
					ids.length === 1 ? "Stopped" : `${ids.length} agents stopped`,
				),
			write: (id) => {
				const { data: all } = latest.current;
				const cell = all.cells.find((each) => each.id === id);
				if (cell !== undefined) {
					const ids = all.agents.filter((agent) => agent.cell === id).map((agent) => agent.id);
					if (ids.length > 0) {
						setDialog({ kind: "write", ids, cell: id });
					}
					return;
				}
				const inside = all.agents.some((agent) => agent.id === id && agent.cell !== null);
				// A collapsed card has nothing to write in: its session opens large.
				if (!inside && isCollapsed({ id, kind: "agent" })) {
					return setFocused(id);
				}
				show(latest.current.sector, id);
				// Its conversation may only now be loaded; a press meanwhile says the person went on to something else.
				const asked = performance.now();
				intent.current = { at: asked, card: id };
				const look = () => {
					if (intent.current.at > asked || performance.now() - asked > 6000) {
						return;
					}
					const field = document.querySelector<HTMLElement>(
						`[data-kurowire-card="${CSS.escape(id)}"] [data-composer-field] [contenteditable]`,
					);
					// From far away it is there, but takes no focus until its card is near.
					field?.focus({ preventScroll: true });
					if (field?.contains(document.activeElement) !== true) {
						requestAnimationFrame(look);
					}
				};
				look();
			},
		};
	}, [say, boxes, camera, history]);

	const undoing = async (way: "undo" | "redo") => {
		const label = await history[way]();
		say(label === undefined ? `Nothing to ${way}` : `${way === "undo" ? "Undone" : "Done again"}: ${label}`);
	};
	undoRef.current = () => undoing("undo");

	const pointAt = (event: { clientX: number; clientY: number }): Point => {
		const view = sure(stage.current).getBoundingClientRect();
		return toGrid(camera.value, { x: event.clientX - view.left, y: event.clientY - view.top });
	};
	const sectorUnder = (event: { clientX: number; clientY: number }) =>
		document
			.elementsFromPoint(event.clientX, event.clientY)
			.map((element) => element.closest<HTMLElement>("[data-kurowire-to-sector]")?.dataset.kurowireToSector)
			.find((id) => id !== undefined);

	/** A press on a card, a cell or a port. */
	// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
	function start(grab: Grab, event: PointerEvent): void {
		const { edit: may, selected: chosen, sector: on } = latest.current;
		if (event.button !== 0 || tool === "hand") {
			return;
		}
		event.stopPropagation();
		if (may === undefined) {
			return;
		}
		event.preventDefault();
		(document.activeElement as HTMLElement | null)?.blur?.();
		stage.current?.focus({ preventScroll: true });
		// The keys are the grid's now: a conversation that is there only after the press doesn't take them for its field.
		if (grab.kind !== "pull") {
			intent.current = NO_INTENT;
		}
		// Held by what was pressed, so a click or a double click is still that one's. A link may go on in another sector,
		// where its own card isn't drawn: the grid holds that.
		(grab.kind === "link" ? sure(stage.current) : (event.target as Element)).setPointerCapture(event.pointerId);
		const from = pointAt(event);
		switch (grab.kind) {
			case "link":
				gesture.current = { kind: "link", id: grab.id, side: grab.side, sector: on };
				return;
			case "size":
				gesture.current = { kind: "size", from, box: sure(boxes.of(grab.id)), moved: false };
				return;
			case "pull":
				if (event.shiftKey) {
					acts.select([grab.id], true);
				} else {
					gesture.current = { kind: "pull", id: grab.id, from, moved: false };
				}
				return;
			case "move": {
				if (event.shiftKey) {
					acts.select([grab.id], true);
					return;
				}
				const ids = chosen.has(grab.id) ? [...chosen] : [grab.id];
				if (!chosen.has(grab.id)) {
					setSelected(new Set(ids));
				}
				const moving = boxes.all().filter((box) => ids.includes(box.id));
				const others = boxes.all().filter((box) => !ids.includes(box.id));
				gesture.current = { kind: "move", from, boxes: moving, others, press: grab.id, moved: false };
			}
		}
	}

	const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
		const target = event.target as Element;
		if (!lands(event)) {
			return;
		}
		const hand = tool === "hand" || event.button === 1 || spaceHeld.current;
		if (
			event.button > 1 ||
			(!hand && target.closest("[data-kurowire-solid], [data-kurowire-card], [data-kurowire-cell]") !== null)
		) {
			return;
		}
		event.preventDefault();
		(document.activeElement as HTMLElement | null)?.blur?.();
		stage.current?.focus({ preventScroll: true });
		stage.current?.setPointerCapture(event.pointerId);
		setPicked(undefined);
		if (hand) {
			gesture.current = { kind: "pan", last: { x: event.clientX, y: event.clientY } };
			setPanning(true);
			return;
		}
		const before = event.shiftKey ? selected : NONE;
		if (!event.shiftKey) {
			setSelected(NONE);
		}
		gesture.current = { kind: "marquee", from: pointAt(event), before };
	};

	// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
	const onPointerMove = (event: PointerEvent) => {
		const doingNow = gesture.current;
		if (doingNow === undefined) {
			return;
		}
		if (doingNow.kind === "pan") {
			camera.panBy(event.clientX - doingNow.last.x, event.clientY - doingNow.last.y);
			doingNow.last = { x: event.clientX, y: event.clientY };
			return;
		}
		const at = pointAt(event);
		if (doingNow.kind === "marquee") {
			const box = between(doingNow.from, at);
			setMarquee(box);
			const hit = boxes
				.all()
				.filter((each) => overlapping(each, box))
				.map((each) => each.id);
			setSelected(new Set([...doingNow.before, ...hit]));
			return;
		}
		const { zoom } = camera.value;
		if (doingNow.kind === "link") {
			const onRow = sectorUnder(event);
			if (onRow !== doingNow.held) {
				clearTimeout(doingNow.hold);
				doingNow.held = onRow;
				setOverSector(onRow);
				// Held over another sector, the link goes on there.
				if (onRow !== undefined && onRow !== latest.current.sector) {
					doingNow.hold = setTimeout(() => setSector(onRow), 450);
				}
			}
			const target = endAt(at, doingNow.id);
			const source = latest.current.sector === doingNow.sector ? endBox(doingNow.id) : undefined;
			const view = camera.view();
			// From another sector, it comes in from the side.
			const from =
				source === undefined
					? { side: "right" as const, at: { x: view.x, y: view.y + view.h / 2 } }
					: { side: doingNow.side, at: portOf(source, doingNow.side) };
			const to = target === undefined ? undefined : endBox(target);
			const side = to === undefined ? OPPOSITE[from.side] : nearestSide(to, from.at);
			setLoose({
				path: routeOf("loose", elbow(from, { side, at: to === undefined ? at : portOf(to, side) })).path,
				target,
			});
			return;
		}
		const [dx, dy] = [at.x - doingNow.from.x, at.y - doingNow.from.y];
		if (!doingNow.moved && Math.hypot(dx, dy) * zoom < SLACK) {
			return;
		}
		doingNow.moved = true;
		if (doingNow.kind === "pull") {
			const agent = latest.current.data.agents.find(({ id }) => id === doingNow.id);
			if (agent === undefined) {
				return;
			}
			const row = sectorUnder(event);
			setPulled({ name: agent.name, at });
			setOverSector(row !== latest.current.sector ? row : undefined);
			setOverCell(row === undefined ? cellUnder(at, new Set([agent.id])) : undefined);
			return;
		}
		if (doingNow.kind === "size") {
			const { box } = doingNow;
			const free = event.altKey;
			const round = (value: number) => (free ? Math.round(value) : Math.round(value / UNIT) * UNIT);
			boxes.drag([
				{ ...box, w: Math.max(SMALLEST.w, round(box.w + dx)), h: Math.max(SMALLEST.h, round(box.h + dy)) },
			]);
			return;
		}
		const bounds = boundsOfAll(doingNow.boxes);
		const free = { ...bounds, x: bounds.x + dx, y: bounds.y + dy };
		// Alt moves freely.
		const near = event.altKey
			? NO_SNAP
			: snapped(
					free,
					doingNow.others.filter((box) => overlapping(box, camera.view())),
					UNIT,
					SNAP / zoom,
				);
		setGuides(near.guides);
		boxes.drag(
			doingNow.boxes.map((box) => ({
				...box,
				x: Math.round(box.x + dx + near.dx),
				y: Math.round(box.y + dy + near.dy),
			})),
		);
		const moving = new Set(doingNow.boxes.map((box) => box.id));
		const row = sectorUnder(event);
		const agentsOnly = [...moving].every((id) => latest.current.data.agents.some((agent) => agent.id === id));
		setOverSector(agentsOnly && row !== latest.current.sector ? row : undefined);
		setOverCell(row === undefined ? cellUnder(at, moving) : undefined);
	};

	// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
	const onPointerUp = (event: PointerEvent) => {
		const was = gesture.current;
		gesture.current = undefined;
		setPanning(false);
		setMarquee(undefined);
		setGuides([]);
		setLoose(undefined);
		setOverCell(undefined);
		setOverSector(undefined);
		setPulled(undefined);
		if (was === undefined || was.kind === "pan" || was.kind === "marquee") {
			return;
		}
		if (was.kind === "link") {
			clearTimeout(was.hold);
			const at = pointAt(event);
			const target = endAt(at, was.id);
			const row = sectorUnder(event);
			if (target !== undefined) {
				acts.link(was.id, target);
			}
			// Let go over the empty grid: something new, linked.
			else if (
				row === undefined &&
				Math.hypot(
					at.x - portOf(endBox(was.id) ?? EMPTY_BOX, was.side).x,
					at.y - portOf(endBox(was.id) ?? EMPTY_BOX, was.side).y,
				) > 60
			) {
				setDialog({
					kind: "agent",
					at: { x: Math.round(at.x / UNIT) * UNIT, y: Math.round((at.y - 60) / UNIT) * UNIT },
					linkTo: was.id,
				});
			}
			return;
		}
		if (was.kind === "pull") {
			if (!was.moved) {
				return;
			}
			// What it is let go of is no press on its row.
			const swallow = (click: MouseEvent) => click.stopPropagation();
			window.addEventListener("click", swallow, { capture: true, once: true });
			setTimeout(() => window.removeEventListener("click", swallow, { capture: true }));
			const agent = data.agents.find(({ id }) => id === was.id);
			if (agent === undefined) {
				return;
			}
			const row = sectorUnder(event);
			if (row !== undefined) {
				if (row !== shownSector) {
					acts.move([agent.id], row);
				}
				return;
			}
			const at = pointAt(event);
			const into = cellUnder(at, new Set([agent.id]));
			if (into === undefined) {
				void leave([agent], { x: Math.round((at.x - 60) / UNIT) * UNIT, y: Math.round((at.y - 20) / UNIT) * UNIT });
			} else if (into !== agent.cell) {
				void join([agent], into);
			}
			return;
		}
		if (!was.moved) {
			// A press without a move on one of several selects it alone.
			if (was.kind === "move" && selected.size > 1 && selected.has(was.press)) {
				setSelected(new Set([was.press]));
			}
			boxes.drop();
			return;
		}
		const placed = (was.kind === "size" ? [was.box] : was.boxes).map((box) => boxes.of(box.id) ?? box);
		const before = was.kind === "size" ? [was.box] : was.boxes;
		if (was.kind === "move") {
			const row = sectorUnder(event);
			const agents = placed
				.map((box) => box.id)
				.filter((id) => data.agents.some((agent) => agent.id === id)) as SessionId[];
			if (row !== undefined && row !== shownSector && agents.length === placed.length) {
				boxes.drop();
				acts.move(agents, row);
				return;
			}
			const moving = new Set(placed.map((box) => box.id));
			const into = row === undefined ? cellUnder(pointAt(event), moving) : undefined;
			if (into === undefined) {
				void place(placed, before, "Move");
			} else {
				// Dropped on a cell: agents join it. An operator leads it and a note is given to it, each from where it was.
				boxes.drop();
				const chosen = data.agents.filter(({ id }) => moving.has(id));
				const joins = chosen.filter(({ operator }) => !operator);
				if (joins.length > 0) {
					void join(joins, into);
				}
				for (const id of moving) {
					if (!joins.some((agent) => agent.id === id)) {
						give(id, into);
					}
				}
			}
			return;
		}
		void place(placed, before, "Resize");
	};

	const onPointerCancel = () => {
		const was = gesture.current;
		gesture.current = undefined;
		if (was?.kind === "link") {
			clearTimeout(was.hold);
		}
		setPanning(false);
		setMarquee(undefined);
		setGuides([]);
		setLoose(undefined);
		setOverCell(undefined);
		setOverSector(undefined);
		setPulled(undefined);
		boxes.drop();
	};

	/** Puts cards where they were dragged, for good; shown there meanwhile. */
	const place = async (to: readonly Placed[], from: readonly Placed[], label: "Move" | "Resize" | "Tidy up") => {
		// Its size goes along only where that is what changed: a collapsed card keeps the one it opens at.
		const put = (all: readonly Placed[]) =>
			acts.run((may, ctx) =>
				may.place(
					{ boxes: all.map(({ id, x, y, w, h }) => (label === "Resize" ? { id, x, y, w, h } : { id, x, y })) },
					ctx,
				),
			);
		boxes.drag(to);
		await history.do({ label, undo: () => put(from), redo: () => put(to) });
		boxes.drop(to.map((box) => box.id));
	};

	/** `agents` join cell `into`; taken back, each is where it was. */
	const join = async (agents: readonly Data["agents"][number][], into: string) => {
		const cell = latest.current.data.cells.find(({ id }) => id === into);
		const who = agents.length === 1 ? sure(agents[0]).name : `${agents.length} agents`;
		const put = (back: boolean) =>
			acts.run(async (may, ctx) => {
				for (const { id, cell: was, x, y } of agents) {
					await may.updateAgent({ id, cell: back ? was : into, ...(back && was === null ? { x, y } : {}) }, ctx);
				}
			});
		if (await history.do({ label: "Join the cell", undo: () => put(true), redo: () => put(false) })) {
			say(`${who} joined ${cell?.name ?? "the cell"}`, () => void undoRef.current());
		}
	};
	/** `agents` leave their cell, for `at` when given, else beside it. */
	const leave = async (agents: readonly Data["agents"][number][], at?: Point) => {
		const cell = latest.current.data.cells.find(({ id }) => id === agents[0]?.cell);
		const put = (back: boolean) =>
			acts.run(async (may, ctx) => {
				for (const { id, cell: was } of agents) {
					await may.updateAgent({ id, cell: back ? was : null, ...(back ? {} : (at ?? {})) }, ctx);
				}
			});
		if (await history.do({ label: "Leave the cell", undo: () => put(true), redo: () => put(false) })) {
			say(
				`${agents.length === 1 ? sure(agents[0]).name : `${agents.length} agents`} left ${cell?.name ?? "the cell"}`,
				() => void undoRef.current(),
			);
		}
	};
	leaveRef.current = leave;
	/** Uplinks an operator or a note dropped on cell `into` to it. */
	const give = (id: string, into: string) => {
		const { data: all } = latest.current;
		const cell = all.cells.find((each) => each.id === into)?.name ?? "the cell";
		const agent = all.agents.find((each) => each.id === id);
		const name = agent?.name ?? all.pins.find((pin) => pin.id === id)?.name ?? "";
		if (!all.links.some((link) => (link.a === id && link.b === into) || (link.b === id && link.a === into))) {
			acts.link(id, into);
		}
		say(
			agent === undefined
				? `All of ${cell} reads and edits ${name} now`
				: `${name} is an operator: it leads ${cell}`,
		);
	};

	/** The cell at `at` that agents and notes, all of what moves, may be dropped on. */
	const cellUnder = (at: Point, moving: ReadonlySet<string>): string | undefined => {
		const { data: all } = latest.current;
		if (all.cells.some(({ id }) => moving.has(id))) {
			return undefined;
		}
		return all.cells.find(({ id }) => {
			const box = boxes.of(id);
			return box !== undefined && inside(box, at);
		})?.id;
	};
	const endBox = (id: string): Box | undefined => boxes.of(id);
	/** The card a link let go at `at` would join. */
	const endAt = (at: Point, from: string): string | undefined =>
		boxes.all().findLast((box) => box.id !== from && inside(box, at))?.id;

	// The world follows the camera without React: a pan is one style written.
	useLayoutEffect(() => {
		let step = Number.NaN;
		// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
		const paint = () => {
			const { x, y, zoom } = camera.value;
			if (world.current !== null) {
				world.current.style.transform = `scale(${zoom}) translate(${-x}px, ${-y}px)`;
			}
			if (stage.current === null) {
				return;
			}
			const unit = UNIT * (zoom < 0.35 ? 4 : zoom < 0.7 ? 2 : 1) * zoom;
			stage.current.style.backgroundSize = `${unit}px ${unit}px`;
			stage.current.style.backgroundPosition = `${-x * zoom}px ${-y * zoom}px`;
			// Every edge and letter sized by it is worked out again when it changes: in steps too small to see.
			const next = Math.round(Math.log(1 / zoom) / UNZOOM_STEP);
			if (next === step) {
				return;
			}
			step = next;
			stage.current.style.setProperty("--kurowire-unzoom", Math.exp(step * UNZOOM_STEP).toFixed(3));
		};
		const stop = camera.subscribe(paint);
		const measure = new ResizeObserver(([entry]) => {
			if (entry !== undefined) {
				camera.resize(entry.contentRect.width, entry.contentRect.height);
			}
		});
		if (stage.current !== null) {
			const { width, height } = stage.current.getBoundingClientRect();
			camera.resize(width, height);
			measure.observe(stage.current);
		}
		paint();
		return () => {
			stop();
			measure.disconnect();
			camera.stop();
			live.stop();
		};
	}, [camera, live]);

	// What the sidebar asks for, once the grid has what it names.
	const asked = useSyncExternalStore(folders.subscribe, () => folders.askedOf(thing));
	// biome-ignore lint/correctness/useExhaustiveDependencies: `showCell` reads what is there when it runs.
	// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
	useEffect(() => {
		if (asked === undefined) {
			return;
		}
		const card = [...data.agents, ...data.pins].find((each) => each.id === asked.card);
		const cell = data.cells.find((each) => each.id === asked.cell);
		if ((asked.card !== undefined && card === undefined) || (asked.cell !== undefined && cell === undefined)) {
			return;
		}
		folders.ask(undefined);
		if (card !== undefined) {
			return acts.show(card.sector, card.id);
		}
		setFocused(undefined);
		if (asked.sector !== undefined) {
			setSector(asked.sector);
		}
		if (asked.add === "note") {
			setDialog({ kind: "note" });
		} else if (asked.add === "agent") {
			setDialog({ kind: "agent", ...(cell === undefined ? {} : { cell: cell.id }) });
		} else if (cell !== undefined) {
			showCell(cell);
		}
	}, [asked, data.agents, data.pins, data.cells, acts]);
	const showCell = ({ id, sector: on }: Data["cells"][number]) => {
		const over = foldedCrews().filter(
			(operator) =>
				latest.current.crews
					.get(operator)
					?.some((each) => membersOf(latest.current.data, id).some((agent) => agent.id === each)) === true,
		);
		if (over.length > 0) {
			foldCrews(over, false);
		}
		acts.show(on, id);
	};
	// The sidebar marks the agents selected here, while this grid is the one on the page.
	const onPage = useCamera(camera, ({ size }) => size.width > 0);
	useEffect(() => {
		if (onPage) {
			folders.choose({ grid: thing, ids: selected });
		}
	}, [onPage, thing, selected]);

	// Each sector as it was left; one never seen, or emptied since, fitted to what is on it.
	const opened = useRef<string>(undefined);
	const any = drawn.length > 0;
	useLayoutEffect(() => {
		const key = `${thing}.${shownSector}`;
		rememberSector(thing, shownSector);
		if (opened.current === key) {
			return;
		}
		if (opened.current !== undefined && gesture.current === undefined) {
			setSelected((before) => (before.size === 1 ? before : NONE));
		}
		const kept = camera.open(key);
		if (!kept && any) {
			fit(undefined, false);
		}
		// The first card goes to the grid's origin: in the middle of the view.
		else if (!kept) {
			camera.jump({ x: (CARD.w - camera.size.width) / 2, y: (CARD.h - camera.size.height) / 2, zoom: 1 });
		}
		if (kept || any) {
			opened.current = key;
		}
	}, [camera, thing, shownSector, any, fit]);

	useEdges(root);
	usePresses();
	useWheel(stage, camera);
	useKeptFocus(root, stage, intent);
	const spaceHeld = useSpace(stage, setPanning);

	const nudge = (dx: number, dy: number) => {
		const chosen = boxes.all().filter((box) => selected.has(box.id));
		if (chosen.length > 0) {
			void place(
				chosen.map((box) => ({ ...box, x: box.x + dx, y: box.y + dy })),
				chosen,
				"Move",
			);
		} else {
			camera.panBy(-dx * 3, -dy * 3);
		}
	};
	const tidy = async () => {
		const all = boxes.all();
		if (all.length < 2) {
			return;
		}
		// A link of an agent in a cell counts as the cell's.
		const cellOf = new Map(data.agents.map((agent) => [agent.id as string, agent.cell]));
		const at = (id: string) => cellOf.get(id) ?? id;
		const links = data.links.map(({ a, b }) => ({ a: at(a), b: at(b) })).filter(({ a, b }) => a !== b);
		const operators = new Set(data.agents.filter((agent) => agent.operator).map((agent) => agent.id as string));
		const to = tidied(all, links, operators);
		const placed = all.map((box) => ({ ...box, ...to.get(box.id) }));
		await place(placed, all, "Tidy up");
		fit();
	};
	tidyRef.current = tidy;
	const nextWaiting = () => {
		const order = data.agents
			.map((agent) => ({ agent, tone: doing({ data, statuses }, agent.id).tone }))
			.filter(({ tone }) => tone === "needs" || tone === "failed" || tone === "answered");
		if (order.length === 0) {
			return say("No agent needs you now");
		}
		const at = order.findIndex(({ agent }) => selected.has(agent.id));
		const { agent } = sure(order[(at + 1) % order.length]);
		acts.show(agent.sector, agent.id);
	};
	const stepSector = (by: number) => {
		const at = data.sectors.findIndex((each) => each.id === shownSector);
		setSector(sure(data.sectors[(at + by + data.sectors.length) % data.sectors.length]).id);
	};
	const chosenAgents = data.agents.filter((agent) => selected.has(agent.id)).map((agent) => agent.id);
	const chosenCell = data.cells.find((cell) => selected.has(cell.id))?.id;
	const linkSelected = () => {
		const ids = [...selected];
		for (const [index, a] of ids.entries()) {
			for (const b of ids.slice(index + 1)) {
				acts.link(a, b);
			}
		}
	};
	const only = selected.size === 1 ? [...selected][0] : undefined;
	const onlyLarge = only !== undefined && only !== chosenCell ? only : undefined;
	const may = edit !== undefined && dialog === undefined;
	const on = <T,>(condition: boolean, run: T): T | undefined => (condition ? run : undefined);
	/** A command of the grid's, there while nobody writes in a field: its keys are that field's then. */
	const writing = useWriting();
	const useKey = (command: Parameters<typeof useCommand>[0], run: (() => void) | undefined) =>
		useCommand(command, writing ? undefined : run);
	useKey(
		COMMANDS.addAgent,
		on(may, () => setDialog({ kind: "agent" })),
	);
	useKey(
		COMMANDS.addNote,
		on(may, () => setDialog({ kind: "note" })),
	);
	useKey(
		COMMANDS.openSector,
		on(may, () => setDialog({ kind: "sector" })),
	);
	useKey(
		COMMANDS.protocols,
		on(may, () => setDialog({ kind: "protocols" })),
	);
	useKey(
		COMMANDS.daemons,
		on(may, () => setDialog({ kind: "daemons" })),
	);
	useKey(
		COMMANDS.findAgent,
		on(dialog === undefined && data.agents.length > 0, () => setDialog({ kind: "find" })),
	);
	useKey(COMMANDS.activity, () => setActivity((shown) => !shown));
	useKey(COMMANDS.select, () => setTool("select"));
	useKey(COMMANDS.hand, () => setTool("hand"));
	useKey(COMMANDS.link, on(may && selected.size > 1, linkSelected));
	useKey(
		COMMANDS.cell,
		on(may && chosenAgents.length > 0, () => acts.cell(chosenAgents)),
	);
	const itsCell = chosenCell ?? data.agents.find((agent) => agent.id === chosenAgents[0])?.cell;
	useKey(
		COMMANDS.ungroup,
		on(may && itsCell != null, () => acts.ungroup(sure(itsCell))),
	);
	useKey(
		COMMANDS.undo,
		on(may, () => void undoing("undo")),
	);
	useKey(
		COMMANDS.redo,
		on(may, () => void undoing("redo")),
	);
	useKey(COMMANDS.selectAll, () => setSelected(new Set(drawn.map((each) => each.id))));
	useKey(
		COMMANDS.clear,
		on(focused !== undefined || selected.size > 0 || picked !== undefined || tool === "hand", () => {
			if (focused !== undefined) {
				return setFocused(undefined);
			}
			setPicked(undefined);
			setTool("select");
			setSelected(NONE);
		}),
	);
	useKey(
		COMMANDS.remove,
		on(may && selected.size > 0 && focused === undefined, () => acts.remove([...selected])),
	);
	useKey(
		COMMANDS.focus,
		on(focused !== undefined || onlyLarge !== undefined, () =>
			setFocused(focused === undefined ? onlyLarge : undefined),
		),
	);
	useKey(
		COMMANDS.write,
		on(only !== undefined && focused === undefined, () => acts.write(sure(only))),
	);
	useKey(COMMANDS.fit, () => fit());
	useKey(
		COMMANDS.fitSelection,
		on(selected.size > 0, () => fit([...selected])),
	);
	useCommand(COMMANDS.zoomIn, () => camera.zoomBy(1.25));
	useCommand(COMMANDS.zoomOut, () => camera.zoomBy(1 / 1.25));
	useCommand(COMMANDS.zoomReset, () => camera.zoomBy(1 / camera.value.zoom));
	useKey(
		COMMANDS.tidy,
		on(may && drawn.length > 1, () => void tidy()),
	);
	useKey(COMMANDS.nextWaiting, nextWaiting);
	useKey(
		COMMANDS.nextSector,
		on(data.sectors.length > 1, () => stepSector(1)),
	);
	useKey(
		COMMANDS.previousSector,
		on(data.sectors.length > 1, () => stepSector(-1)),
	);
	useKey(
		COMMANDS.nudgeLeft,
		on(focused === undefined, () => nudge(-UNIT, 0)),
	);
	useKey(
		COMMANDS.nudgeRight,
		on(focused === undefined, () => nudge(UNIT, 0)),
	);
	useKey(
		COMMANDS.nudgeUp,
		on(focused === undefined, () => nudge(0, -UNIT)),
	);
	useKey(
		COMMANDS.nudgeDown,
		on(focused === undefined, () => nudge(0, UNIT)),
	);
	useKey(
		COMMANDS.collapse,
		on(selected.size > 0 && focused === undefined, () => {
			const ids = [...selected];
			const read = data.cells.find(
				({ id }) => readIn(id) !== undefined && (ids.includes(id) || ids.includes(sure(readIn(id)))),
			);
			if (read !== undefined) {
				return acts.read(read.id, undefined);
			}
			const kindOf = (id: string) => (data.pins.some((pin) => pin.id === id) ? "pin" : "agent");
			acts.collapse(ids, !ids.every((id) => isCollapsed({ id, kind: kindOf(id) })));
		}),
	);
	useKey(
		COMMANDS.collapseAll,
		on(focused === undefined, () => acts.collapseAll(!allCollapsed)),
	);
	const neon = useNeon();
	useKey(COMMANDS.neon, () => setNeon(!neon));
	useKey(
		COMMANDS.freeze,
		on(may, () => void acts.run((it, ctx) => it.setSettings({ frozen: !data.settings.frozen }, ctx))),
	);

	// A crew that an operator builds stays in view while it grows, until the person looks elsewhere.
	const following = useRef<number | undefined>(undefined);
	const follow = useCallback(() => {
		following.current = 1;
	}, []);
	const many = drawn.length;
	useEffect(() => {
		if (following.current === undefined || many <= following.current) {
			return;
		}
		following.current = many;
		acts.fit();
	}, [many, acts]);
	useEffect(() => {
		const element = stage.current;
		const stop = () => {
			following.current = undefined;
		};
		element?.addEventListener("wheel", stop, { passive: true });
		element?.addEventListener("pointerdown", stop);
		return () => {
			element?.removeEventListener("wheel", stop);
			element?.removeEventListener("pointerdown", stop);
		};
	}, []);

	/** Sends the person's own words to agents, as each one's composer would. */
	const write = useCallback(
		async (ids: readonly SessionId[], text: string) => {
			const sent = await Promise.allSettled(
				ids.map((session) =>
					latest.current.host.root(async (ctx) => {
						const conversation = (statuses.of(session).main ?? ROOT_MAIN) as typeof ROOT_MAIN;
						const feed = withTicks(await ctx.get(AgentConversation, { session, conversation }), "send");
						if (feed === undefined) {
							throw new Error("You may not write to this agent");
						}
						await feed.submit({ parts: [text], whenBusy: "followUp", requestId: uuidv7() }, ctx);
					}, BACKGROUND_CONTEXT),
				),
			);
			const failed = sent.filter((each) => each.status === "rejected").length;
			if (failed > 0) {
				say(`${failed === 1 ? "One message wasn't" : `${failed} messages weren't`} sent`, undefined, true);
			}
		},
		[say, statuses],
	);

	const kurowire = useMemo(
		(): Kurowire => ({
			workspace,
			grid: thing,
			data,
			mayEdit: edit !== undefined,
			sector: shownSector,
			selected,
			hinted,
			git: git.states,
			acts,
			boxes,
			camera,
			statuses,
			live,
		}),
		[workspace, thing, data, edit, shownSector, selected, hinted, git.states, acts, boxes, camera, statuses, live],
	);

	const mayEdit = edit !== undefined;
	const still = useMemo(
		(): Still => ({
			workspace,
			mayEdit,
			acts,
			boxes,
			camera,
			statuses,
			live,
			now: nowOn,
			glimpses,
			turns,
			models,
		}),
		[workspace, mayEdit, acts, boxes, camera, statuses, live, nowOn, glimpses, turns, models],
	);

	// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
	const onMenu = (event: React.MouseEvent) => {
		const target = event.target as Element;
		if (!lands(event)) {
			event.stopPropagation();
			return;
		}
		// In a conversation or a note the browser's own menu stays: copy, look up, paste.
		if (
			target.closest("[data-kurowire-scrolls], input, textarea, [data-kurowire-solid]:not([data-kurowire-link])") !==
			null
		) {
			event.stopPropagation();
			return;
		}
		const at = pointAt(event);
		const link = target.closest<HTMLElement>("[data-kurowire-link]")?.dataset.kurowireLink;
		const card = target.closest<HTMLElement>("[data-kurowire-card]")?.dataset.kurowireCard;
		const row = target.closest<HTMLElement>("[data-kurowire-member-id]")?.dataset.kurowireMemberId;
		const cell = target.closest<HTMLElement>("[data-kurowire-cell]")?.dataset.kurowireCell;
		const pressed = card ?? row ?? cell;
		if (pressed !== undefined && !selected.has(pressed)) {
			setSelected(new Set([pressed]));
		}
		setMenuAt(
			link !== undefined
				? { on: "link", id: link, at }
				: (card ?? row) !== undefined
					? { on: "card", id: sure(card ?? row), at }
					: cell !== undefined
						? { on: "cell", id: cell, at }
						: { on: "grid", id: "", at },
		);
	};
	// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
	const menuItems = () => {
		if (menuAt.on === "card") {
			const agent = data.agents.find((each) => each.id === menuAt.id);
			if (agent !== undefined) {
				return <AgentItems agent={agent} menu={ContextMenu} />;
			}
			const pin = data.pins.find((each) => each.id === menuAt.id);
			if (pin !== undefined) {
				return <PinItems menu={ContextMenu} pin={pin} />;
			}
		}
		if (menuAt.on === "cell") {
			const cell = data.cells.find((each) => each.id === menuAt.id);
			if (cell !== undefined) {
				return <CellItems menu={ContextMenu} cell={cell} />;
			}
		}
		if (menuAt.on === "link") {
			const [a, b] = menuAt.id.split(" ");
			const link = data.links.find((each) => (each.a === a && each.b === b) || (each.a === b && each.b === a));
			if (link !== undefined) {
				return <LinkItems link={link} menu={ContextMenu} />;
			}
		}
		return (
			<GridItems
				at={{ x: Math.round(menuAt.at.x / UNIT) * UNIT, y: Math.round(menuAt.at.y / UNIT) * UNIT }}
				extra={
					<>
						<KeyItem menu={ContextMenu} keys="tidy" onClick={() => void tidy()}>
							Tidy up
						</KeyItem>
						<KeyItem menu={ContextMenu} keys="fit" onClick={() => fit()}>
							Fit the sector
						</KeyItem>
					</>
				}
				menu={ContextMenu}
			/>
		);
	};

	const touched = (event: { readonly currentTarget: Element; readonly target: EventTarget }) => {
		// In a menu or a dialog it is still meant for the card that opened it, and for no other that happens to come.
		intent.current = { at: performance.now(), card: pressedIn(event) ?? intent.current.card };
	};
	const focusedAgent = data.agents.find((agent) => agent.id === focused);
	const focusedPin = data.pins.find((pin) => pin.id === focused);
	return (
		<KurowireContext.Provider value={kurowire}>
			<Tooltip.Provider delay={450}>
				<div
					className={styles.kurowire}
					data-kurowire-look=""
					data-kurowire={thing}
					onKeyDownCapture={(event) => {
						// A key of the grid's own is meant for no card, one that comes by it too.
						if (event.target === stage.current) {
							intent.current = NO_INTENT;
						}
						// Any other: a menu's Enter may give the focus back to its composer.
						else if (event.key !== "Escape") {
							touched(event);
						}
					}}
					onPointerDownCapture={(event) => {
						touched(event);
					}}
					ref={root}
				>
					{data.agents.map((agent) => (
						<Watch id={agent.id} key={agent.id} statuses={statuses} />
					))}
					<Rail
						folded={folded}
						onFold={() => {
							localStorage.setItem(keyOf("rail"), folded ? "" : "folded");
							setFolded(!folded);
						}}
						over={overSector}
					/>
					<div className={styles.middle}>
						<ContextMenu.Root disabled={edit === undefined}>
							<ContextMenu.Trigger
								render={
									// biome-ignore lint/a11y/noNoninteractiveElementInteractions: everything the pointer does here has keys (`commands.ts`).
									// biome-ignore lint/a11y/noStaticElementInteractions: everything the pointer does here has keys (`commands.ts`).
									<div
										className={styles.stage}
										data-panning={panning ? "" : undefined}
										data-kurowire-stage=""
										data-tool={tool}
										onContextMenuCapture={onMenu}
										onDoubleClick={(event) => {
											if (
												edit === undefined ||
												event.target !== stage.current ||
												!twiceOn(event.currentTarget)
											) {
												return;
											}
											const at = pointAt(event);
											setDialog({
												kind: "agent",
												at: {
													x: Math.round((at.x - 210) / UNIT) * UNIT,
													y: Math.round((at.y - 40) / UNIT) * UNIT,
												},
											});
										}}
										onPointerCancel={onPointerCancel}
										onPointerDown={onPointerDown}
										onPointerMove={onPointerMove}
										onPointerUp={onPointerUp}
										ref={stage}
										// biome-ignore lint/a11y/noNoninteractiveTabindex: it takes the grid's keys.
										tabIndex={0}
									/>
								}
							>
								<div className={styles.world} data-linking={loose === undefined ? undefined : ""} ref={world}>
									<Links loose={loose?.path} onPick={setPicked} picked={picked} />
									<StillContext.Provider value={still}>
										<Cards cells={cellsHere} here={here} target={overCell} />
									</StillContext.Provider>
									{loose?.target === undefined ? null : <TargetRing box={endBox(loose.target)} />}
									{pulled === undefined ? null : (
										<div
											className={styles.pulled}
											data-kurowire-pulled=""
											style={{ left: pulled.at.x, top: pulled.at.y }}
										>
											{pulled.name}
										</div>
									)}
									{guides.map((guide) => (
										<div
											className={styles.guide}
											key={`${guide.axis} ${guide.at}`}
											style={
												guide.axis === "x"
													? { left: guide.at, top: guide.from, height: guide.to - guide.from, width: 0 }
													: { top: guide.at, left: guide.from, width: guide.to - guide.from, height: 0 }
											}
										/>
									))}
									{marquee === undefined ? null : (
										<div
											className={styles.marquee}
											style={{ left: marquee.x, top: marquee.y, width: marquee.w, height: marquee.h }}
										/>
									)}
								</div>
							</ContextMenu.Trigger>
							<ContextMenu.Portal>
								<ContextMenu.Positioner>
									<ContextMenu.Popup
										className={styles.menu}
										data-kurowire-context-menu=""
										data-kurowire-look=""
									>
										{menuItems()}
									</ContextMenu.Popup>
								</ContextMenu.Positioner>
							</ContextMenu.Portal>
						</ContextMenu.Root>
						{any ? null : <Welcome onFollow={follow} protocols={protocols} write={write} />}
						<SectorBar />
						<TopControls activity={activity} onActivity={() => setActivity(!activity)} onNext={nextWaiting} />
						<Dock
							canLink={selected.size > 1}
							daemons={data.daemons.filter((daemon) => daemon.on).length}
							onLink={linkSelected}
							onTool={setTool}
							roles={roles}
							tool={tool}
						/>
						{any ? <ZoomControls onFit={() => fit()} onTidy={() => void tidy()} /> : null}
						<Toasts
							onClose={(id) => setToasts((all) => all.filter((toast) => toast.id !== id))}
							toasts={toasts}
						/>
						{focusedAgent === undefined && focusedPin === undefined ? null : (
							<div
								className={styles.large}
								data-kurowire-large=""
								onPointerDown={(event) => event.target === event.currentTarget && setFocused(undefined)}
							>
								<div className={styles.largeCard}>
									{focusedAgent !== undefined ? (
										<SessionFrame session={focusedAgent.id} />
									) : (
										<Large thing={sure(focusedPin).thing} workspace={workspace} />
									)}
								</div>
							</div>
						)}
					</div>
					{activity ? <Activity onClose={() => setActivity(false)} /> : null}
					{dialog === undefined ? null : (
						<Dialogs
							protocols={protocols}
							dialog={dialog}
							onClose={() => setDialog(undefined)}
							removeProtocol={library.removeProtocol}
							roles={roles}
							saveRole={library.saveRole}
							write={write}
						/>
					)}
				</div>
			</Tooltip.Provider>
		</KurowireContext.Provider>
	);
}

/**
 * Whether `event` is of something on the grid itself. React brings it those of a popup a card opens too (its model's
 * list, a menu), though the popup is drawn elsewhere on the page: a press there is no press on the empty grid.
 */
const lands = (event: { readonly currentTarget: Element; readonly target: EventTarget }) =>
	event.currentTarget.contains(event.target as Node);

/** When the person pressed or typed last, and in which card, or in a menu it opened; `card` left out or empty: in none. */
interface Intent {
	readonly at: number;
	readonly card?: string | undefined;
}
const NO_INTENT: Intent = { at: Number.NEGATIVE_INFINITY };
const pressedIn = (event: { readonly currentTarget: Element; readonly target: EventTarget }): string | undefined =>
	lands(event)
		? ((event.target as Element).closest<HTMLElement>("[data-kurowire-card]")?.dataset.kurowireCard ?? "")
		: undefined;

const NONE: ReadonlySet<string> = new Set();
const NO_SNAP = { dx: 0, dy: 0, guides: [] };
const EMPTY_BOX: Box = { x: 0, y: 0, w: 0, h: 0 };
/** For how many frames a card asked for is waited for: its grid may only be opening. */
const PATIENCE = 300;
/** How finely the letters and edges sized against the zoom follow it: by 5%. */
const UNZOOM_STEP = Math.log(1.05);
const seenBy = (name: string, scope: NoteScope): string =>
	scope === "global"
		? `Agents on every grid can read ${name} now`
		: scope === "grid"
			? `Every agent on this grid sees ${name} now`
			: `Only linked agents see ${name} now`;

const freeCell = (cells: Data["cells"]): string => {
	const names = new Set(cells.map((cell) => cell.name));
	let n = cells.length + 1;
	while (names.has(`Cell ${n}`)) {
		n++;
	}
	return `Cell ${n}`;
};
const hueOf = (cells: Data["cells"]) => sure(HUES[(cells.length + 1) % HUES.length]);
const HUES = ["violet", "green", "amber", "blue", "red", "teal"] as const;
const OPPOSITE: Record<Side, Side> = { left: "right", right: "left", top: "bottom", bottom: "top" };

const portOf = (box: Box, side: Side): Point => ({
	x: side === "left" ? box.x : side === "right" ? box.x + box.w : box.x + box.w / 2,
	y: side === "top" ? box.y : side === "bottom" ? box.y + box.h : box.y + box.h / 2,
});
const nearestSide = (box: Box, from: Point): Side =>
	(["left", "right", "top", "bottom"] as const).reduce((best, side) => {
		const reach = (of: Side) => Math.hypot(portOf(box, of).x - from.x, portOf(box, of).y - from.y);
		return reach(side) < reach(best) ? side : best;
	});
const boundsOfAll = (boxes: readonly Box[]): Box => {
	const [x, y] = [Math.min(...boxes.map((box) => box.x)), Math.min(...boxes.map((box) => box.y))];
	return {
		x,
		y,
		w: Math.max(...boxes.map((box) => box.x + box.w)) - x,
		h: Math.max(...boxes.map((box) => box.y + box.h)) - y,
	};
};

/** The shown sector's cards: rendered for the cards themselves, never for a pan or a drag. */
const Cards = memo(function Cards({
	here,
	cells,
	target,
}: {
	readonly here: readonly (Data["agents"][number] | Data["pins"][number])[];
	readonly cells: readonly CellView[];
	/** The cell a drag is over. */
	readonly target: string | undefined;
}) {
	return (
		<>
			{cells.map((view) => (
				<CellCard {...view} key={view.cell.id} target={view.cell.id === target} />
			))}
			{here.map((each) =>
				"thing" in each ? <PinCard key={each.id} pin={each} /> : <AgentCard agent={each} key={each.id} />,
			)}
		</>
	);
});

const TargetRing = ({ box }: { readonly box: Box | undefined }) =>
	box === undefined ? null : (
		<div
			className={styles.ring}
			style={{ transform: `translate(${box.x}px, ${box.y}px)`, width: box.w, height: box.h }}
		/>
	);

function Large({
	thing,
	workspace,
}: {
	readonly thing: Data["pins"][number]["thing"];
	readonly workspace: Kurowire["workspace"];
}) {
	const [piece, setPiece] = useState<readonly string[]>([]);
	return (
		<div className={styles.hosted}>
			<HostedView onPiece={setPiece} piece={piece} target={{ kind: "thing", workspace, thing }} />
		</div>
	);
}

function Toasts({ toasts, onClose }: { readonly toasts: readonly Toast[]; readonly onClose: (id: number) => void }) {
	return (
		<div aria-live="polite" className={styles.toasts}>
			{toasts.map((toast) => (
				<div
					className={styles.toast}
					data-bad={toast.bad === true ? "" : undefined}
					data-kurowire-toast=""
					key={toast.id}
				>
					<span>{toast.text}</span>
					{toast.undo === undefined ? null : (
						<button
							onClick={() => {
								onClose(toast.id);
								toast.undo?.();
							}}
							type="button"
						>
							{toast.act}
						</button>
					)}
					<button aria-label="Dismiss" onClick={() => onClose(toast.id)} type="button">
						×
					</button>
				</div>
			))}
		</div>
	);
}

const ACTIVITY = ["activity"] as const;

/** Follows one agent's session into the statuses; draws nothing. */
const Watch = memo(function Watch({ id, statuses }: { readonly id: SessionId; readonly statuses: StatusStore }) {
	const hold = useWorkspace(id, ACTIVITY);
	const activity = hold.kind === "ready" ? hold.held.data.activity : undefined;
	// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
	useEffect(() => {
		if (activity === undefined) {
			return;
		}
		const summary = activity.summary as SessionSummary | null;
		const run: Exclude<Run, "answered"> =
			activity.attention === "needs-you"
				? "needs-you"
				: activity.attention === "working" || summary?.run === "busy"
					? "working"
					: summary === null
						? "new"
						: summary.run === "failed" || summary.run === "stopped"
							? summary.run
							: "idle";
		statuses.set(id, {
			run,
			reason: summary?.reason ?? "",
			answeredAt: summary?.answeredAt ?? 0,
			main: summary?.main,
		});
	}, [activity, id, statuses]);
	return null;
});

/** The sectors' git state: read when the grid opens, when agents finish or sectors change, and now and then. */
function useGit(read: Read | undefined, statuses: StatusStore, data: Data) {
	const [states, setStates] = useState<ReadonlyMap<string, GitState>>(new Map());
	const reading = useRef(false);
	const again = useRef(false);
	const latest = useRef(read);
	latest.current = read;
	const look = useCallback(() => {
		if (reading.current) {
			again.current = true;
			return;
		}
		reading.current = true;
		void (async () => {
			do {
				again.current = false;
				try {
					const found = await latest.current?.inspect({}, BACKGROUND_CONTEXT);
					if (found !== undefined) {
						setStates(new Map(found.map((state) => [state.sector, state])));
					}
				} catch {
					// Shown as it was; the next look tries again.
				}
			} while (again.current);
			reading.current = false;
		})();
	}, []);
	const sectors = data.sectors.map((sector) => `${sector.id} ${sector.state}`).join();
	// biome-ignore lint/correctness/useExhaustiveDependencies: a sector opened, merged or closed is looked at again.
	useEffect(look, [look, sectors]);
	useEffect(() => {
		let working = 0;
		let due: ReturnType<typeof setTimeout> | undefined;
		const stop = statuses.subscribe(() => {
			const now = latestAgents.current.filter((id) => statuses.of(id).activity === "working").length;
			if (now < working) {
				clearTimeout(due);
				due = setTimeout(look, 600);
			}
			working = now;
		});
		const timer = setInterval(() => document.visibilityState === "visible" && look(), 20_000);
		return () => {
			stop();
			clearTimeout(due);
			clearInterval(timer);
		};
	}, [look, statuses]);
	const latestAgents = useRef<readonly string[]>([]);
	latestAgents.current = data.agents.map((agent) => agent.id);
	return { states, look };
}

const LIBRARY = ["roles", "protocols"] as const;

/** The Pi's library: its roles and protocols, Kurowire's own while it isn't there. */
function useLibrary() {
	const listed = useThings(PI_WORKSPACE, { kind: LibraryKind });
	const row = listed.kind === "ready" ? listed.rows.at(-1) : undefined;
	const hold = useThing(LibraryKind, PI_WORKSPACE, row?.thing as never, LIBRARY);
	const ready = hold.kind === "ready" ? hold.held : undefined;
	const edit = ready?.can.edit;
	return {
		roles: ready?.data.roles ?? ROLES,
		protocols: ready?.data.protocols ?? PROTOCOLS,
		saveRole: edit === undefined ? undefined : (role: Role) => edit.putRole(role, BACKGROUND_CONTEXT),
		removeProtocol:
			edit === undefined ? undefined : (id: string) => void edit.removeProtocol({ id }, BACKGROUND_CONTEXT),
	};
}

/** How many wrappers around the grid keep room around other views. */
const WRAPPERS = 6;

/** Marks the wrappers around the grid, so it reaches its pane's edges (`kurowire.module.css`). */
function useEdges(root: { readonly current: HTMLDivElement | null }) {
	useLayoutEffect(() => {
		const marked: Element[] = [];
		for (let at = root.current?.parentElement; at != null && marked.length < WRAPPERS; at = at.parentElement) {
			at.setAttribute("data-kurowire-edges", "");
			marked.push(at);
		}
		return () => {
			for (const each of marked) {
				each.removeAttribute("data-kurowire-edges");
			}
		};
	}, [root]);
}

/**
 * Keeps the focus where the person put it. A conversation's composer takes it as it is drawn: here several are, at any
 * time, and the keys are the grid's or those of the field the person writes in. A listener of its own: React hears no
 * focus while it draws, which is when they take it.
 */
function useKeptFocus(
	root: { readonly current: HTMLDivElement | null },
	stage: { readonly current: HTMLDivElement | null },
	intent: { readonly current: Intent },
) {
	useEffect(() => {
		const element = root.current;
		if (element === null) {
			return;
		}
		let restoring = false;
		// What has the focus, inside a tree of its own too: a note's editor is in one, and from outside only the element
		// around it is seen, which takes no focus itself.
		let inner: HTMLElement | undefined;
		// Where the caret is in it. A field that gets the focus back has it at its start until its editor notices, some
		// milliseconds later: what is typed meanwhile would stand there. It is gone once another has the focus.
		let caret: Caret | undefined;
		const keep = (field: Element | null) => {
			if (!restoring && field !== null) {
				caret = caretOf(field) ?? caret;
			}
		};
		const onBlur = (event: FocusEvent) => keep(event.composedPath()[0] as Element);
		const onSelection = () => keep(focused());
		// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
		const onFocus = (event: FocusEvent) => {
			const field = event.target as HTMLElement;
			if (restoring) {
				return;
			}
			if (field.closest("[data-kurowire-card] [data-composer-field]") === null) {
				inner = event.composedPath()[0] as HTMLElement;
				return;
			}
			const { at, card } = intent.current;
			const mine = sure(field.closest<HTMLElement>("[data-kurowire-card]")).dataset.kurowireCard;
			if (performance.now() - at < 600 && card === mine) {
				return;
			}
			const before = event.relatedTarget as HTMLElement | null;
			// Giving it back is no taking of its own: without this two composers would pass it on for good.
			restoring = true;
			const deep = before?.shadowRoot != null && inner?.getRootNode() === before.shadowRoot ? inner : before;
			if (deep?.isConnected === true) {
				deep.focus({ preventScroll: true });
				if (caret?.field === deep) {
					caret.putBack();
				}
			}
			// What had it can't take it again.
			if (field.contains(document.activeElement)) {
				stage.current?.focus({ preventScroll: true });
			}
			restoring = false;
		};
		element.addEventListener("focusin", onFocus);
		element.addEventListener("focusout", onBlur);
		document.addEventListener("selectionchange", onSelection);
		return () => {
			element.removeEventListener("focusin", onFocus);
			element.removeEventListener("focusout", onBlur);
			document.removeEventListener("selectionchange", onSelection);
		};
	}, [root, stage, intent]);
}

interface Caret {
	readonly field: Element;
	readonly putBack: () => void;
}

/** Where the caret is in `field`, or the selection, to put it back there; `undefined`: not in it, or none to write in. */
function caretOf(field: Element): Caret | undefined {
	// The grid holds every card's field: a selection in one of those is no caret of its own.
	if (!(field instanceof HTMLElement) || !field.isContentEditable) {
		return undefined;
	}
	const tree = field.getRootNode() as Document | ShadowRoot;
	// Chromium asks the tree it is in, the others the document, WebKit naming the tree.
	const own = "getSelection" in tree;
	const selection = own ? (tree as Document).getSelection() : document.getSelection();
	if (selection === null) {
		return undefined;
	}
	const range = own ? undefined : selection.getComposedRanges?.({ shadowRoots: [tree as ShadowRoot] })[0];
	const [from, start, to, end] =
		range === undefined
			? [selection.anchorNode, selection.anchorOffset, selection.focusNode, selection.focusOffset]
			: [range.startContainer, range.startOffset, range.endContainer, range.endOffset];
	if (from === null || to === null || !field.contains(from) || !field.contains(to)) {
		return undefined;
	}
	const holds = (node: Node, at: number) =>
		field.contains(node) && at <= (node instanceof CharacterData ? node.length : node.childNodes.length);
	const putBack = () => {
		if (holds(from, start) && holds(to, end)) {
			selection.setBaseAndExtent(from, start, to, end);
		}
	};
	return { field, putBack };
}

/** The wheel over the stage: a listener of its own, as React's is passive and the page must neither zoom nor go back. */
function useWheel(stage: { readonly current: HTMLDivElement | null }, camera: CameraStore) {
	useEffect(() => {
		const element = stage.current;
		if (element === null) {
			return;
		}
		// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: older than the rule; simplify it when you change it.
		const onWheel = (event: WheelEvent) => {
			const zooming = event.ctrlKey || event.metaKey;
			const over =
				event.target instanceof Element
					? event.target.closest<HTMLElement>("[data-kurowire-scrolls], [data-kurowire-welcome]")
					: null;
			// Over a conversation the wheel is the conversation's, and over what an empty grid says that's.
			if (!zooming && over !== null) {
				return;
			}
			event.preventDefault();
			if (!zooming) {
				const [dx, dy] = event.shiftKey && event.deltaX === 0 ? [event.deltaY, 0] : [event.deltaX, event.deltaY];
				camera.panBy(-dx, -dy);
				return;
			}
			const view = element.getBoundingClientRect();
			// A mouse's wheel comes in large steps, a pinch in small ones.
			const step = Math.max(-60, Math.min(60, event.deltaY));
			camera.zoomBy(Math.exp(-step * 0.01), { x: event.clientX - view.left, y: event.clientY - view.top });
		};
		element.addEventListener("wheel", onWheel, { passive: false });
		return () => element.removeEventListener("wheel", onWheel);
	}, [stage, camera]);
}

/** Whether Space is held over the grid: a press then moves it, whatever the tool. */
function useSpace(stage: { readonly current: HTMLDivElement | null }, onHeld: (held: boolean) => void) {
	const held = useRef(false);
	useEffect(() => {
		const set = (next: boolean) => {
			if (held.current === next) {
				return;
			}
			held.current = next;
			onHeld(next);
		};
		const onDown = (event: KeyboardEvent) => {
			if (event.code !== "Space" || document.activeElement !== stage.current) {
				return;
			}
			event.preventDefault();
			set(true);
		};
		const onUp = (event: KeyboardEvent) => event.code === "Space" && set(false);
		const onBlur = () => set(false);
		window.addEventListener("keydown", onDown);
		window.addEventListener("keyup", onUp);
		window.addEventListener("blur", onBlur);
		return () => {
			window.removeEventListener("keydown", onDown);
			window.removeEventListener("keyup", onUp);
			window.removeEventListener("blur", onBlur);
		};
	}, [stage, onHeld]);
	return held;
}

/** Whether the sectors are folded: as the person left them. Until then they are where the page is narrow: the grid needs it. */
function railFolded(): boolean {
	const kept = localStorage.getItem(keyOf("rail"));
	return kept === null ? innerWidth < 700 : kept === "folded";
}
const lastSector = (grid: string) => localStorage.getItem(keyOf(`sector.${grid}`)) ?? undefined;
const rememberSector = (grid: string, sector: string) => localStorage.setItem(keyOf(`sector.${grid}`), sector);
