// What a folder lists isn't listed around it too.

import { useLayoutEffect, useState, useSyncExternalStore } from "react";
import { folders } from "../folders.ts";

/** Leaves the rows a folder lists out of the list around it: before the paint, so none shows twice. */
export function useLeftOut(): void {
	const listed = useSyncExternalStore(folders.subscribe, () => folders.listed);
	const [sheet] = useState(() => new CSSStyleSheet());
	useLayoutEffect(() => {
		document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
		return () => {
			document.adoptedStyleSheets = document.adoptedStyleSheets.filter((each) => each !== sheet);
		};
	}, [sheet]);
	useLayoutEffect(() => {
		// `data-coding-folded`: the same thing listed again where it is inherited, which stays.
		const rows = listed.map(
			(id) => `[data-coding-places] [data-coding-item=${JSON.stringify(id)}]:not([data-coding-folded])`,
		);
		sheet.replaceSync(rows.length === 0 ? "" : `${rows.join(",")}{display:none!important}`);
	}, [sheet, listed]);
}
