// Icons Pi's own set for plugins leaves out, drawn as it draws them. All but an agent's are Google's Material Symbols,
// Apache-2.0 (https://github.com/google/material-design-icons).

import { GLYPH } from "./kuro.ts";

const SIZE = 20;

/** What is drawn by `path`, in `color` or in that of the words beside it. */
const Icon = ({
	path,
	color,
	viewBox = "0 -960 960 960",
	holes = false,
}: {
	readonly path: string;
	readonly color?: string;
	readonly viewBox?: string;
	/** Whether what lies in a shape is cut out of it. */
	readonly holes?: boolean;
}) => (
	<svg
		aria-hidden="true"
		fill="currentColor"
		height={SIZE}
		style={color === undefined ? undefined : { color }}
		viewBox={viewBox}
		width={SIZE}
	>
		<path d={path} fillRule={holes ? "evenodd" : undefined} />
	</svg>
);

/** A cell: agents that all reach each other. */
export const CellIcon = () => (
	<Icon path="m390-96-68-116H183L93-364l68-116-69-116 90-152h139l69-116h180l69 116h139l90 152-69 116 68 116-90 152H638L570-96H390Zm249-420h98l47-80-47-80h-98l-48 80 48 80ZM431-400h98l47-80-47-80h-98l-47 80 47 80Zm0-232h98l47-80-47-80h-98l-47 80 47 80ZM223-516h98l48-80-48-80h-98l-47 80 47 80Zm0 232h99l47-80-47-80h-98l-48 80 47 80Zm208 116h98l47-80-47-80h-98l-47 80 47 80Zm208-116h98l47-80-47-80h-98l-48 80 48 80Z" />
);

/** Kuro in one colour, its eyes left out: what stands for an agent where nothing says how it does. */
export const AgentIcon = ({ color }: { readonly color?: string }) => (
	<Icon holes={true} path={GLYPH} viewBox="-2 -4.500 38 38" {...(color === undefined ? {} : { color })} />
);
/** An agent that may spawn others and open sectors. */
export const OperatorIcon = () => <AgentIcon color="var(--kurowire-operator)" />;

/** One note, in the colour of its card. */
export const NoteIcon = () => (
	<Icon
		color="var(--semantic-color-text-message-sender-6)"
		path="M336-240h288v-72H336v72Zm0-144h288v-72H336v72ZM263.72-96Q234-96 213-117.15T192-168v-624q0-29.7 21.15-50.85Q234.3-864 264-864h312l192 192v504q0 29.7-21.16 50.85Q725.68-96 695.96-96H263.72ZM528-624v-168H264v624h432v-456H528ZM264-792v189-189 624-624Z"
	/>
);

export const NotesIcon = () => (
	<Icon path="M288-168v-432q0-30.08 21-51.04T360-672h432q29.7 0 50.85 21.15Q864-629.7 864-600v312L672-96H360q-29.7 0-50.85-21.15Q288-138.3 288-168ZM98-703q-5-29 12.5-54t46.5-30l425-76q29-5 53.5 12.5T665-804l11 60h-73l-9-48-425 76 47 263v228q-16-7-27.5-21.08Q177-260.16 174-278L98-703Zm262 103v432h264v-168h168v-264H360Zm216 216Z" />
);

export const ClockIcon = () => (
	<Icon path="m614-310 51-51-149-149v-210h-72v240l170 170ZM480-96q-79.38 0-149.19-30T208.5-208.5Q156-261 126-330.96t-30-149.5Q96-560 126-630q30-70 82.5-122t122.46-82q69.96-30 149.5-30t149.55 30.24q70 30.24 121.79 82.08 51.78 51.84 81.99 121.92Q864-559.68 864-480q0 79.38-30 149.19T752-208.5Q700-156 629.87-126T480-96Zm0-384Zm.48 312q129.47 0 220.5-91.5Q792-351 792-480.48q0-129.47-91.02-220.5Q609.95-792 480.48-792 351-792 259.5-700.98 168-609.95 168-480.48 168-351 259.5-259.5T480.48-168Z" />
);
export const StopIcon = () => <Icon path="M336-624v288-288Zm-72 360v-432h432v432H264Zm72-72h288v-288H336v288Z" />;
export const CircleIcon = () => (
	<Icon path="M480.28-96Q401-96 331-126t-122.5-82.5Q156-261 126-330.96t-30-149.5Q96-560 126-629.5q30-69.5 82.5-122T330.96-834q69.96-30 149.5-30t149.04 30q69.5 30 122 82.5T834-629.28q30 69.73 30 149Q864-401 834-331t-82.5 122.5Q699-156 629.28-126q-69.73 30-149 30Zm-.28-72q130 0 221-91t91-221q0-130-91-221t-221-91q-130 0-221 91t-91 221q0 130 91 221t221 91Zm0-312Z" />
);
export const CollapseIcon = () => <Icon path="M432-432v240h-72v-168H192v-72h240Zm168-336v168h168v72H528v-240h72Z" />;
export const ExpandIcon = () => <Icon path="M240-240v-240h72v168h168v72H240Zm408-240v-168H480v-72h240v240h-72Z" />;
