// The library's own page: the roles and protocols every grid offers, and the way to delete the ones saved here.

import { type ThingViewProps, useAction } from "@earendil-works/pi-roam/v1/web";
import type { LibraryKind } from "./contract.ts";
import { Sketch } from "./dialogs.tsx";
import styles from "./kurowire.module.css";
import { ownFirst } from "./library.ts";
import { sure } from "./sure.ts";

export const LIBRARY_READ = ["roles", "protocols"] as const;

export function LibraryScreen({ held }: ThingViewProps<typeof LibraryKind, typeof LIBRARY_READ>) {
	const { roles, protocols } = held.data;
	const edit = held.can.edit;
	const action = useAction(held);
	const mine = (id: string) => edit !== undefined && !id.startsWith("kurowire:");
	return (
		<div className={styles.library} data-kurowire-library="">
			<p className={styles.muted}>
				Places to start from, on every Kurowire grid. Change anything once it is there, and save your own: a role
				from an agent's dialog, a protocol from a grid.
			</p>
			<h2>Protocols</h2>
			<div className={styles.gallery}>
				{ownFirst(protocols).map((plan) => (
					<article className={styles.plan} key={plan.id}>
						<div className={styles.planPress}>
							<Sketch plan={plan} />
							<strong>{plan.name}</strong>
							<span>{plan.description}</span>
						</div>
						{mine(plan.id) ? (
							<button
								className={styles.textButton}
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
							{role.name} {role.operator ? <span className={styles.operator}>Operator</span> : null}
						</strong>
						<p className={styles.muted}>
							{role.brief ||
								"No brief. An operator can spawn agents and arrange the grid; what it does with that is yours to say."}
						</p>
						{mine(role.id) ? (
							<button
								className={styles.textButton}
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
