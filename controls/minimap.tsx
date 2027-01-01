// A map of the sector: every card as a mark in the colour of how its agent does, and the view, which goes where one points.

import { type PointerEvent, useMemo } from "react";
import { type Box, boundsOf, centreOf } from "../geometry.ts";
import { doing, useKurowire } from "../kurowire.ts";
import { useBoxesCalmly } from "../stores/boxes.ts";
import { useCamera } from "../stores/camera.ts";
import { useStatuses } from "../stores/statuses.ts";
import { sure } from "../sure.ts";
import styles from "./controls.module.css";

const MAP = { w: 188, h: 116 };

export function Minimap() {
	const kurowire = useKurowire();
	const { boxes, camera, selected, data, statuses } = kurowire;
	const all = useBoxesCalmly(boxes);
	const { pins, groups } = data;
	const tints = useMemo(
		() => new Map<string, string | undefined>([...pins, ...groups].map(({ id, tint }) => [id, tint])),
		[pins, groups],
	);
	useStatuses(statuses);
	useCamera(camera, ({ value }) => value);
	useCamera(camera, ({ size }) => size);
	if (all.length < 2) {
		return null;
	}
	const view = camera.view();
	const bounds = sure(boundsOf([...all, view]));
	const scale = Math.min(MAP.w / bounds.w, MAP.h / bounds.h);
	const [left, top] = [(MAP.w - bounds.w * scale) / 2, (MAP.h - bounds.h * scale) / 2];
	const at = (box: Box) => ({
		x: left + (box.x - bounds.x) * scale,
		y: top + (box.y - bounds.y) * scale,
		width: box.w * scale,
		height: box.h * scale,
	});
	const go = ({ clientX, clientY, currentTarget }: PointerEvent<SVGSVGElement>) => {
		const map = currentTarget.getBoundingClientRect();
		const x = (clientX - map.left - left) / scale + bounds.x;
		const y = (clientY - map.top - top) / scale + bounds.y;
		const middle = centreOf(camera.view());
		camera.set({ ...camera.value, x: camera.value.x + x - middle.x, y: camera.value.y + y - middle.y });
	};
	const agents = new Set<string>(data.agents.map(({ id }) => id));
	return (
		<svg
			aria-hidden="true"
			className={styles.map}
			height={MAP.h}
			onPointerDown={(event) => {
				event.currentTarget.setPointerCapture(event.pointerId);
				go(event);
			}}
			onPointerMove={(event) => {
				if (event.currentTarget.hasPointerCapture(event.pointerId)) {
					go(event);
				}
			}}
			width={MAP.w}
		>
			{/* Those of a tint together have it from around them: on each of hundreds it would be worked out anew as one moves. */}
			{[...Map.groupBy(all, ({ id }) => tints.get(id))].map(([tint, those]) => (
				<g data-tint={tint} key={tint ?? ""}>
					{those.map((box) => (
						<rect
							{...at(box)}
							data-pin={agents.has(box.id) ? undefined : ""}
							data-selected={selected.has(box.id) ? "" : undefined}
							data-tone={agents.has(box.id) ? doing(kurowire, box.id).tone : "idle"}
							key={box.id}
							rx={1.5}
						/>
					))}
				</g>
			))}
			<rect className={styles.mapView} {...at(view)} rx={2} />
		</svg>
	);
}
