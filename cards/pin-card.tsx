// The card of a note, or of another thing of the project.

import { Menu } from "@earendil-works/elanor-react";
import { DescriptionIcon, useKindIcon } from "@earendil-works/pi-roam/v1/web";
import { createElement, memo, useState } from "react";
import { useCollapsed } from "../collapsed.ts";
import { NotesIcon } from "../icons.tsx";
import { useStill } from "../kurowire.ts";
import { PinItems } from "../menus.tsx";
import { DotsMenu } from "../parts/dots-menu.tsx";
import { Hosted } from "../parts/hosted.tsx";
import { ScopeMark, ScopeTag } from "../scope.tsx";
import type { Pin } from "../shapes.ts";
import { useBox } from "../stores/boxes.ts";
import { useCamera } from "../stores/camera.ts";
import { useLive } from "../stores/live.ts";
import styles from "./cards.module.css";
import afar from "./pin-card.module.css";
import { Shell } from "./shell.tsx";

export const PinCard = memo(function PinCardView({ pin }: { readonly pin: Pin }) {
	const { boxes, camera, live, mayEdit, workspace } = useStill();
	const { id, kind, name, thing } = pin;
	const box = useBox(boxes, id);
	const shows = useLive(live, id);
	const isFar = useCamera(camera, ({ far }) => far);
	const collapsed = useCollapsed({ id, kind: "pin" });
	const [piece, setPiece] = useState<readonly string[]>([]);
	if (box === undefined) {
		return null;
	}
	return (
		<Shell
			box={box}
			collapsed={collapsed}
			cover={null}
			far={<FarPin pin={pin} />}
			head={
				<>
					<span className={styles.pinIcon}>
						<PinIcon kind={kind} />
					</span>
					<strong className={styles.name}>
						<span>{name}</span>
						<ScopeTag pin={pin} />
					</strong>
				</>
			}
			id={id}
			isFar={isFar}
			kind="pin"
			menu={
				mayEdit ? (
					<DotsMenu handle="menu" label={`${name}'s menu`}>
						<PinItems menu={Menu} pin={pin} />
					</DotsMenu>
				) : null
			}
			name={name}
			shows={shows}
			tone="idle"
		>
			{shows === "none" || collapsed ? null : (
				<Hosted onPiece={setPiece} piece={piece} thing={thing} workspace={workspace} />
			)}
		</Shell>
	);
});

/** What kind of thing it is: a note's own icon, else the one Pi has for it. */
function PinIcon({ kind }: { readonly kind: Pin["kind"] }) {
	const iconOf = useKindIcon();
	return kind === "pi.markdown-documents.document" ? <DescriptionIcon /> : createElement(iconOf(kind));
}

function FarPin({ pin: { name, scope } }: { readonly pin: Pin }) {
	return (
		<div className={afar.farPin}>
			<div className={afar.farHead}>
				<span className={afar.farNote}>
					<NotesIcon />
				</span>
				<strong className={afar.farName}>{name}</strong>
			</div>
			<ScopeMark scope={scope} />
		</div>
	);
}
