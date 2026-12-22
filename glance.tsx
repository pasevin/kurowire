// A card in a glance: how its agent does, without the conversation. Collapsed, it is a small card of its own; zoomed
// out, any card says the same in letters that can still be read. What it shows is followed live while the agent works.
// Of one that rests its end is read once and kept on this device, so a grid of many wakes no sessions to say so.

import type { SessionId } from "@earendil-works/pi-roam/v1";
import { int, nullable, num, obj, str } from "@earendil-works/pi-roam/v1";
import type { ConversationKey, ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import type { ProviderRows } from "@earendil-works/pi-roam/v1/providers";
import { AgentConversation, ConversationChoice } from "@earendil-works/pi-roam/v1/sessions";
import { type ConversationView, plugin, useHeld, usePageSlot } from "@earendil-works/pi-roam/v1/web";
import { memo, useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { Since } from "./clock.tsx";
import type { Agent } from "./contract.ts";
import styles from "./glance.module.css";
import { costWords, type Glimpse, glimpseOf, modelWords, useTurn } from "./glimpses.ts";
import { AgentIcon } from "./icons.tsx";
import { type Doing, useStill } from "./kurowire.ts";
import { useStatus } from "./stores.ts";

/** What an agent's conversation came to when it last answered, at `answeredAt`: one record a session on this device. */
const Ended = plugin("ghost.kurowire").pageSlot<{
	readonly said: string;
	readonly tokens: number;
	readonly cost: number;
	readonly answeredAt: number;
} | null>("glimpse", {
	initial: null,
	stored: { version: 1, schema: nullable(obj({ said: str(), tokens: num(), cost: num(), answeredAt: int() })) },
});

/** The model an agent runs on, as a card names it. */
type Runs = { readonly name: string; readonly effort: string; readonly window: number };

const NOTHING: Glimpse = { now: "", said: "", tokens: 0, cost: 0 };

/** What is known of agent `id` in a glance: as it is followed, else as it last ended. */
export function useGlimpse(id: SessionId): Glimpse {
	const { glimpses } = useStill();
	const [ended] = usePageSlot(Ended, id);
	const live = useSyncExternalStore(glimpses.subscribe, () => glimpses.of(id));
	return useMemo(() => {
		const before = ended === null ? NOTHING : { now: "", said: ended.said, tokens: ended.tokens, cost: ended.cost };
		if (live === undefined) return before;
		return {
			now: live.now,
			said: live.said || before.said,
			tokens: live.tokens || before.tokens,
			cost: Math.max(live.cost, before.cost),
		};
	}, [live, ended]);
}

/** Reads what a card shown in a glance says, while it is in view; draws nothing. */
export const GlanceFeed = memo(function GlanceFeed({ id }: { readonly id: SessionId }) {
	const { statuses, turns } = useStill();
	const status = useStatus(statuses, id);
	const [ended] = usePageSlot(Ended, id);
	const working = status.activity === "working";
	const unread = status.answeredAt > 0 && ended?.answeredAt !== status.answeredAt;
	const turn = useTurn(turns, id, status.main !== undefined && unread && !working);
	if (status.main === undefined || !(working || turn)) return null;
	return <Follow answeredAt={working ? 0 : status.answeredAt} id={id} main={status.main as ConversationKey} />;
});

const VIEW = ["view"] as const;
/** How often a glance is worked out again while words stream in. */
const EVERY = 200;

const Follow = memo(function Follow({
	id,
	main,
	answeredAt,
}: {
	readonly id: SessionId;
	readonly main: ConversationKey;
	/** The answer this is read for; 0: it still works. */
	readonly answeredAt: number;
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
		if (refused && answeredAt > 0) setEnded({ said: "", tokens: 0, cost: 0, answeredAt });
		if (view === undefined) return;
		const look = () => {
			due.current = undefined;
			if (latest.current === undefined) return;
			const glimpse = glimpseOf(latest.current);
			glimpses.set(id, glimpse);
			const { now: _now, ...rest } = glimpse;
			if (answeredAt > 0 && latest.current.docs["pi.live"]?.run === undefined) setEnded({ ...rest, answeredAt });
		};
		if (answeredAt > 0) look();
		else due.current ??= setTimeout(look, EVERY);
	}, [view, refused, answeredAt, id, glimpses, setEnded]);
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
	};
}

/** An agent's face: its state is the ring around it. */
export const Glyph = ({ tone }: { readonly tone: string }) => (
	<span aria-hidden="true" className={styles.glyph} data-tone={tone}>
		<AgentIcon />
	</span>
);

/** What it runs on, how full its context is and what it cost. */
const Meters = memo(function Meters({ id, glimpse }: { readonly id: SessionId; readonly glimpse: Glimpse }) {
	const runs = useRuns(id);
	const share = runs === undefined || runs.window === 0 ? 0 : Math.min(1, glimpse.tokens / runs.window);
	const cost = costWords(glimpse.cost);
	return (
		<footer className={styles.meters} data-kurowire-meters="">
			<span className={styles.model}>
				{runs?.name ?? ""}
				{runs === undefined || runs.effort === "" ? null : <i>{runs.effort}</i>}
			</span>
			{share === 0 ? null : (
				<span
					className={styles.context}
					data-full={share >= 0.95 ? "yes" : share >= 0.8 ? "nearly" : undefined}
					title={`${Math.round(share * 100)}% of its context is used`}
				>
					<span className={styles.bar}>
						<i style={{ inlineSize: `${Math.max(4, share * 100)}%` }} />
					</span>
					{share < 0.01 ? "<1" : Math.round(share * 100)}%
				</span>
			)}
			{cost === "" ? null : <span title="What it cost so far">{cost}</span>}
		</footer>
	);
});

/** How long it works, or how long ago it answered. */
export function When({
	id,
	tone,
	className,
}: {
	readonly id: SessionId;
	readonly tone: string;
	readonly className?: string;
}) {
	const { statuses } = useStill();
	const { since, answeredAt } = useStatus(statuses, id);
	return tone === "working" ? (
		<Since className={className} since={since} />
	) : tone === "idle" || tone === "answered" ? (
		<Since ago className={className} since={answeredAt} />
	) : null;
}

/** What it says for itself: what it does now, else its last answer, else what it is there for. */
const saidBy = (
	agent: Agent,
	glimpse: Glimpse,
	tone: string,
): readonly [words: string, kind: "now" | "said" | "brief"] =>
	tone === "working"
		? [glimpse.now || "Thinking", "now"]
		: glimpse.said !== ""
			? [glimpse.said, "said"]
			: [agent.brief, "brief"];

/** A collapsed card's body, under its head; `brief`: only its words, where the conversation is about to be. */
export const Glance = memo(function Glance({
	agent,
	tone,
	brief = false,
}: {
	readonly agent: Agent;
	readonly tone: string;
	readonly brief?: boolean;
}) {
	const glimpse = useGlimpse(agent.id);
	const [words, kind] = saidBy(agent, glimpse, tone);
	return (
		<div className={styles.glance} data-kurowire-glance={kind}>
			<p className={styles.said} data-kind={kind}>
				{words}
			</p>
			{brief ? null : <Meters glimpse={glimpse} id={agent.id} />}
		</div>
	);
});

/** A card from far away: who it is and how it does, as large as its card allows. */
export const Far = memo(function Far({
	agent,
	role,
	doing: { tone, words },
}: {
	readonly agent: Agent;
	readonly role: string;
	readonly doing: Doing;
}) {
	const glimpse = useGlimpse(agent.id);
	const [says, kind] = saidBy(agent, glimpse, tone);
	return (
		<div className={styles.farIn} data-tone={tone}>
			<div className={styles.farHead}>
				<Glyph tone={tone} />
				<strong className={styles.farName}>{agent.name}</strong>
			</div>
			{role === "" ? null : <span className={styles.farRole}>{role}</span>}
			<span className={styles.farWords}>
				<span>{words}</span>
				<When className={styles.farWhen} id={agent.id} tone={tone} />
			</span>
			<p className={styles.farSaid} data-kind={kind}>
				{says}
			</p>
			<Meters glimpse={glimpse} id={agent.id} />
		</div>
	);
});
