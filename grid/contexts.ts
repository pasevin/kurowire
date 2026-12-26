// What every part of the grid's page is given: `Kurowire`, which changes with the grid, and `Still`, which doesn't.

import { useSessionModels } from "@earendil-works/pi-roam/v1/web/providers";
import { useLayoutEffect, useMemo, useState } from "react";
import type { Kurowire, Still } from "../kurowire.ts";
import { GlimpseStore } from "../stores/glimpses.ts";
import { NowStore } from "../stores/now.ts";
import { Turns } from "../stores/turns.ts";
import type { Scene } from "./scene.ts";

export function useContexts(
	{ workspace, grid, data, mayEdit }: Pick<Kurowire, "workspace" | "grid" | "data" | "mayEdit">,
	{
		sector,
		selected,
		crews,
		hinted,
		away,
	}: Pick<Kurowire, "sector" | "selected" | "hinted"> & Pick<Still["now"]["value"], "crews" | "away">,
	{ boxes, camera, statuses, live }: Scene,
	{ acts, git }: Pick<Kurowire, "acts" | "git">,
): { readonly kurowire: Kurowire; readonly still: Still } {
	const [now] = useState(() => new NowStore<Still["now"]["value"]>({ data, selected, crews, hinted, away }));
	useLayoutEffect(() => now.set({ data, selected, crews, hinted, away }), [now, data, selected, crews, hinted, away]);
	const [glimpses] = useState(() => new GlimpseStore());
	const [turns] = useState(() => new Turns());
	const offered = useSessionModels(workspace, "new");
	const models = offered.kind === "ready" ? offered.rows : undefined;
	const kurowire = useMemo(
		(): Kurowire => ({
			workspace,
			grid,
			data,
			mayEdit,
			sector,
			selected,
			hinted,
			git,
			acts,
			boxes,
			camera,
			statuses,
			live,
		}),
		[workspace, grid, data, mayEdit, sector, selected, hinted, git, acts, boxes, camera, statuses, live],
	);
	const still = useMemo(
		(): Still => ({ workspace, mayEdit, acts, boxes, camera, statuses, live, now, glimpses, turns, models }),
		[workspace, mayEdit, acts, boxes, camera, statuses, live, now, glimpses, turns, models],
	);
	return { kurowire, still };
}
