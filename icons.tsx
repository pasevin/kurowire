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
/**
 * All of Kuro in lines, as thin as the letters beside it: for an agent's name in a line. Half a pixel lower in the 16 it has
 * there, where the lines fall on whole pixels.
 */
export const KuroLineIcon = () => (
	<svg aria-hidden="true" fill="none" height={SIZE} viewBox="0 -.625 20 20" width={SIZE}>
		<path
			d="M3.250 2.250h13.500v7h-13.500ZM10 9.250V12.500M1.500 12.500h17M4.300 14.600L2.600 18M8.200 14.600L7.500 18M11.800 14.600L12.500 18M15.700 14.600L17.400 18"
			stroke="currentColor"
			strokeWidth="1.5"
		/>
		<path d="M5.900 4.750h2v2h-2ZM12.100 4.750h2v2h-2Z" fill="currentColor" />
	</svg>
);
/** An agent that may spawn others and open sectors. */
export const OperatorIcon = () => <AgentIcon color="var(--kurowire-operator)" />;

/** All that can be done with what one is inside of, on a phone. */
export const MoreVertIcon = () => (
	<Icon path="M479.79-192Q450-192 429-213.21t-21-51Q408-294 429.21-315t51-21Q510-336 531-314.79t21 51Q552-234 530.79-213t-51 21Zm0-216Q450-408 429-429.21t-21-51Q408-510 429.21-531t51-21Q510-552 531-530.79t21 51Q552-450 530.79-429t-51 21Zm0-216Q450-624 429-645.21t-21-51Q408-726 429.21-747t51-21Q510-768 531-746.79t21 51Q552-666 530.79-645t-51 21Z" />
);

/** A sector: one part of a field, filled in its colour. */
export const SectorIcon = () => (
	<svg aria-hidden="true" fill="none" height={SIZE} viewBox="0 0 20 20" width={SIZE}>
		<path d="M5.500 3.100H10V10H3.100V5.500A2.400 2.400 0 0 1 5.500 3.100Z" fill="currentColor" />
		<g stroke="currentColor" strokeWidth="1.300">
			<rect height="13.700" rx="2.500" width="13.700" x="3.150" y="3.150" />
			<path d="M10 3.200V16.800M3.200 10H16.800" />
		</g>
	</svg>
);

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

/** Two notes, apart. */
export const UngroupIcon = () => (
	<svg aria-hidden="true" fill="none" height={SIZE} viewBox="0 0 20 20" width={SIZE}>
		<g stroke="currentColor" strokeWidth="1.5">
			<rect height="6.500" rx="1" width="6.500" x="2.750" y="2.750" />
			<rect height="6.500" rx="1" width="6.500" x="10.750" y="10.750" />
		</g>
		<path
			d="M12.500 7.500 16.800 3.200M13.400 3.200h3.400v3.400M7.500 12.500 3.200 16.800M6.600 16.800H3.200v-3.400"
			stroke="currentColor"
			strokeWidth="1.300"
		/>
	</svg>
);

/** What is asked of the person. */
export const QuestionIcon = () => (
	<svg aria-hidden="true" fill="none" height={SIZE} viewBox="0 0 20 20" width={SIZE}>
		<circle cx="10" cy="10" r="7.25" stroke="currentColor" strokeWidth="1.5" />
		<path
			d="M7.9 8.1c0-1.2.95-2 2.15-2s2.1.75 2.1 1.85c0 1.5-2.05 1.55-2.05 3.05"
			stroke="currentColor"
			strokeLinecap="round"
			strokeWidth="1.5"
		/>
		<circle cx="10.05" cy="13.6" fill="currentColor" r=".95" />
	</svg>
);

/** What the agent would take. */
export const SuggestedIcon = () => (
	<Icon path="M479.79-96Q450-96 429-117.15T408-168h144q0 30-21.21 51t-51 21ZM336-216v-72h288v72H336Zm-15-120q-62-38-95.5-102.5T192-576q0-120 84-204t204-84q120 0 204 84t84 204q0 73-33.5 137.5T639-336H321Zm23-72h272q38-31 59-75t21-93q0-90.33-62.77-153.16-62.77-62.84-153-62.84Q390-792 327-729.16 264-666.33 264-576q0 49 21 93t59 75Zm136 0Z" />
);

export const ClockIcon = () => (
	<Icon path="m614-310 51-51-149-149v-210h-72v240l170 170ZM480-96q-79.38 0-149.19-30T208.5-208.5Q156-261 126-330.96t-30-149.5Q96-560 126-630q30-70 82.5-122t122.46-82q69.96-30 149.5-30t149.55 30.24q70 30.24 121.79 82.08 51.78 51.84 81.99 121.92Q864-559.68 864-480q0 79.38-30 149.19T752-208.5Q700-156 629.87-126T480-96Zm0-384Zm.48 312q129.47 0 220.5-91.5Q792-351 792-480.48q0-129.47-91.02-220.5Q609.95-792 480.48-792 351-792 259.5-700.98 168-609.95 168-480.48 168-351 259.5-259.5T480.48-168Z" />
);
export const StopIcon = () => <Icon path="M336-624v288-288Zm-72 360v-432h432v432H264Zm72-72h288v-288H336v288Z" />;
export const DotIcon = () => (
	<Icon path="M480-320q-66 0-113-47t-47-113q0-66 47-113t113-47q66 0 113 47t47 113q0 66-47 113t-113 47Z" />
);
export const CollapseIcon = () => <Icon path="M432-432v240h-72v-168H192v-72h240Zm168-336v168h168v72H528v-240h72Z" />;
export const ExpandIcon = () => <Icon path="M240-240v-240h72v168h168v72H240Zm408-240v-168H480v-72h240v240h-72Z" />;

