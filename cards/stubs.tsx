// Below the card of an agent or a cell: the agents and cells in other sectors it is linked to, each a way there.

import { LinkIcon } from "@earendil-works/pi-roam/v1/web";
import { type Now, useStill } from "../kurowire.ts";
import { useNow } from "../stores/now.ts";
import styles from "./stubs.module.css";

interface Stub {
	readonly id: string;
	readonly name: string;
	readonly sector: string;
	/** The name of its sector, and its colour. */
	readonly at: string;
	readonly hue: string;
	/** Whether work goes between the two. */
	readonly open: boolean;
	/** Whether a press on the fold button pointed at would fold it away. */
	readonly hint: boolean;
	/** Folded away with a crew: a small round mark is left of it. */
	readonly folded: boolean;
}

/** What `of`, in sector `sector`, is linked to in others. */
function stubsOf({ data, hinted, away }: Now, of: string, sector: string): readonly Stub[] {
	const { agents, cells, links, sectors, tasks } = data;
	const inside = (id: string) => agents.filter(({ cell }) => cell === id).map((agent): string => agent.id);
	const mine = new Set([of, ...inside(of)]);
	const reached = new Set(links.flatMap(({ a, b }) => [...(mine.has(a) ? [b] : []), ...(mine.has(b) ? [a] : [])]));
	if (reached.size === 0) {
		return [];
	}
	return [
		...agents.filter(({ cell }) => cell === null).map((agent) => ({ ...agent, ids: [agent.id as string] })),
		...cells.map((cell) => ({ ...cell, ids: [cell.id, ...inside(cell.id)] })),
	]
		.filter((other) => other.sector !== sector && other.ids.some((id) => reached.has(id)))
		.map((other): Stub => {
			const theirs = new Set(other.ids);
			const there = sectors.find(({ id }) => id === other.sector);
			return {
				id: other.id,
				name: other.name,
				sector: other.sector,
				at: there?.name ?? "",
				hue: there?.hue ?? "blue",
				hint: hinted.has(other.id),
				folded: away.has(other.id),
				open: tasks.some(
					({ state, from, to }) =>
						state === "open" && ((mine.has(from) && theirs.has(to)) || (theirs.has(from) && mine.has(to))),
				),
			};
		});
}

/** The most that are named, and the most marks of those folded away. */
const NAMED = 4;
const MARKS = 10;

export function Stubs({ of, sector }: { readonly of: string; readonly sector: string }) {
	const { now } = useStill();
	// In one word while it stays: most agents reach no other sector, and none of them renders for the grid's changes.
	const said = useNow(now, (value) =>
		value.data.sectors.length < 2 ? "[]" : JSON.stringify(stubsOf(value, of, sector)),
	);
	if (said === "[]") {
		return null;
	}
	const stubs = JSON.parse(said) as Stub[];
	const shown = [
		...stubs.filter(({ folded }) => !folded).slice(0, NAMED),
		...stubs.filter(({ folded }) => folded).slice(0, MARKS),
	];
	const more = stubs.length - shown.length;
	return (
		<div className={styles.stubs}>
			{shown.map((stub) => (
				<StubView key={stub.id} stub={stub} />
			))}
			{more > 0 ? <span className={styles.stub}>+{more}</span> : null}
		</div>
	);
}

function StubView({ stub: { id, name, sector, at, hue, open, hint, folded } }: { readonly stub: Stub }) {
	const { acts } = useStill();
	return (
		<button
			aria-label={`Go to ${name} in ${at}`}
			className={styles.stub}
			data-folded={folded ? "" : undefined}
			data-hint={hint ? "" : undefined}
			data-hue={hue}
			data-kurowire-stub={name}
			data-open={open ? "" : undefined}
			onClick={() => acts.show(sector, id)}
			onPointerDown={(event) => event.stopPropagation()}
			title={folded ? `${name}, in ${at}` : `Go to ${name}`}
			type="button"
		>
			{folded ? (
				name.slice(0, 1).toUpperCase()
			) : (
				<>
					<LinkIcon />
					{name}
					<span>{at}</span>
				</>
			)}
		</button>
	);
}
