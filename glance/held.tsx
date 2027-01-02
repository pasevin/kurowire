// A card that isn't an agent's, as one sees it from afar, on a desk and on a phone: its sign and its name, and of one that holds
// several who or what that is, in rows that fill it: a note with its beginning, an agent with what it does. What has no room for a
// row is counted.

import { DocumentKind } from "@earendil-works/pi-roam/v1/markdown-documents";
import { type CSSProperties, memo, type ReactNode, useMemo } from "react";
import { cellPill, useByUrgency, useCellDoing } from "../cells/cell-doing.ts";
import { CellIcon, NotesIcon } from "../icons.tsx";
import { type Doing, useDoing, useStill } from "../kurowire.ts";
import { flag } from "../parts/flag.ts";
import { PinIcon } from "../parts/pin-icon.tsx";
import type { Agent, Pin } from "../shapes.ts";
import { Beginning } from "../starts/beginning.tsx";
import { type Block, blocksOf, firstOf } from "../starts/blocks.ts";
import { useStart } from "../starts/held.ts";
import { fillingOf } from "../starts/setting.ts";
import { NO_WORDS } from "../starts/words.ts";
import { briefOn, facesOn, insideOn, noteOn, STACK } from "../stores/levels.ts";
import { measures } from "../stores/measures.ts";
import { counted, plainWords } from "../words.ts";
import { FaceOf } from "./face.tsx";
import { GlanceFeed } from "./feed.tsx";
import styles from "./held.module.css";
import { PillView, StatusPill } from "./pill.tsx";
import { useQuestion } from "./question.ts";
import { useLow, useName, useRoom, useRooms, useRows, useWide } from "./room.ts";
import { useSaysInRow } from "./says.ts";

/** Its sign and its name: beside each other where both have room, else one below the other. */
export function HeldHead({
	id,
	name,
	sign,
	isBrief,
	corner = "card",
	lower = 0,
	isAlone = false,
	named = 1,
	holds = false,
	children,
}: {
	readonly id: string;
	readonly name: string;
	readonly sign: ReactNode;
	/** Whether there is room for no more than its name. */
	readonly isBrief: boolean;
	readonly corner?: Held["corner"];
	/** How much lower than its place the card is. */
	readonly lower?: number;
	/** Whether what it holds has no room below it. */
	readonly isAlone?: boolean;
	/** In how many lines its name stands beside its sign. Where there is room for that alone it has as many as fit. */
	readonly named?: number;
	/** Whether it is over what the card holds: then it is larger than the names of that. */
	readonly holds?: boolean;
	/** What stands at its end. */
	readonly children?: ReactNode;
}) {
	const isWide = useWide(id);
	const said = plainWords(name);
	const yields = children === undefined || children === null;
	const brief = useRoom(id, 1, ({ w, h }, from) =>
		briefOn({ w, h: h - lower }, from, {
			corner: measures().corners[corner],
			name: said,
			above: "sign",
			yields,
		}),
	);
	// Too low for one below the other, as with large letters.
	const isFlat = isBrief && brief === 0;
	const lines = isBrief ? Math.max(1, Math.abs(brief)) : named;
	const before = isBrief && brief < 0 ? null : sign;
	const end = isFlat ? null : children;
	const isBelow = (isAlone || isBrief || !isWide) && !isFlat;
	const isPlain = end === null || end === undefined;
	const how = (isBelow && (isBrief ? "alone" : "below")) || (isPlain ? "beside" : "beside both");
	const { by, words } = useName(id, said, corner, { how, holds });
	return (
		<header
			className={styles.head}
			data-alone={flag(isAlone)}
			data-below={flag(isBelow)}
			data-brief={flag(isBrief)}
			data-flat={flag(isFlat)}
			data-holds={flag(holds && !isBrief)}
			data-plain={flag(isPlain)}
			data-wraps={flag(named > 1 && isWide && !isBrief)}
			style={{ "--named": lines, "--by": by } as CSSProperties}
		>
			{before}
			<strong>{words}</strong>
			{end}
		</header>
	);
}

/** Whether card `id` has room for its name alone: seen from so far away, or `isAlone` there and low. */
const useBrief = (id: string, isBrief: boolean, isAlone: boolean): boolean => {
	const isLow = useLow(id);
	return isBrief || (isAlone && isLow);
};

