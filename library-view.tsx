// The library's own page: the roles and protocols every grid offers, and the way to delete the ones saved here.

import { type ThingViewProps, useAction } from "@earendil-works/pi-roam/v1/web";
import type { LibraryKind } from "./contract.ts";
import shared from "./kurowire.module.css";
import styles from "./library.module.css";
import { isBuiltIn, ownFirst } from "./library.ts";
import plans from "./protocols.module.css";
import { Sketch } from "./sketch.tsx";
import { sure } from "./sure.ts";

export const LIBRARY_READ = ["roles", "protocols"] as const;

export function LibraryScreen({ held }: ThingViewProps<typeof LibraryKind, typeof LIBRARY_READ>) {
	const { roles, protocols } = held.data;
	const { edit } = held.can;
	const action = useAction(held);
	const mine = (id: string) => edit !== undefined && !isBuiltIn(id);
	return (
		<div className={styles.library} data-kurowire-library="">
			<p className={shared.muted}>
				Places to start from, on every Kurowire grid. Change anything once it is there, and save your own: a role
				from an agent's dialog, a protocol from a grid.
			</p>
			<h2>Protocols</h2>
			<div className={plans.gallery}>
				{ownFirst(protocols).map((plan) => (
					<article className={plans.plan} key={plan.id}>
						<div className={plans.planPress}>
							<Sketch plan={plan} />
							<strong>{plan.name}</strong>
							<span>{plan.description}</span>
						</div>
						{mine(plan.id) ? (
							<button
								className={shared.textButton}
								onClick={() => action.run((ctx) => sure(edit).removeProtocol({ id: plan.id }, ctx))}
								type="button"
							>
								Delete
							</button>
						) : null}
					</article>
				))}
			</div>
			<h2>Roles</h2>
			<ul className={styles.roles}>
				{ownFirst(roles).map((role) => (
					<li key={role.id}>
						<strong>
							{role.name} {role.operator ? <span>Operator</span> : null}
						</strong>
						<p className={shared.muted}>
							{role.brief ||
								"No brief. An operator can spawn agents and arrange the grid; what it does with that is yours to say."}
						</p>
						{mine(role.id) ? (
							<button
								className={shared.textButton}
								onClick={() => action.run((ctx) => sure(edit).removeRole({ id: role.id }, ctx))}
								type="button"
							>
								Delete
							</button>
						) : null}
					</li>
				))}
			</ul>
		</div>
	);
}
