// Which agents see a note, as the page says it: a tag beside its name, as an agent's role is, and the choice of it.

import { Menu } from "@earendil-works/elanor-react";
import { CheckIcon, LanIcon, LinkIcon, PublicIcon } from "@earendil-works/pi-roam/v1/web";
import { type ComponentType, memo } from "react";
import shared from "./kurowire.module.css";
import { useKurowire, useStill } from "./kurowire.ts";
import type { Parts } from "./menus.tsx";
import styles from "./scope.module.css";
import type { NoteScope, Pin, Settings } from "./shapes.ts";

export const SCOPES: Readonly<
	Record<NoteScope, { readonly label: string; readonly hint: string; readonly Icon: ComponentType }>
> = {
	global: { label: "Global", hint: "Every agent on every grid, in any project", Icon: PublicIcon },
	grid: { label: "Grid", hint: "Every agent on this grid", Icon: LanIcon },
	linked: { label: "Linked", hint: "Agents with an uplink to it, and operators", Icon: LinkIcon },
};
/** The widest first. */
export const SCOPE_ORDER = ["global", "grid", "linked"] as const satisfies readonly NoteScope[];
/** Who writes in a note such agents see, where that isn't all of them. */
export function writersOf(scope: NoteScope, { agentsEditGlobals }: Settings): string {
	if (scope !== "global") {
		return "";
	}
	return agentsEditGlobals ? "Agents here may edit it." : "Only you edit it.";
}

/** Who sees a note, for a person who may only look, or from too far away to press. */
export const ScopeMark = ({ scope }: { readonly scope: NoteScope }) => {
	const { label, hint, Icon } = SCOPES[scope];
	return (
		<span className={styles.scope} data-kurowire-scope={scope} title={hint}>
			<Icon />
			{label}
		</span>
	);
};

/** As `ScopeMark`; a press on it says otherwise. */
export const ScopeTag = memo(function ScopeTagView({ pin }: { readonly pin: Pin }) {
	const { mayEdit } = useStill();
	const { label, hint, Icon } = SCOPES[pin.scope];
	if (!mayEdit) {
		return <ScopeMark scope={pin.scope} />;
	}
	return (
		<Menu.Root>
			<Menu.Trigger
				render={
					<button
						aria-label={`${pin.name} is visible to: ${hint}`}
						className={styles.scope}
						data-kurowire-scope={pin.scope}
						// The head it stands in drags the card, and opens it large.
						onDoubleClick={(event) => event.stopPropagation()}
						onPointerDown={(event) => event.stopPropagation()}
						title={hint}
						type="button"
					>
						<Icon />
						{label}
					</button>
				}
			/>
			<Menu.Portal>
				<Menu.Positioner align="start">
					<Menu.Popup className={shared.menu} data-kurowire-look="">
						<ScopeItems menu={Menu} pin={pin} />
					</Menu.Popup>
				</Menu.Positioner>
			</Menu.Portal>
		</Menu.Root>
	);
});

export function ScopeItems({ pin, menu: M }: { readonly pin: Pin; readonly menu: Parts }) {
	// A right click's menu stands outside the cards.
	const { acts, data } = useKurowire();
	return (
		<M.Group>
			<M.GroupLabel>Visible to</M.GroupLabel>
			{SCOPE_ORDER.map((scope) => {
				const { label, hint, Icon } = SCOPES[scope];
				const on = pin.scope === scope;
				const writers = writersOf(scope, data.settings);
				return (
					<M.Item
						data-kurowire-scope-of={scope}
						icon={on ? <CheckIcon /> : <Icon />}
						key={scope}
						onClick={() => on || acts.scope(pin.id, scope)}
					>
						<span className={styles.hinted}>
							{label}
							<small>{writers === "" ? hint : `${hint}. ${writers}`}</small>
						</span>
					</M.Item>
				);
			})}
		</M.Group>
	);
}