/** A note's name and what it begins with, as much as has room; a board and a widget have their name alone. `end`: beside the name. */
export function NoteHeld({
	pin,
	isBrief,
	corner = "card",
	end,
}: {
	readonly pin: Pin;
	/** Whether there is room for no more than its name. */
	readonly isBrief: boolean;
	readonly corner?: "card" | "cell";
	readonly end?: ReactNode;
}) {
	const { id, kind, name } = pin;
	const isText = kind === DocumentKind.name;
	const [named = 1, begins = 0] = useRooms(id, [1, 0], (size, from) => {
		const has = noteOn(size, from, { corner: measures().corners[corner], name });
		return [has.named, Number(has.begins)];
	});
	const isBare = begins === 0;
	const isName = useBrief(id, isBrief, isBare);
	const beside = isName ? null : end;
	return (
		<>
			<HeldHead
				corner={corner}
				id={id}
				isBrief={isName}
				name={name}
				named={isText ? named : ALONE}
				sign={<PinIcon kind={kind} />}
			>
				{beside}
			</HeldHead>
			{isText && !isBrief && !isBare ? (
				<div className={styles.begins} data-comes="">
					<NoteStart corner={corner} note={pin} />
				</div>
			) : null}
		</>
	);
}
/** The name of what has nothing else to say goes on in so many lines. */
const ALONE = 3;

/** What stands in the last place of a list that has no room for all: `more` that aren't shown, in the colour of what they need. */
const More = ({ more, tone }: { readonly more: number; readonly tone?: string | undefined }) => (
	<li data-more="" data-tone={tone}>
		and {more} more
	</li>
);

interface Held {
	readonly id: string;
	readonly name: string;
	readonly isBrief: boolean;
	/** Whose corner it has. */
	readonly corner: "card" | "cell";
}

/** Rows as high as each other. */
const Filling = ({ of, children }: { readonly of: "notes" | "agents"; readonly children: ReactNode }) => (
	<ul className={styles.rows} data-comes="" data-of={of}>
		{children}
	</ul>
);

/** A cell's name and who is in it, in the order it has near: in rows, or by their faces alone where those have no room. */
export function CellHeld({ id, name, isBrief, corner, members }: Held & { readonly members: readonly Agent[] }) {
	const { named, rows, isWordy } = useRows(id, { corner, name, of: "agents", many: members.length });
	const ids = useMemo(() => members.map((agent) => agent.id), [members]);
	const does = useCellDoing(ids);
	const pill = cellPill(does, members.length);
	// Where not all have room, who needs one or is at work is among them.
	const inOrder = useByUrgency(ids);
	const room = useRoom(id, 0, (size, from) => facesOn(size, from, measures().corners[corner]));
	const faces = members.length > room ? Math.max(0, room - 1) : members.length;
	const left = inOrder.slice(rows > 0 ? rows : faces);
	const { tone } = useCellDoing(left);
	const shown = members.filter((agent) => !left.includes(agent.id));
	const isName = useBrief(id, isBrief, rows === 0 && room === 0);
	return (
		<>
			<HeldHead
				corner={corner}
				holds={true}
				id={id}
				isAlone={rows === 0}
				isBrief={isName}
				name={name}
				named={named}
				sign={<CellIcon />}
			>
				{members.length === 0 ? null : (
					<PillView brief={true} fresh={does.tone === "answered"} pill={pill} title={pill.word} />
				)}
			</HeldHead>
			{rows > 0 && !isBrief ? (
				<Filling of="agents">
					{shown.map((agent) => (
						<Member agent={agent} isWordy={isWordy} key={agent.id} />
					))}
					{left.length === 0 ? null : <More more={left.length} tone={tone} />}
				</Filling>
			) : null}
			{rows === 0 && !isBrief && room > 0 ? <Faces members={shown} more={left.length} /> : null}
		</>
	);
}

/** A cell's agents by their faces, and how many more there are where not all have room. */
const Faces = ({ members, more }: { readonly members: readonly Agent[]; readonly more: number }) => (
	<ul className={styles.faces}>
		{members.map((agent) => (
			<li key={agent.id} title={agent.name}>
				<MemberFace id={agent.id} />
			</li>
		))}
		{more === 0 ? null : <li>+{more}</li>}
	</ul>
);
const MemberFace = ({ id }: Pick<Agent, "id">) => <FaceOf id={id} tone={useDoing(id).tone} />;

