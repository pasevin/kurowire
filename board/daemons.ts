// When a daemon goes: its rule against the clock, and in words.

import type { DaemonRule } from "../shapes.ts";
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
