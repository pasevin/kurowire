// An agent's card: its live conversation under a head saying who it is and what it does. Collapsed, or zoomed out, it says
// how its agent does instead (`glance/`). It renders for its own box, status and data; its conversation only for its
// session, and only where it can be read.

import { Menu } from "@earendil-works/elanor-react";
import { memo } from "react";
import { useCollapsed } from "../collapsed.ts";
import { CrewFold } from "../glance/crew-fold.tsx";
import { Face } from "../glance/face.tsx";
import { Far } from "../glance/far.tsx";
import { GlanceFeed } from "../glance/feed.tsx";
import { Foot } from "../glance/foot.tsx";
import glances from "../glance/glance.module.css";
import { Job } from "../glance/job.tsx";
import { useDoing, useStill } from "../kurowire.ts";
import { AgentItems } from "../menus.tsx";
import { DotsMenu } from "../parts/dots-menu.tsx";
import type { Agent } from "../shapes.ts";
import { useBox } from "../stores/boxes.ts";
import { useCamera } from "../stores/camera.ts";
import { useLive } from "../stores/live.ts";
import { Conversation } from "./conversation.tsx";
import { Shell } from "./shell.tsx";
import { Stubs } from "./stubs.tsx";

export const AgentCard = memo(function AgentCardView({ agent }: { readonly agent: Agent }) {
	const { boxes, camera, live, mayEdit } = useStill();
	const { id, name } = agent;
	const box = useBox(boxes, id);
	const shows = useLive(live, id);
	const isFar = useCamera(camera, ({ far }) => far);
	const collapsed = useCollapsed({ id, kind: "agent" });
	const does = useDoing(id);
	if (box === undefined) {
		return null;
	}
	const { tone } = does;
	const job = <Job agent={agent} working={tone === "working"} />;
	return (
		<Shell
			after={<Stubs of={id} sector={agent.sector} />}
			box={box}
			collapsed={collapsed}
			cover={<div className={glances.small}>{job}</div>}
			far={<Far agent={agent} does={does} />}
			feed={<GlanceFeed id={id} />}
			head={
				<>
					<Face agent={agent} does={does} open={!collapsed} />
					{collapsed ? null : <CrewFold id={id} />}
				</>
			}
			id={id}
			isFar={isFar}
			kind="agent"
			leads={agent.operator}
			menu={
				mayEdit ? (
					<DotsMenu handle="menu" label={`${name}'s menu`}>
						<AgentItems agent={agent} menu={Menu} />
					</DotsMenu>
				) : null
			}
			name={name}
			shows={shows}
			tone={tone}
		>
			{collapsed ? (
				<div className={glances.small}>
					{job}
					<Foot id={id} tone={tone} />
				</div>
			) : null}
			{collapsed || shows === "none" ? null : <Conversation id={id} />}
		</Shell>
	);
});