/** `data-row`: what a press on it opens, where it is high enough for a finger. `isWordy`: what it does stands below its name. */
const Member = memo(function MemberView({ agent, isWordy }: { readonly agent: Agent; readonly isWordy: boolean }) {
	const { id, name } = agent;
	const does = useDoing(id);
	return (
		<li data-row={id} data-tone={does.tone} title={name}>
			<FaceOf id={id} tone={does.tone} />
			<div>
				<strong className={styles.called}>{name}</strong>
				{isWordy ? (
					<p className={styles.says}>
						<MemberSays agent={agent} does={does} />
					</p>
				) : null}
			</div>
			<StatusPill brief={true} does={does} id={id} now="" />
		</li>
	);
});
/** What it does, asked for only where there is room to say it. */
const MemberSays = ({ agent, does }: { readonly agent: Agent; readonly does: Doing }) => (
	<>
		<GlanceFeed id={agent.id} />
		{does.tone === "needs" ? <Asks agent={agent} does={does} /> : <Says agent={agent} does={does} />}
	</>
);
const Asks = ({ agent, does }: { readonly agent: Agent; readonly does: Doing }) => useQuestion(agent, does);
const Says = ({ agent, does }: { readonly agent: Agent; readonly does: Doing }) => useSaysInRow(agent, does);

/** A group's name and its notes; where those have no room, how many they are. */
export function GroupHeld({ id, name, isBrief, corner, notes }: Held & { readonly notes: readonly Pin[] }) {
	const { named, rows, isWordy, isCounted } = useRows(id, { corner, name, of: "notes", many: notes.length });
	const more = notes.length - rows;
	const isName = useBrief(id, isBrief, rows === 0);
	return (
		<>
			<HeldHead
				corner={corner}
				holds={true}
				id={id}
				isAlone={rows === 0}
				isBrief={isName}
				lower={STACK}
				name={name}
				named={named}
				sign={<NotesIcon />}
			>
				{isName || !isCounted ? null : <small>{rows === 0 ? counted(notes.length, "note") : notes.length}</small>}
			</HeldHead>
			{rows === 0 || isName ? null : (
				<Filling of="notes">
					{notes.slice(0, rows).map((note) => (
						<Note isWordy={isWordy} key={note.id} note={note} />
					))}
					{more === 0 ? null : <More more={more} />}
				</Filling>
			)}
		</>
	);
}

const Note = memo(function NoteView({ note, isWordy }: { readonly note: Pin; readonly isWordy: boolean }) {
	const { id, kind, name, tint } = note;
	return (
		<li data-row={id} data-tint={tint} title={plainWords(name)}>
			<PinIcon kind={kind} />
			<div>
				<strong className={styles.called}>{plainWords(name)}</strong>
				{isWordy ? <NoteFirst note={note} /> : null}
			</div>
		</li>
	);
});
/** What a note begins with, in its blocks. `undefined`: it isn't known, or is no text: a board, a widget. `"none"`: nothing to read. */
function useBeginning({
	kind,
	name,
	thing,
}: Pick<Pin, "kind" | "name" | "thing">): readonly Block[] | "none" | undefined {
	const { workspace } = useStill();
	const text = useStart(workspace, kind === DocumentKind.name ? thing : undefined);
	return useMemo(() => {
		if (text === undefined) {
			return;
		}
		return text === NO_WORDS ? "none" : blocksOf(text, name);
	}, [text, name]);
}
const EMPTY = "Nothing in it yet";
/** The same in a line, for a row. */
export function useFirst(note: Pick<Pin, "kind" | "name" | "thing">): string | undefined {
	const blocks = useBeginning(note);
	if (blocks === undefined || blocks === "none") {
		return blocks && "";
	}
	return blocks.length === 0 ? EMPTY : firstOf(blocks);
}
/** The same, asked for only where there is room to say it. The place is there before the words are. */
const NoteFirst = ({ note }: { readonly note: Pin }) => <p className={styles.says}>{useFirst(note)}</p>;
function NoteStart({ note, corner }: { readonly note: Pin; readonly corner: Held["corner"] }) {
	const begins = useBeginning(note);
	const blocks = typeof begins === "object" ? begins : NONE;
	const most = useRoom(note.id, 0, (size, from) =>
		fillingOf(blocks, insideOn(size, from, measures().corners[corner])),
	);
	const shown = useMemo(() => blocks.slice(0, most), [blocks, most]);
	return begins === blocks && blocks.length === 0 ? (
		<p className={styles.empty}>{EMPTY}</p>
	) : (
		<Beginning blocks={shown} />
	);
}
const NONE: readonly Block[] = [];
