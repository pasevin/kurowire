// Icons Pi's own set for plugins leaves out, drawn as it draws them. Google's Material Symbols, Apache-2.0
// (https://github.com/google/material-design-icons).

const icon = (d: string, color?: string) =>
	function Icon() {
		return (
			<svg
				aria-hidden="true"
				fill="currentColor"
				height="20"
				style={color === undefined ? undefined : { color }}
				viewBox="0 -960 960 960"
				width="20"
			>
				<path d={d} />
			</svg>
		);
	};

/** A cell: agents that all reach each other. */
export const CellIcon = icon(
	"m390-96-68-116H183L93-364l68-116-69-116 90-152h139l69-116h180l69 116h139l90 152-69 116 68 116-90 152H638L570-96H390Zm249-420h98l47-80-47-80h-98l-48 80 48 80ZM431-400h98l47-80-47-80h-98l-47 80 47 80Zm0-232h98l47-80-47-80h-98l-47 80 47 80ZM223-516h98l48-80-48-80h-98l-47 80 47 80Zm0 232h99l47-80-47-80h-98l-48 80 47 80Zm208 116h98l47-80-47-80h-98l-47 80 47 80Zm208-116h98l47-80-47-80h-98l-48 80 48 80Z",
);

const ROBOT =
	"M192-144v-192q0-29.7 21.16-50.85Q234.32-408 264.04-408h432.24Q726-408 747-386.85T768-336v192H192Zm179.75-312Q297-456 244.5-508.71T192-636.21q0-74.79 52.68-127.29Q297.37-816 372.11-816h216.14q74.75 0 127.25 52.71t52.5 127.5q0 74.79-52.68 127.29Q662.63-456 587.89-456H371.75ZM264-216h432v-120H264v120Zm108-312h216q45 0 76.5-31.5T696-636q0-45-31.5-76.5T588-744H372q-45 0-76.5 31.5T264-636q0 45 31.5 76.5T372-528Zm-.21-72q15.21 0 25.71-10.29t10.5-25.5q0-15.21-10.29-25.71t-25.5-10.5q-15.21 0-25.71 10.29t-10.5 25.5q0 15.21 10.29 25.71t25.5 10.5Zm216 0q15.21 0 25.71-10.29t10.5-25.5q0-15.21-10.29-25.71t-25.5-10.5q-15.21 0-25.71 10.29t-10.5 25.5q0 15.21 10.29 25.71t25.5 10.5Z";
export const AgentIcon = icon(ROBOT);
/** An agent that may spawn others and open sectors. */
export const OperatorIcon = icon(ROBOT, "var(--semantic-color-text-information)");

export const NotesIcon = icon(
	"M288-168v-432q0-30.08 21-51.04T360-672h432q29.7 0 50.85 21.15Q864-629.7 864-600v312L672-96H360q-29.7 0-50.85-21.15Q288-138.3 288-168ZM98-703q-5-29 12.5-54t46.5-30l425-76q29-5 53.5 12.5T665-804l11 60h-73l-9-48-425 76 47 263v228q-16-7-27.5-21.08Q177-260.16 174-278L98-703Zm262 103v432h264v-168h168v-264H360Zm216 216Z",
);

export const CollapseIcon = icon("M432-432v240h-72v-168H192v-72h240Zm168-336v168h168v72H528v-240h72Z");
export const ExpandIcon = icon("M240-240v-240h72v168h168v72H240Zm408-240v-168H480v-72h240v240h-72Z");
