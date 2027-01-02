// When a daemon goes: its rule against the clock, and in words.

import type { Daemon, DaemonRule, LookFirst } from "../shapes.ts";
import { MINUTE } from "../time.ts";

const WEEK = 7;

/** When a daemon goes next after `from`; `null`: never. */
export function nextTime(rule: DaemonRule, from: number): number | null {
	switch (rule.kind) {
		case "every":
			return from + rule.minutes * MINUTE;
		case "once":
			return rule.at > from ? rule.at : null;
		case "weekly": {
			const [hours, minutes] = rule.at.split(":").map(Number) as [number, number];
			// Today later on, or one of the seven days after it.
			for (let day = 0; day <= WEEK; day++) {
				const at = new Date(from);
				at.setDate(at.getDate() + day);
				at.setHours(hours, minutes, 0, 0);
				if (at.getTime() > from && rule.days.includes(at.getDay())) {
					return at.getTime();
				}
			}
			return null;
		}
	}
}

/**
 * What came of a daemon's last turn. One that is `missed` is kept as a turn nothing came of: nobody could send it, as Pi
 * was off then or the grid was frozen.
 */
export const cameOf = ({ last, outcome }: Pick<Daemon, "last" | "outcome">): Daemon["outcome"] | "missed" =>
	last !== null && outcome === "none" ? "missed" : outcome;

/** Whether a daemon waits until a person allows the command it is to look with. */
export const isWaiting = ({ look }: Pick<Daemon, "look">): boolean => look?.allowed === false;

type Place = LookFirst["place"];
/** Whether what a daemon looks with is allowed, or waits for that, in `place`. */
export const isIn = ({ place: { machine, folder } }: LookFirst, place: Place): boolean =>
	machine === place.machine && folder === place.folder;
/** What changes of a daemon whose agent works in `place` now: what was allowed somewhere else is to be allowed anew. */
export function movedTo({ look }: Pick<Daemon, "look">, { machine, folder }: Place): Pick<Daemon, "look"> | object {
	return look === undefined || isIn(look, { machine, folder })
		? {}
		: { look: { ...look, place: { machine, folder }, moved: look.allowed || look.moved, allowed: false } };
}

/** What came of a daemon's last turn that looked first, after "Looked at 09:15, "; `agent`: whom it asks. */
export function lookWords(
	{ outcome, look, unsaid }: Pick<Daemon, "outcome" | "look" | "unsaid">,
	agent: string,
): string {
	switch (outcome) {
		case "quiet":
			return "nothing new";
		case "same":
			return "nothing but what it said before";
		case "sent":
			return unsaid ? `and ${agent} is asked as soon as that can be` : `and asked ${agent}`;
		case "failed":
			return `and ${agent} can't be reached. It is tried again`;
		case "broke":
			return (look?.failures ?? 0) < TOLD_AFTER ? "which went wrong" : `which went wrong again. ${agent} was told`;
		case "stopped":
			return "and was ended before it was through";
		default:
			return "";
	}
}
/** How often in a row a command goes wrong before its agent is told. */
export const TOLD_AFTER = 3;

/** The days of a week as one plans it, Monday first: 0 is Sunday. */
export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((name, at) => ({
	name,
	day: (at + 1) % WEEK,
}));
const WEEKEND = new Set(["Sat", "Sun"]);
export const WEEKDAYS = DAYS.filter(({ name }) => !WEEKEND.has(name)).map(({ day }) => day);
/** How many minutes an hour and a day have. */
const MINUTES = { hour: 60, day: 1440 };

/** A daemon's rule in words. */
export function ruleWords(rule: DaemonRule): string {
	switch (rule.kind) {
		case "every":
			return `Every ${everyWords(rule.minutes)}`;
		case "weekly":
			return `${daysWords(rule.days)} at ${rule.at}`;
		case "once":
			return `Once, ${new Date(rule.at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}`;
	}
}

/** `day`, `2 days`, `hour`, `3 hours`, `45 minutes`. */
function everyWords(minutes: number): string {
	const unit = (["day", "hour"] as const).find((each) => minutes % MINUTES[each] === 0);
	if (unit === undefined) {
		return `${minutes} minutes`;
	}
	const many = minutes / MINUTES[unit];
	return many === 1 ? unit : `${many} ${unit}s`;
}

function daysWords(days: readonly number[]): string {
	const names = DAYS.filter(({ day }) => days.includes(day)).map(({ name }) => name);
	if (names.length === WEEK) {
		return "Every day";
	}
	return names.length === WEEKDAYS.length && WEEKDAYS.every((day) => days.includes(day))
		? "Weekdays"
		: names.join(", ");
}
