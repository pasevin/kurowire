// What the studio puts into the page it films: programs of the page's own, as text.

/** `studioKept(is)`: what the grid's page keeps in React, the first of it for which `is` says so. */
export const KEPT = `window.studioKept = (is) => {
	const stage = document.querySelector("[data-kurowire-stage]");
	for (let at = stage[Object.keys(stage).find((key) => key.startsWith("__reactFiber$"))]; at; at = at.return)
		for (let hook = at.memoizedState; hook && typeof hook === "object" && "next" in hook; hook = hook.next)
			if (hook.memoizedState && typeof hook.memoizedState === "object" && is(hook.memoizedState)) return hook.memoizedState;
	throw new Error("studio: not found in the page");
};`;

/** A cursor people can follow: the browser's own is in no picture. */
export const CURSOR = `(() => {
	if (document.getElementById("studio-cursor") !== null) return;
	const cursor = document.createElement("div");
	cursor.id = "studio-cursor";
	cursor.innerHTML = '<svg width="26" height="30" viewBox="0 0 26 30"><path d="M3 2l17 15.5-8 .7 4.6 8.9-3.7 1.9-4.5-9L3 25z" fill="#fff" stroke="#05070b" stroke-width="1.6" stroke-linejoin="round"/></svg>';
	cursor.style.cssText = "position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;will-change:transform;opacity:0;transition:opacity 200ms;filter:drop-shadow(0 2px 5px rgb(0 0 0 / 50%))";
	document.body.append(cursor);
	addEventListener("pointermove", (event) => {
		cursor.style.opacity = "1";
		cursor.style.transform = "translate(" + (event.clientX - 3) + "px," + (event.clientY - 2) + "px)";
	}, true);
	addEventListener("pointerdown", () => { cursor.firstChild.style.scale = "0.84"; cursor.firstChild.style.transition = "scale 90ms"; }, true);
	addEventListener("pointerup", () => { cursor.firstChild.style.scale = "1"; }, true);
})()`;

/** Zooms the grid's own camera at `at`, `by` in all, in `ms`: as far with each picture painted as it should be by then. */
export const zoom = (at: { readonly x: number; readonly y: number }, by: number, ms: number) => `(async () => {
	const camera = studioKept((one) => typeof one.zoomBy === "function");
	const view = document.querySelector("[data-kurowire-stage]").getBoundingClientRect();
	const at = { x: ${at.x} - view.left, y: ${at.y} - view.top };
	const from = { ...camera.value };
	await new Promise((done) => {
		let began;
		const step = (now) => {
			began ??= now;
			const part = Math.min(1, (now - began) / ${ms});
			const eased = part < 0.5 ? 4 * part ** 3 : 1 - (-2 * part + 2) ** 3 / 2;
			camera.value = from;
			camera.zoomBy(Math.exp(${Math.log(by)} * eased), at);
			if (part < 1) requestAnimationFrame(step);
			else done(true);
		};
		requestAnimationFrame(step);
	});
})()`;

/** `studioAt(seconds)`: the page as it is so long after `noon`: its clock, and whatever moves by itself on it. */
export const clockFrom = (noon: number) => `(() => {
	window.studioAt = (seconds) => {
		Date.now = () => ${noon} + seconds * 1_000;
		for (const one of document.getAnimations()) {
			if (one.effect?.getComputedTiming().iterations !== Infinity) { one.finish(); continue; }
			if (one.playState !== "paused") one.pause();
			one.currentTime = 6_000 + seconds * 1_000;
		}
		return new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(true))));
	};
})()`;

/**
 * `studioView`: holds the grid's view, to put it exactly where a picture wants it. What a card says from afar comes when
 * it is told to, not when the view rests; and what was to be read stays there.
 */
export const HELD_VIEW = `(() => {
	const stage = document.querySelector("[data-kurowire-stage]");
	const camera = studioKept((one) => typeof one.zoomBy === "function");
	const live = studioKept((one) => typeof one.want === "function" && typeof one.drop === "function");
	const from = { ...camera.value };
	let far = false;
	Object.defineProperty(camera, "far", { get: () => far, set() {} });
	const want = live.want.bind(live);
	live.want = (id, wanted) => { if (wanted) want(id, true); };
	// How finely the ground is lined changes with what is said on it, not at a zoom of its own.
	const unit = 80;
	window.studioView = {
		now: () => from,
		at(view, layer) {
			far = layer === "far";
			camera.set(view);
			const size = (far ? unit : unit / 4) * view.zoom;
			stage.style.backgroundSize = size + "px " + size + "px";
		},
		shown: () => [...document.querySelectorAll('[data-kurowire-card][data-kind="agent"] [data-shows]')].every((one) => one.dataset.shows === "shown"),
	};
})()`;

/** Has every message say it is `time`: a night passes in a second here. */
export const clockStuckAt = (time: string) => `(() => {
	const { get } = Object.getOwnPropertyDescriptor(Intl.DateTimeFormat.prototype, "format");
	Object.defineProperty(Intl.DateTimeFormat.prototype, "format", {
		get() {
			const { hour, year } = this.resolvedOptions();
			return hour !== undefined && year === undefined ? () => "${time}" : get.call(this);
		},
	});
	Date.prototype.toLocaleTimeString = () => "${time}";
})()`;
