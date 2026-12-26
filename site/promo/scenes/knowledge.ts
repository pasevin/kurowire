// What the project knows: four notes above the way, for everybody to see and to add to. The person does as well.

import { BEATS } from "../beats.ts";
import { type Note, note } from "../cards/note.ts";
import { AMBER } from "../colours.ts";
import { dice, mix, out, part, soft } from "../easing.ts";
import { find } from "../page.ts";
import { type Box, each, lands, place, put } from "../stage/items.ts";
import { flashes } from "../stage/lights.ts";
import { KNOWS } from "../way.ts";

const [WIDE, HIGH, APART] = [520, 400, 40];
/** Where a note is: two beside each other, and two below them. */
const spot = (column: 0 | 1, row: 0 | 1): Box => [
	KNOWS.x + (column === 0 ? -WIDE - APART / 2 : APART / 2),
	KNOWS.y + (row === 0 ? -HIGH - APART / 2 : APART / 2),
	WIDE,
	HIGH,
];
/** How long `n` lines are, none like the other. */
const some = (seed: number, n: number, least = 0.45, most = 0.92) =>
	Array.from({ length: n }, (_, k) => mix(least, most, dice(seed + k)));
/** The idea that is the person's own. */
const YOURS = 6;

function land(it: Note, comes: number): void {
	each((t) => it.set(t, { ...lands(t, comes), z: 60 * (1 - out(part(t, comes, comes + 0.5))) }));
	flashes.push({ x: it.x + WIDE / 2, y: it.y + HIGH / 2, at: comes, colour: AMBER, size: 460 });
}
/** Answers the ideas, where the person writes one. */
export function putNotes(): Note {
	const roadmap = note("Roadmap", "roadmap", spot(0, 0), BEATS.roadmap, some(3, 6));
	const tasks = note("Tasks", "tasks", spot(1, 0), BEATS.todo, some(23, 6));
	const ideas = note("Ideas", "ideas", spot(0, 1), BEATS.ideas, some(50, 11, 74, 168), YOURS);
	const context = note("Context", "context", spot(1, 1), BEATS.context, some(43, 8, 0.6, 1));
	land(roadmap, 56);
	land(tasks, 56.25);
	land(ideas, 56.5);
	land(context, 56.75);
	return ideas;
}
/** The person's hand, over all of it: to where the idea will be, a click, and off again. */
export function putHand(ideas: Note): void {
	const hand = put(
		'<svg viewBox="0 0 24 24" width="66" height="66"><path d="M4 2.5 19.5 11l-6.6 1.9L9.7 19z" fill="#fff" stroke="#0a0a0c" stroke-width="1.2"/></svg>',
		[0, 0, 66, 66],
		"hand",
	);
	const when = BEATS.ideas[YOURS];
	const yours = find(".yours", ideas.el);
	each((t) => {
		const x = ideas.x + yours.offsetLeft + yours.offsetWidth * 0.62;
		const y = ideas.y + yours.offsetTop + 30;
		const away = 1 - soft(part(t, when - 0.95, when - 0.2));
		const goes = soft(part(t, when + 0.6, when + 1.4));
		const press = part(t, when - 0.1, when - 0.02) * (1 - part(t, when + 0.02, when + 0.14));
		place(hand, {
			x: x + 330 * away + 160 * goes,
			y: y + 420 * away + 380 * goes,
			z: 30,
			s: 1 - 0.16 * press,
			o: part(t, when - 0.95, when - 0.75) * (1 - part(t, when + 1.15, when + 1.4)),
		});
	});
}
