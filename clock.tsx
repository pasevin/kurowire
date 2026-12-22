// Times that go on by themselves: how long something runs, how long ago something was. One clock ticks for all of
// them, only while one is shown, and each writes its own words: a tick renders nothing.

import { useLayoutEffect, useRef } from "react";

const ticks = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;

function onTick(write: () => void): () => void {
	ticks.add(write);
	timer ??= setInterval(() => {
		if (document.visibilityState === "visible") for (const tick of ticks) tick();
	}, 1_000);
	return () => {
		ticks.delete(write);
		if (ticks.size > 0) return;
		clearInterval(timer);
		timer = undefined;
	};
}

/** `ms` in a word: seconds in its first minute, then minutes, hours, days. */
export function lasted(ms: number): string {
	const seconds = Math.max(0, Math.round(ms / 1_000));
	if (seconds < 60) return `${seconds}s`;
	if (seconds < 3_600) return `${Math.floor(seconds / 60)}m`;
	const hours = Math.floor(seconds / 3_600);
	return hours < 24 ? `${hours}h ${Math.floor((seconds % 3_600) / 60)}m` : `${Math.floor(hours / 24)}d`;
}

const elapsedWords = (since: number) => lasted(Date.now() - since);
const agoWords = (since: number) => {
	const ms = Date.now() - since;
	return ms < 60_000 ? "just now" : `${lasted(ms).replace(/ \d+m$/, "")} ago`;
};

/** The time since `since`: how long it goes on, or `ago`, how long it is past. Nothing for 0. */
export function Since({
	since,
	ago = false,
	className,
}: {
	readonly since: number;
	readonly ago?: boolean;
	readonly className?: string | undefined;
}) {
	const element = useRef<HTMLSpanElement>(null);
	useLayoutEffect(() => {
		if (since === 0) return;
		const write = () => {
			const words = (ago ? agoWords : elapsedWords)(since);
			if (element.current !== null && element.current.textContent !== words) element.current.textContent = words;
		};
		write();
		return onTick(write);
	}, [since, ago]);
	return since === 0 ? null : <span className={className} data-ago={ago ? "" : undefined} ref={element} />;
}
