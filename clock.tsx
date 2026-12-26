// Times that go on by themselves: how long something runs, how long ago something was. One clock ticks for all of
// them, only while one is shown, and each writes its own words: a tick renders nothing.

import { useLayoutEffect, useRef } from "react";
import { lasted, SECOND } from "./time.ts";

const ticks = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;

function onTick(write: () => void): () => void {
	ticks.add(write);
	timer ??= setInterval(() => {
		if (document.visibilityState === "visible") {
			for (const tick of ticks) {
				tick();
			}
		}
	}, SECOND);
	return () => {
		ticks.delete(write);
		if (ticks.size > 0) {
			return;
		}
		clearInterval(timer);
		timer = undefined;
	};
}

/** How long something goes on that began at `since`. Nothing for 0. */
export function Since({ since, className }: { readonly since: number; readonly className?: string | undefined }) {
	const element = useRef<HTMLSpanElement>(null);
	useLayoutEffect(() => {
		if (since === 0) {
			return;
		}
		const write = () => {
			const words = lasted(Date.now() - since);
			if (element.current !== null && element.current.textContent !== words) {
				element.current.textContent = words;
			}
		};
		write();
		return onTick(write);
	}, [since]);
	return since === 0 ? null : <span className={className} ref={element} />;
}
