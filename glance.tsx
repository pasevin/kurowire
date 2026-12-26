// A card in a glance: who its agent is, what it was asked to do and how that goes, never what it says. Collapsed, it is a
// small card of its own; zoomed out, any card says the same in letters that can still be read. It follows the agent live
// while it works. How one that rests ended is read once and kept on this device, so a grid of many wakes no sessions.

import { arr, int, type KindName, nullable, num, obj, oneOf, type SessionId, str } from "@earendil-works/pi-roam/v1";
import type { ConversationKey, ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import type { ProviderRows } from "@earendil-works/pi-roam/v1/providers";
import { AgentConversation, ConversationChoice } from "@earendil-works/pi-roam/v1/sessions";
import {
	BuildIcon,
	CheckIcon,
	CodeIcon,
	type ConversationView,
	DescriptionIcon,
	EditIcon,
	ForumIcon,
	KeyboardArrowDownIcon,
	MoreHorizIcon,
	PlugConnectIcon,
	PublicIcon,
	plugin,
	slotOf,
	TerminalIcon,
	useHeld,
	useHost,
	usePageSlot,
	WarningIcon,
} from "@earendil-works/pi-roam/v1/web";
import { ProviderMark } from "@earendil-works/pi-roam/v1/web/providers";
import { type ComponentType, memo, useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { Since } from "./clock.tsx";
import { foldedCrews, onCollapse } from "./collapsed.ts";
import type { Agent } from "./contract.ts";
import styles from "./glance.module.css";
import {
	costWords,
	type Glimpse,
	glimpseOf,
	lasted,
	type Maker,
	makerOf,
	modelWords,
	type Using,
	useTurn,
} from "./glimpses.ts";
import { CircleIcon, ClockIcon, NotesIcon, StopIcon } from "./icons.tsx";
import { moodOf } from "./kuro.ts";
import { Kuro } from "./kuro.tsx";
import { type Doing, roleOf, useStill } from "./kurowire.ts";
import { type Status, useNow, useStatus } from "./stores.ts";

const USING = oneOf("run", "read", "edit", "script", "crew", "web", "note", "plug", "tool");

/** What an agent's conversation came to when it last ended, `of` that end: one record a session on this device. */
const Ended = plugin("pasevin.kurowire").pageSlot<{
	readonly of: string;
	readonly job: string;
	readonly startedAt: number;
	readonly endedAt: number;
	readonly using: readonly Using[];
	readonly tokens: number;
	readonly cost: number;
} | null>("glimpse", {
	initial: null,
	stored: {
		version: 2,
		schema: nullable(
			obj({
				of: str(),
				job: str(),
				startedAt: int(),
				endedAt: int(),
				using: arr(USING),
				tokens: num(),
				cost: num(),
			}),
		),
	},
});

/** The model an agent runs on, as a card names it, and whose it is. */
interface Runs {
	readonly name: string;
	readonly effort: string;
	readonly window: number;
	readonly maker: Maker | undefined;
}

const NOTHING: Glimpse = { job: "", startedAt: 0, endedAt: 0, using: [], now: "", tokens: 0, cost: 0 };

/** What is known of agent `id` in a glance: as it is followed, else as it last ended. */
export function useGlimpse(id: SessionId): Glimpse {
	const { glimpses } = useStill();
	const [ended] = usePageSlot(Ended, id);
	const live = useSyncExternalStore(glimpses.subscribe, () => glimpses.of(id));
	return useMemo(() => {
		const before: Glimpse = ended === null ? NOTHING : { ...ended, now: "" };
		if (live === undefined) {
			return before;
		}
		// Asked further back than what was read: the job stays the one known.
		if (live.job === "") {
			return { ...before, now: live.now, using: live.using, cost: Math.max(live.cost, before.cost) };
		}
		return live;
	}, [live, ended]);
}

/** Which end of its a session stands at: another one once it answered again, failed or was stopped. */
const endOf = ({ activity, answeredAt }: Status): string =>
	activity === "failed" || activity === "stopped"
		? `${activity} ${answeredAt}`
		: answeredAt === 0
			? ""
			: String(answeredAt);

/** Reads what a card shown in a glance says, while it is in view; draws nothing. */
export const GlanceFeed = memo(function GlanceFeed({ id }: { readonly id: SessionId }) {
	const { statuses, turns } = useStill();
	const status = useStatus(statuses, id);
	const [ended] = usePageSlot(Ended, id);
	const working = status.activity === "working";
	const end = endOf(status);
	const unread = end !== "" && ended?.of !== end;
	const turn = useTurn(turns, id, status.main !== undefined && unread && !working);
	if (status.main === undefined || !(working || turn)) {
		return null;
	}
	return <Follow end={working ? "" : end} id={id} main={status.main as ConversationKey} />;
});

const VIEW = ["view"] as const;
/** How often a glance is worked out again while an answer streams in. */
const EVERY = 200;

const Follow = memo(function Follow({
	id,
	main,
	end,
}: {
	readonly id: SessionId;
	readonly main: ConversationKey;
	/** The end this is read for; `""`: it still works. */
	readonly end: string;
}) {
	const { glimpses } = useStill();
	const [, setEnded] = usePageSlot(Ended, id);
	const params = useMemo(() => ({ session: id, conversation: main }), [id, main]);
	const hold = useHeld(AgentConversation, params, VIEW);
	// Durable's view, `null` until it arrived.
	const view =
		hold.kind === "ready" ? ((hold.held.data.view ?? undefined) as ConversationView | undefined) : undefined;
	const refused = hold.kind === "unavailable" || hold.kind === "failed";
	const due = useRef<ReturnType<typeof setTimeout>>(undefined);
	const latest = useRef(view);
	latest.current = view;
	useEffect(() => {
		if (refused && end !== "") {
			setEnded((before) => ({ ...NOTHING, ...before, now: undefined as never, of: end }));
		}
		if (view === undefined) {
			return;
		}
		const look = () => {
			due.current = undefined;
			if (latest.current === undefined) {
				return;
			}
			const glimpse = glimpseOf(latest.current);
			glimpses.set(id, glimpse);
			if (end === "" || latest.current.docs["pi.live"]?.run !== undefined) {
				return;
			}
			const { now: _now, ...rest } = glimpse;
			setEnded((before) =>
				// Asked further back than what was read.
				rest.job === "" && before !== null
					? { ...before, tokens: rest.tokens, cost: rest.cost, of: end }
					: { ...rest, of: end },
			);
		};
		if (end !== "") {
			look();
		} else {
			due.current ??= setTimeout(look, EVERY);
		}
	}, [view, refused, end, id, glimpses, setEnded]);
	useEffect(
		() => () => {
			clearTimeout(due.current);
			due.current = undefined;
			glimpses.settle(id);
		},
		[glimpses, id],
	);
	return null;
});

const CHOICE = ["model"] as const;

/** What agent `id` runs on: said by the server, its session asleep or not. */
function useRuns(id: SessionId): Runs | undefined {
	const { statuses, models } = useStill();
	const { main } = useStatus(statuses, id);
	const params = useMemo(
		() => (main === undefined ? undefined : { session: id, conversation: main as ConversationKey }),
		[id, main],
	);
	const hold = useHeld(ConversationChoice, params, CHOICE);
	const choice = hold.kind === "ready" ? hold.held.data.model : null;
	return useMemo(() => (choice === null ? undefined : runsOf(choice, models)), [choice, models]);
}

function runsOf(choice: ModelChoice, models: readonly ProviderRows[] | undefined): Runs {
	const all = models?.flatMap((row) => (row.provider === choice.provider ? row.models : [])) ?? [];
	const model = all.find((each) => each.model === choice.model);
	return {
		name: modelWords(model?.name ?? choice.model),
		effort: choice.thinking === "off" || model?.reasoning === false ? "" : choice.thinking,
		window: model?.contextWindow ?? 0,
		maker: makerOf(choice.model),
	};
}

/** Whose model an agent runs on: their mark, beside its name. Nothing where nobody known makes it. */
const MakerMark = memo(function MakerMark({ runs }: { readonly runs: Runs | undefined }) {
	if (runs?.maker === undefined) {
		return null;
	}
	const { mark, name } = runs.maker;
	return (
		<span className={styles.maker} data-kurowire-maker={mark} title={`${runs.name}, by ${name}`}>
			<ProviderMark kind={`pi.providers.${mark}` as KindName} labelled={true} name={name} size="1em" />
		</span>
	);
});
export const MakerOf = memo(function MakerOf({ id }: { readonly id: SessionId }) {
	return <MakerMark runs={useRuns(id)} />;
});

/** An agent's face. */
export const FaceOf = memo(function FaceOf({ id, tone }: { readonly id: SessionId; readonly tone: Doing["tone"] }) {
	const { statuses } = useStill();
	return <Kuro mood={moodOf(tone, useStatus(statuses, id).answeredAt > 0)} />;
});

interface Pill {
	readonly word: string;
	readonly look: string;
	readonly Icon: ComponentType | undefined;
}
/** How an agent does, in one word. */
export const pillOf = (tone: Doing["tone"], answered: boolean): Pill => {
	switch (tone) {
		case "working":
			return { word: "Running", look: "running", Icon: undefined };
		case "waiting":
			return { word: "Waiting", look: "waiting", Icon: MoreHorizIcon };
		case "needs":
			return { word: "Needs you", look: "needs", Icon: ClockIcon };
		case "failed":
			return { word: "Failed", look: "failed", Icon: WarningIcon };
		case "stopped":
			return { word: "Stopped", look: "stopped", Icon: StopIcon };
		case "answered":
			return { word: "Done", look: "done", Icon: CheckIcon };
		case "idle":
			return answered
				? { word: "Done", look: "done", Icon: CheckIcon }
				: { word: "Ready", look: "ready", Icon: CircleIcon };
	}
};

const PLAIN = new Set(["Running", "Done", "Ready", "New answer", "Needs you", "Stopped"]);
/** What an agent does beyond what its pill says: whom it waits on, why it failed. */
export const detailOf = ({ words }: Doing): string => (PLAIN.has(words) ? "" : words);

/** One word in its colour; `brief`: its sign alone, where a row has no room and nothing asks for the person. */
export const PillView = ({
	pill: { word, look, Icon },
	fresh,
	title,
	brief = false,
}: {
	readonly pill: Pill;
	/** Something nobody has seen yet. */
	readonly fresh: boolean;
	readonly title: string;
	readonly brief?: boolean;
}) => (
	<span
		className={styles.pill}
		data-brief={brief && look !== "needs" && look !== "failed" ? "" : undefined}
		data-kurowire-pill={word}
		data-look={look}
		data-new={fresh ? "" : undefined}
		title={title}
	>
		{Icon === undefined ? <span className={styles.spinner} /> : <Icon />}
		<span className={styles.pillWord}>{word}</span>
	</span>
);

export const StatusPill = memo(function StatusPill({
	id,
	does,
	now,
	brief = false,
}: {
	readonly id: SessionId;
	readonly does: Doing;
	/** What it does right now, said where the pill is pointed at. */
	readonly now: string;
	readonly brief?: boolean;
}) {
	const { statuses } = useStill();
	const { answeredAt } = useStatus(statuses, id);
	const pill = pillOf(does.tone, answeredAt > 0);
	const fresh = does.tone === "answered";
	return (
		<PillView
			brief={brief}
			fresh={fresh}
			pill={pill}
			title={now || detailOf(does) || (fresh ? "Done: an answer you haven't seen" : pill.word)}
		/>
	);
});

/** An agent's role, a tag of its own look: it stands by the name on every card, never in its place. */
export const RoleTag = ({ agent }: { readonly agent: Agent }) => (
	<span className={styles.role} data-kurowire-role-of={agent.name} data-operator={agent.operator ? "" : undefined}>
		{roleOf(agent)}
	</span>
);

/** A card's head: its face, who it is, whose model, its role, on what, and how it does. `open`: an open card, whose job is said here. */
export const Face = memo(function Face({
	agent,
	does,
	open = false,
}: {
	readonly agent: Agent;
	readonly does: Doing;
	readonly open?: boolean;
}) {
	const runs = useRuns(agent.id);
	const { now } = useGlimpse(agent.id);
	const about = [roleOf(agent), runs?.name ?? "", runs?.effort ?? ""].filter((each) => each !== "").join(" · ");
	const under = (open ? detailOf(does) : "") || (runs?.name ?? "");
	return (
		<div className={styles.face} title={about}>
			<FaceOf id={agent.id} tone={does.tone} />
			<div className={styles.who}>
				<span className={styles.called}>
					<strong className={styles.name}>{agent.name}</strong>
					<MakerMark runs={runs} />
				</span>
				<span className={styles.under} data-kurowire-under="" data-open={open ? "" : undefined}>
					<RoleTag agent={agent} />
					<span className={styles.on}>{under}</span>
				</span>
			</div>
			<StatusPill does={does} id={agent.id} now={now} />
		</div>
	);
});

const TOOLS: Readonly<Record<Using, readonly [ComponentType, string]>> = {
	run: [TerminalIcon, "Commands"],
	read: [DescriptionIcon, "Reads files"],
	edit: [EditIcon, "Edits files"],
	script: [CodeIcon, "Scripts"],
	crew: [ForumIcon, "Other agents"],
	web: [PublicIcon, "The web"],
	note: [NotesIcon, "Notes"],
	plug: [PlugConnectIcon, "Connected tools"],
	tool: [BuildIcon, "Other tools"],
};

/** What agent `agent` was asked to do: the task it has in hand, else what it was asked last; `""`: nothing yet. */
export function useJob(agent: Agent): string {
	const { now } = useStill();
	const glimpse = useGlimpse(agent.id);
	const task = useNow(
		now,
		({ data }) => data.tasks.find(({ to, state }) => to === agent.id && state === "open")?.title ?? "",
	);
	return task || glimpse.job;
}

/** What it was asked to do, behind the tools it does it with; before anything was asked, what it is there for. */
export const Job = memo(function Job({ agent, working }: { readonly agent: Agent; readonly working: boolean }) {
	const glimpse = useGlimpse(agent.id);
	const job = useJob(agent);
	return (
		<p className={styles.job} data-kurowire-job="" data-none={job === "" ? "" : undefined}>
			{glimpse.using.length === 0 || job === "" ? null : (
				<span className={styles.tools}>
					{glimpse.using.map((each, at) => {
						const [Icon, title] = TOOLS[each];
						return (
							<span
								className={styles.toolMark}
								data-on={working && at === glimpse.using.length - 1 ? "" : undefined}
								data-using={each}
								key={each}
								title={title}
							>
								<Icon />
							</span>
						);
					})}
				</span>
			)}
			{job || agent.brief || agent.role}
		</p>
	);
});

/** Dollars whose changed digits come in softly. */
export const Money = memo(function Money({ dollars }: { readonly dollars: number }) {
	const words = costWords(dollars);
	return words === "" ? null : (
		<span className={styles.cost} title="What it cost so far">
			{[...words].map((char, at) => (
				// A digit is another one once it changed: it comes in anew, those beside it stay.
				<span key={`${at} ${char}`}>{char}</span>
			))}
		</span>
	);
});

/** How long an agent's job took, or takes. */
export const JobTime = memo(function JobTime({ id, tone }: { readonly id: SessionId; readonly tone: Doing["tone"] }) {
	const { statuses } = useStill();
	const { since } = useStatus(statuses, id);
	const { startedAt, endedAt } = useGlimpse(id);
	return (
		<span className={styles.time} data-kurowire-time="">
			{tone === "working" || (tone === "waiting" && startedAt > 0) ? (
				<Since since={startedAt || since} />
			) : startedAt > 0 && endedAt >= startedAt ? (
				lasted(Math.max(1000, endedAt - startedAt))
			) : null}
		</span>
	);
});

/** What several agents' work came to, as one: its cost, and when it began and ended; `began` alone while one runs. */
export function useSpent(ids: readonly SessionId[], running: readonly SessionId[]) {
	const { glimpses } = useStill();
	const host = useHost();
	const key = ids.join();
	const slots = useMemo(
		() =>
			key
				.split(",")
				.filter(Boolean)
				.map((id) => ({ id, slot: slotOf(host, Ended, id) })),
		[host, key],
	);
	const subscribe = useCallback(
		(listener: () => void) => {
			const stops = [glimpses.subscribe(listener), ...slots.map(({ slot }) => slot.subscribe(listener))];
			return () => {
				for (const stop of stops) {
					stop();
				}
			};
		},
		[glimpses, slots],
	);
	const said = useSyncExternalStore(subscribe, () => {
		const all = slots.map(({ id, slot }) => {
			const [live, ended] = [glimpses.of(id), slot.read()];
			const from = live !== undefined && live.startedAt > 0 ? live : ended;
			return {
				id,
				cost: Math.max(live?.cost ?? 0, ended?.cost ?? 0),
				startedAt: from?.startedAt ?? 0,
				endedAt: from?.endedAt ?? 0,
			};
		});
		const cost = all.reduce((sum, each) => sum + each.cost, 0);
		const busy = all.filter(({ id, startedAt }) => startedAt > 0 && running.includes(id as SessionId));
		if (busy.length > 0) {
			return `${cost} ${Math.min(...busy.map(({ startedAt }) => startedAt))} 0`;
		}
		// The last piece of work: those who were at it together.
		const last = Math.max(0, ...all.map(({ startedAt }) => startedAt));
		const together = all.filter(({ startedAt, endedAt }) => startedAt > 0 && endedAt >= last - 60_000);
		return together.length === 0
			? `${cost} 0 0`
			: `${cost} ${Math.min(...together.map(({ startedAt }) => startedAt))} ${Math.max(...together.map(({ endedAt }) => endedAt))}`;
	});
	const [cost, began, ended] = said.split(" ").map(Number) as [number, number, number];
	return { cost, began, ended };
}

/** What it cost, how long the job took or takes, and its crew. */
export const Foot = memo(function Foot({ id, tone }: { readonly id: SessionId; readonly tone: Doing["tone"] }) {
	const { cost, tokens } = useGlimpse(id);
	const runs = useRuns(id);
	const full = runs === undefined || runs.window === 0 ? 0 : tokens / runs.window;
	return (
		<footer className={styles.foot} data-kurowire-foot="">
			<Money dollars={cost} />
			<JobTime id={id} tone={tone} />
			{full < 0.8 ? null : (
				<span className={styles.full} title="How much of its context is used">
					{Math.min(100, Math.round(full * 100))}% full
				</span>
			)}
			<CrewFold id={id} />
		</footer>
	);
});

/** How many agents one leads: a press folds them away behind it, with what most needs a look among them. */
export const CrewFold = memo(function CrewFold({ id }: { readonly id: SessionId }) {
	const { now, acts, statuses } = useStill();
	const crew = useNow(now, ({ crews }) => crews.get(id)?.join() ?? "");
	const folded = useSyncExternalStore(onCollapse, () => foldedCrews().includes(id));
	const tone = useSyncExternalStore(statuses.subscribe, () => {
		if (!folded || crew === "") {
			return "";
		}
		const all = crew.split(",").map((each) => statuses.of(each).activity);
		return ["failed", "needs-you", "working"].find((each) => all.includes(each as never)) ?? "";
	});
	if (crew === "") {
		return null;
	}
	const count = crew.split(",").length;
	const words = `${count === 1 ? "agent" : `${count} agents`} it leads`;
	return (
		<button
			aria-expanded={!folded}
			aria-label={folded ? `Show the ${words}` : `Fold the ${words}`}
			className={styles.crew}
			data-kurowire-crew={count}
			data-tone={tone}
			onBlur={() => acts.hint(undefined)}
			onClick={() => acts.foldCrew(id, !folded)}
			onDoubleClick={(event) => event.stopPropagation()}
			// What it would fold away lights up, with its uplinks.
			onFocus={() => acts.hint(folded ? undefined : id)}
			onPointerEnter={() => acts.hint(folded ? undefined : id)}
			onPointerLeave={() => acts.hint(undefined)}
			onPointerDown={(event) => event.stopPropagation()}
			title={folded ? `Show the ${words}` : `Fold the ${words}`}
			type="button"
		>
			{folded ? `+${count}` : count}
			<KeyboardArrowDownIcon />
		</button>
	);
});

/** A card from far away: the same, as large as its card allows. */
export const Far = memo(function Far({ agent, does }: { readonly agent: Agent; readonly does: Doing }) {
	return (
		<div className={styles.farIn}>
			<Face agent={agent} does={does} />
			<Job agent={agent} working={does.tone === "working"} />
			<Foot id={agent.id} tone={does.tone} />
		</div>
	);
});
