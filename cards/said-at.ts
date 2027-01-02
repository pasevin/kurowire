// When something was said, in the words Pi has for it.

import { formatTime } from "@earendil-works/pi-roam/v1";
import { DAY } from "../time.ts";

const CLOCK = { hour: "2-digit", minute: "2-digit", hourCycle: "h23" } as const;
const WEEKDAY = { weekday: "long" } as const;
const DATE = { day: "numeric", month: "short" } as const;
const DATE_IN_YEAR = { ...DATE, year: "numeric" } as const;
const DAYS_IN_WEEK = 7;
const dayOf = (at: Date): number => new Date(at.getFullYear(), at.getMonth(), at.getDate()).getTime();

/** On what day `at` was, before its time of day; nothing for today. */
function dayAt(at: Date): string {
	const now = new Date();
	const days = Math.round((dayOf(now) - dayOf(at)) / DAY);
	if (days <= 1) {
		return days === 1 ? "Yesterday " : "";
	}
	if (days < DAYS_IN_WEEK) {
		return `${formatTime(at.getTime(), WEEKDAY)} `;
	}
	return `${formatTime(at.getTime(), at.getFullYear() === now.getFullYear() ? DATE : DATE_IN_YEAR)}, `;
}

export function timeOf(at: number): { readonly label: string; readonly dateTime: string } {
	const date = new Date(at);
	return { label: dayAt(date) + formatTime(at, CLOCK), dateTime: date.toISOString() };
}
