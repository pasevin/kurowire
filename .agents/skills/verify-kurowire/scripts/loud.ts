// A theme nobody is offered: all that one can say is as loud as it gets, so whatever keeps its usual look in it has a value of its
// own. And a second one in which all of that is something else again, to have the page itself say what that is.

import type { Colour, Theme } from "../../../../themes/theme.ts";

const SPOKEN = "Georgia, serif";

export const loud: Theme = {
	id: "loud",
	name: "Loud",
	hint: "To see what a theme can't reach.",
	scheme: "light",
	grounds: {
		ground: "#ffd6ec",
		paper: "#fff38a",
		side: "#c8ffd8",
		skeleton: "#ffb3d9",
		soft: ["#9ff1ff", "#7fe6f8", "#5fd9ef"],
		inverse: ["#0b3d0b", "#145214", "#062806"],
	},
	letters: { strong: "#3a005c", quiet: "#7a2e00", onFill: "#ffffff", onSoft: "#00324d", onInverse: "#ffff66" },
	lines: { strong: "#ff0055", quiet: "#00a86b", card: "#0044ff", wire: "#ff6a00", bar: "#9900ff" },
	accent: {
		letters: "#0033cc",
		fill: ["#0033cc", "#0044ee", "#002299"],
		soft: ["#cfe0ff", "#b5cfff", "#9bbdff"],
		onSoft: "#001f80",
	},
	bad: {
		letters: "#c40000",
		fill: ["#c40000", "#e00000", "#990000"],
		soft: ["#ffd0d0", "#ffb8b8", "#ff9f9f"],
		onSoft: "#800000",
	},
	good: {
		letters: "#006b1a",
		fill: ["#006b1a", "#008522", "#004d12"],
		soft: ["#caffd6", "#aef7bf", "#92eea8"],
		onSoft: "#004010",
	},
	warn: {
		letters: "#8a4b00",
		fill: ["#8a4b00", "#a85c00", "#6b3a00"],
		soft: ["#ffe0b0", "#ffd28f", "#ffc46e"],
		onSoft: "#5c3200",
	},
	switch: { track: "#ff66b3", knob: "#ffffff" },
	hues: ["#0055ff", "#ff0033", "#00994d", "#8800ff", "#008c99", "#b36b00"],
	tints: {
		red: "#ff0033",
		orange: "#ff6a00",
		yellow: "#c9a600",
		green: "#00994d",
		teal: "#00a3b3",
		blue: "#0055ff",
		violet: "#8800ff",
		pink: "#ff00aa",
	},
	operator: "#d6006f",
	code: {
		text: "#1a0033",
		comment: "#7a2e00",
		function: "#8a4b00",
		keyword: "#d6006f",
		number: "#006b1a",
		punctuation: "#3a005c",
		string: "#c40000",
		type: "#8800ff",
		variable: "#0033cc",
	},
	kuro: {
		face: "#d6006f",
		awake: "#ffff66",
		asleep: "#ffb3d9",
		eyes: "#00ffee",
		calls: "#ff6a00",
		hurt: "#0b3d0b",
		glad: "#9ff1ff",
	},
	large: { ground: "#e8ffef", paper: "#fffbd0", strong: "#2a0044", quiet: "#7a2e00", code: "#1a0033" },
	corners: { cell: "40px", card: "24px", part: "18px", pi: ["10px", "16px", "22px"] },
	grid: "radial-gradient(#ff00aa 1.5px, transparent 2px)",
	sights: "#ff00aa",
	light: {
		glow: "50%",
		breath: "2s",
		liftLow: "2px 2px 0 #ff6a00",
		lift: "6px 6px 0 #00c2ff",
		liftHigh: "12px 12px 0 #ff00aa",
	},
	uplink: { glows: true, pace: "900ms steps(18)", wide: [4, 8], fills: true },
	tint: { edge: "100%", cell: "30%", operator: "35%", note: "40%", far: "80%" },
	words: {
		spacing: "0.02em",
		heading: { font: `700 14px/1.3 ${SPOKEN}`, colour: "#d6006f", spacing: "0.2em", case: "uppercase" },
		uplink: `700 13px/1.4 ${SPOKEN}`,
	},
};

const HEX = /#[0-9a-f]{6}/gu;
/** The colour across from it: none in `loud` is its own. */
const across = (colour: string): Colour =>
	`#${[1, 3, 5].map((at) => (255 - Number.parseInt(colour.slice(at, at + 2), 16)).toString(16).padStart(2, "0")).join("")}`;
/** What `said` says, with every colour in it the one across. */
function turned<T>(said: T): T {
	if (typeof said === "string") {
		return said.replaceAll(HEX, across) as T;
	}
	if (Array.isArray(said)) {
		return said.map(turned) as T;
	}
	return typeof said === "object" && said !== null
		? (Object.fromEntries(Object.entries(said).map(([name, value]) => [name, turned(value)])) as T)
		: said;
}

/** All of `loud` once more, and nothing as it is there: its corners next to none, its shadows and letters others. */
export const louder: Theme = {
	...turned(loud),
	corners: { cell: "1px", card: "1px", part: "1px", pi: ["1px", "1px", "1px"] },
	light: {
		glow: "10%",
		breath: "5s",
		liftLow: "1px 1px 0 #00aa55",
		lift: "3px 3px 0 #aa5500",
		liftHigh: "5px 5px 0 #5500aa",
	},
	words: {
		spacing: "0.05em",
		heading: { font: "400 11px/1.6 Courier, monospace", colour: "#29ff90", spacing: "0.05em", case: "none" },
		uplink: "400 11px/1.6 Courier, monospace",
	},
};
