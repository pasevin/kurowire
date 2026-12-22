// The library's own page: the roles and blueprints every canvas offers, and the way to delete the ones saved here.

import { type ThingViewProps, useAction } from "@earendil-works/pi-roam/v1/web";
import type { LibraryKind } from "./contract.ts";
import { Sketch } from "./dialogs.tsx";
import styles from "./relay.module.css";

export const LIBRARY_READ = ["roles", "blueprints"] as const;

export function LibraryScreen({ held }: ThingViewProps<typeof LibraryKind, typeof LIBRARY_READ>) {
	const { roles, blueprints } = held.data;
	const edit = held.can.edit;
	const action = useAction(held);
	const mine = (id: string) => edit !== undefined && !id.startsWith("relay:");
	return (
		<div className={styles.library}>
			<p className={styles.muted}>
				Every Relay canvas offers these. Save a role from an agent's dialog, and a blueprint from a canvas.
			</p>
			<h2>Blueprints</h2>
			<div className={styles.gallery}>
				{blueprints.map((plan) => (
					<article className={styles.plan} key={plan.id}>
						<div className={styles.planPress}>
							<Sketch plan={plan} />
							<strong>{plan.name}</strong>
							<span>{plan.description}</span>
						</div>
						{mine(plan.id) ? (
							<button
								className={styles.textButton}
								onClick={() => action.run((ctx) => edit!.removeBlueprint({ id: plan.id }, ctx))}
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
				{roles.map((role) => (
					<li key={role.id}>
						<strong>
							{role.name} {role.lead ? <span className={styles.lead}>Lead</span> : null}
						</strong>
						<p className={styles.muted}>{role.brief}</p>
						{mine(role.id) ? (
							<button
								className={styles.textButton}
								onClick={() => action.run((ctx) => edit!.removeRole({ id: role.id }, ctx))}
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
