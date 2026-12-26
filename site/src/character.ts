// Kuro as large as the character is drawn: every part stands where it stands in 黒 (Dela Gothic One). What is new is that
// it wakes up. Asleep, its eyes are the strokes that are there anyway. `../../kuro.ts` has the small one of the app.
//
// The page, the film, the README's header and the press folder draw it from here. kuro.ts beside this brings it to life.

/** A rectangle as a path. */
export const box = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}v${h}h${-w}Z`;

/** All of it, and where in there the middle of each eye is. */
export const VIEW = "14 17 968 750";
export const EYES = [
	[335.5, 176.5],
	[666.5, 176.5],
] as const;
export const HEAD = box(68, 17, 866, 323);
/** Neck, arms and shoulders, in one line around them. */
export const TRUNK = "M397 330V357H80V439H397V456H38V564H964V456H605V439H922V357H605V330Z";
/** The four dots of the character, which it stands on. */
export const FEET = [
	"M108 578Q167 583 255 583Q266 584 287 584Q283 642 275 682Q267 721 251 767Q129 749 14 739Q54 697 73 662Q92 627 108 578Z",
	"M467 580L478 632Q495 704 503 754Q404 754 302 765Q308 639 307 587Q359 588 467 580Z",
	"M656 575Q676 608 698 656Q719 705 733 754Q644 753 535 765Q526 719 513 666Q500 613 491 588Q600 582 656 575Z",
	"M844 564L856 564L896 614Q946 675 982 725Q886 738 777 764Q757 722 734 678Q712 633 686 590Q786 576 844 564Z",
] as const;

/** What an eye is made of, around its middle: open, what lies over it when it is closed, and what it looks with. */
export const EYE = {
	open: box(-61.5, -57.5, 123, 115),
	/** Closed, only its upper and its lower edge are left: two strokes of the character. */
	lid: box(-63, -38.5, 126, 77),
	strokes: box(-61.5, -57.5, 123, 19) + box(-61.5, 38.5, 123, 19),
	pupil: box(-31, -31, 62, 62),
	glint: box(-22, -22, 17, 17),
	glad: "M-66 44L0 -34L66 44L51 59L0 -2L-51 59Z",
	wide: box(-74, -78, 148, 150),
	hurt: "M-58 -43L-43 -58L0 -15L43 -58L58 -43L15 0L58 43L43 58L0 15L-43 58L-58 43L-15 0Z",
} as const;
/** How far a pupil goes to each side, and up and down. */
export const REACH = [28, 24] as const;

/** One arm beside the head, waving: its upper end turns around where it leaves the shoulders. */
export const WAVES = box(-41, 64, 82, 300);

/** The character as SVG, asleep until something says otherwise (style/kuro.css, kuro.ts). */
export const character = (className = "kuro") =>
	`<svg class="${className}" viewBox="${VIEW}" aria-hidden="true" data-kuro><g>${FEET.map((d) => `<path d="${d}"/>`).join("")}</g><g class="trunk"><path d="${TRUNK}"/><path d="${HEAD}"/>${EYES.map(
		([x, y]) =>
			`<g transform="translate(${x} ${y})"><path class="ground open" d="${EYE.open}"/><g class="look"><path d="${EYE.pupil}"/><path class="ground" d="${EYE.glint}"/></g><path class="lid" d="${EYE.lid}"/><path class="ground strokes" d="${EYE.strokes}"/><path class="ground glad" d="${EYE.glad}"/></g>`,
	).join("")}</g></svg>`;