/** How the page looks. */
export const ThemeIcon = () => (
	<Icon path="M480-96q-79 0-149-30t-122.5-82.5Q156-261 126-331T96-480q0-80 30.5-149.5t84-122Q264-804 335.5-834T488-864q78 0 146.5 27T754-763q51 47 80.5 110T864-518q0 96-67 163t-163 67h-68q-8 0-14 5t-6 13q0 15 15 25t15 53q0 37-27 66.5T480-96Zm0-384Zm-216 36q25 0 42.5-17.5T324-504q0-25-17.5-42.5T264-564q-25 0-42.5 17.5T204-504q0 25 17.5 42.5T264-444Zm120-144q25 0 42.5-17.5T444-648q0-25-17.5-42.5T384-708q-25 0-42.5 17.5T324-648q0 25 17.5 42.5T384-588Zm192 0q25 0 42.5-17.5T636-648q0-25-17.5-42.5T576-708q-25 0-42.5 17.5T516-648q0 25 17.5 42.5T576-588Zm120 144q25 0 42.5-17.5T756-504q0-25-17.5-42.5T696-564q-25 0-42.5 17.5T636-504q0 25 17.5 42.5T696-444ZM480-168q11 0 17.5-8.5T504-192q0-16-15-28t-15-50q0-38 26.5-64t64.5-26h69q66 0 112-46t46-112q0-115-88.5-194.5T488-792q-134 0-227 91t-93 221q0 130 91 221t221 91Z" />
);
export const CopyIcon = () => (
	<Icon path="M360-240q-29.7 0-50.85-21.15Q288-282.3 288-312v-480q0-29.7 21.15-50.85Q330.3-864 360-864h384q29.7 0 50.85 21.15Q816-821.7 816-792v480q0 29.7-21.15 50.85Q773.7-240 744-240H360Zm0-72h384v-480H360v480ZM216-96q-29.7 0-50.85-21.15Q144-138.3 144-168v-552h72v552h456v72H216Zm144-216v-480 480Z" />
);
export const SaveIcon = () => (
	<Icon path="M816-672v456q0 29.7-21.15 50.85Q773.7-144 744-144H216q-29.7 0-50.85-21.15Q144-186.3 144-216v-528q0-29.7 21.15-50.85Q186.3-816 216-816h456l144 144Zm-72 30L642-744H216v528h528v-426ZM480-252q45 0 76.5-31.5T588-360q0-45-31.5-76.5T480-468q-45 0-76.5 31.5T372-360q0 45 31.5 76.5T480-252ZM264-552h336v-144H264v144Zm-48-77v413-528 115Z" />
);
/** To be there for later: what is on the grid, as a protocol. */
export const SavePlanIcon = () => (
	<Icon path="M240-144v-600q0-30.11 21-51.56Q282-817 312-816h216v72H312v493l168-67 168 67v-277h72v384l-240-96-240 96Zm72-600h216-216Zm372 132v-72h-72v-72h72v-72h72v72h72v72h-72v72h-72Z" />
);
export const RestoreIcon = () => (
	<Icon path="M444-312h72v-150l57 57 51-51-144-144-144 144 51 51 57-57v150ZM312-144q-29.7 0-50.85-21.15Q240-186.3 240-216v-480h-48v-72h192v-48h192v48h192v72h-48v479.57Q720-186 698.85-165T648-144H312Zm336-552H312v480h336v-480Zm-336 0v480-480Z" />
);
export const PlayIcon = () => <Icon path="M336-216v-528l408 264-408 264Zm73-265Zm-1 133 204-132-204-132v264Z" />;
export const FreezeIcon = () => (
	<Icon path="M444-261 341-158q-11 11-25.5 11T290-158q-11-11-11-25.5t11-25.5l154-153v-82h-82L208-290q-11 11-25.5 11T157-290q-11-11-11-25.5t11-25.5l104-103H131q-14 0-24.5-10.5T96-480q0-14 10.5-25t25.5-11h129L158-618q-11-11-11-25.5t11-25.5q11-11 25.5-11t25.5 11l153 153h82v-82L290-750q-11-11-11-25.5t11-25.5q11-11 25.5-11t25.5 11l103 102v-129q0-14 10.5-25t25.5-11q14 0 25 11t11 25v129l102-103q11-11 25.5-11t25.5 11q11 11 11 25.5T669-751L516-598v82h82l152-153q11-11 25.5-11t25.5 11q11 11 11 25.5T801-618L699-516h129q14 0 25 11t11 25q0 15-11 25.5T828-444H699l103 103q11 11 11 25.5T802-290q-11 11-25.5 11T751-290L598-444h-82v82l153 154q11 11 11 25.5T669-157q-11 11-25.5 11T618-157L516-261v130q0 14-11 24.5T480-96q-15 0-25.5-10.5T444-132v-129Z" />
);
