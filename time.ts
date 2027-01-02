// How long things are, in milliseconds, and in words.

export const SECOND = 1000;
export const MINUTE = 60_000;
export const HOUR = 3_600_000;
export const DAY = 86_400_000;

/** `ms` in short: `45s`, `1m 18s`, `2h 4m`, `3d`. */
export function lasted(ms: number): string {
	const all = Math.max(0, Math.round(ms / SECOND)) * SECOND;
	if (all < MINUTE) {
		return `${all / SECOND}s`;
	}
	if (all < HOUR) {
		return `${Math.floor(all / MINUTE)}m ${String((all % MINUTE) / SECOND).padStart(2, "0")}s`;
	}
	return all < DAY ? `${Math.floor(all / HOUR)}h ${Math.floor((all % HOUR) / MINUTE)}m` : `${Math.floor(all / DAY)}d`;
}

/** When something is or was: the time alone within a day, and else with the day of the week. */
export const clockAt = (at: number, now = Date.now()): string =>
	new Date(at).toLocaleString(undefined, {
		hour: "2-digit",
		minute: "2-digit",
		...(Math.abs(at - now) > DAY ? { weekday: "short" } : {}),
	});
