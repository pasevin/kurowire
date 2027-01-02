// An agent's session as Pi has it, with what other agents said in lines, as on its card.

import type { SessionId } from "@earendil-works/pi-roam/v1";
import { useMainConversation } from "@earendil-works/pi-roam/v1/web/sessions";
import type { ReactNode } from "react";
import { WithOpened } from "../cards/from-agent.tsx";
import { FromAgents } from "../cards/from-agents.tsx";

/** `children`: the session of agent `id`. */
export function WithLines({ id, children }: { readonly id: SessionId; readonly children: ReactNode }) {
	const main = useMainConversation(id);
	return (
		<WithOpened>
			{children}
			{main.kind === "ready" ? <FromAgents id={id} main={main.main} /> : null}
		</WithOpened>
	);
}
