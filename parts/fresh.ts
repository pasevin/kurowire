// What the agents say to each other, as it comes.

import { useEffect, useRef, useState } from "react";
import type { Traffic } from "../shapes.ts";
import { sure } from "../sure.ts";

/** What of `traffic` came since this was drawn first, each for `ms`. */
export function useFresh(traffic: readonly Traffic[], ms: number): readonly Traffic[] {
	const seen = useRef<Set<string>>(undefined);
	seen.current ??= new Set(traffic.map(({ id }) => id));
	const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
	const [fresh, setFresh] = useState<readonly Traffic[]>([]);
	useEffect(() => {
		const known = sure(seen.current);
		const came = traffic.filter(({ id }) => !known.has(id));
		if (came.length === 0) {
			return;
		}
		for (const { id } of came) {
			known.add(id);
		}
		setFresh((now) => [...now, ...came]);
		const timer = setTimeout(() => {
			timers.current.delete(timer);
			setFresh((now) => now.filter((each) => !came.includes(each)));
		}, ms);
		timers.current.add(timer);
	}, [traffic, ms]);
	useEffect(() => {
		const all = timers.current;
		return () => {
			for (const timer of all) {
				clearTimeout(timer);
			}
		};
	}, []);
	return fresh;
}
