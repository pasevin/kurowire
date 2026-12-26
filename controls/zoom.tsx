// Bottom right: the zoom, and a map of the sector that moves the view.

import { IconButton } from "@earendil-works/elanor-react";
import { AutoAwesomeIcon } from "@earendil-works/pi-roam/v1/web";
import { useAllCollapsed } from "../collapsed.ts";
import { CollapseIcon, ExpandIcon } from "../icons.tsx";
import { useKurowire } from "../kurowire.ts";
import { useCamera, ZOOM_STEP } from "../stores/camera.ts";
import { percent } from "../words.ts";
import styles from "./controls.module.css";
import { Hint } from "./hint.tsx";
import { Minimap } from "./minimap.tsx";

export function ZoomControls({ onFit, onTidy }: { readonly onFit: () => void; readonly onTidy: () => void }) {
	const { acts, camera, mayEdit } = useKurowire();
	const collapsed = useAllCollapsed();
	const zoom = useCamera(camera, ({ value }) => percent(value.zoom));
	return (
		<div className={styles.zoom} data-kurowire-solid="">
			<Minimap />
			<div className={styles.zoomRow}>
				{mayEdit ? (
					<Hint label="Tidy up" of="tidy">
						<IconButton aria-label="Tidy up" data-kurowire-tidy="" onClick={onTidy}>
							<AutoAwesomeIcon />
						</IconButton>
					</Hint>
				) : null}
				<Hint label={collapsed ? "Open every agent" : "Collapse every agent"} of="collapseAll">
					<IconButton
						aria-label="Collapse every agent"
						aria-pressed={collapsed}
						data-kurowire-all=""
						onClick={() => acts.collapseAll(!collapsed)}
					>
						{collapsed ? <ExpandIcon /> : <CollapseIcon />}
					</IconButton>
				</Hint>
				<Hint label="Zoom out" of="zoomOut">
					<button
						aria-label="Zoom out"
						className={styles.zoomStep}
						onClick={() => camera.zoomBy(1 / ZOOM_STEP)}
						type="button"
					>
						−
					</button>
				</Hint>
				<Hint label="Zoom to 100%" of="zoomReset">
					<button
						className={styles.percent}
						data-kurowire-zoom={zoom}
						onClick={() => camera.zoomBy(1 / camera.value.zoom)}
						type="button"
					>
						{zoom}%
					</button>
				</Hint>
				<Hint label="Zoom in" of="zoomIn">
					<button
						aria-label="Zoom in"
						className={styles.zoomStep}
						onClick={() => camera.zoomBy(ZOOM_STEP)}
						type="button"
					>
						+
					</button>
				</Hint>
				<Hint label="Fit the sector" of="fit">
					<button className={styles.percent} data-kurowire-fit="" onClick={onFit} type="button">
						Fit
					</button>
				</Hint>
			</div>
		</div>
	);
}
