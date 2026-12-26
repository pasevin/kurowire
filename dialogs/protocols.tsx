// The protocols: put on the grid, or what is on it saved as one.

import { Button, Field, Input } from "@earendil-works/elanor-react";
import { useState } from "react";
import shared from "../kurowire.module.css";
import { useKurowire } from "../kurowire.ts";
import { isBuiltIn, ownFirst } from "../library.ts";
import styles from "../protocols.module.css";
import { NAME_MAX, type Protocol } from "../shapes.ts";
import { Sketch } from "../sketch.tsx";
import { Actions, Form, Frame, Submit, useCalls } from "./frame.tsx";

export function ProtocolsDialog({
	protocols,
	onClose,
	onRemove,
	saving,
}: {
	readonly protocols: readonly Protocol[];
	readonly onClose: () => void;
	readonly onRemove: ((id: string) => void) | undefined;
	readonly saving: boolean;
}) {
	const { data, sector } = useKurowire();
	const [save, setSave] = useState(saving);
	const here = [...data.agents, ...data.pins].filter((each) => each.sector === sector).map(({ id }): string => id);
	// One dialog, whatever is in it: another one would come in anew.
	return (
		<Frame
			name={save ? "save-protocol" : "protocols"}
			onClose={onClose}
			title={save ? "Save as protocol" : "Protocols"}
			wide={!save}
		>
			{save ? (
				<Save here={here} onClose={onClose} />
			) : (
				<Gallery
					isEmpty={here.length === 0}
					onClose={onClose}
					onRemove={onRemove}
					onSave={() => setSave(true)}
					protocols={protocols}
				/>
			)}
		</Frame>
	);
}

/** `isEmpty`: nothing is in the sector yet, so there is nothing to save either. */
function Gallery({
	protocols,
	isEmpty,
	onClose,
	onRemove,
	onSave,
}: {
	readonly protocols: readonly Protocol[];
	readonly isEmpty: boolean;
	readonly onClose: () => void;
	readonly onRemove: ((id: string) => void) | undefined;
	readonly onSave: () => void;
}) {
	const { acts, sector } = useKurowire();
	const { pending, error, run } = useCalls(onClose);
	const [applying, setApplying] = useState<string>();
	const apply = async (id: string) => {
		setApplying(id);
		let first: string | undefined;
		const done = await run(async (edit, ctx) => {
			const { agents } = await edit.applyProtocol({ protocol: id, sector }, ctx);
			first = agents[0]?.id;
		});
		setApplying(undefined);
		if (!done) {
			return;
		}
		if (isEmpty) {
			acts.fit();
		} else {
			acts.show(sector, first);
		}
	};
	return (
		<>
			<div className={styles.gallery}>
				{ownFirst(protocols).map((plan) => (
					<article className={styles.plan} key={plan.id}>
						<button
							aria-label={`Put ${plan.name} on the grid`}
							className={styles.planPress}
							data-kurowire-protocol={plan.name}
							disabled={pending}
							onClick={() => void apply(plan.id)}
							type="button"
						>
							<Sketch plan={plan} />
							<strong>{applying === plan.id ? "Setting up…" : plan.name}</strong>
							<span>{plan.description}</span>
						</button>
						{isBuiltIn(plan.id) || onRemove === undefined ? null : (
							<button className={shared.textButton} onClick={() => onRemove(plan.id)} type="button">
								Delete
							</button>
						)}
					</article>
				))}
			</div>
			<Actions error={error} onClose={onClose}>
				<Button disabled={isEmpty} hierarchy="secondary" onClick={onSave}>
					Save this sector as one…
				</Button>
			</Actions>
		</>
	);
}

/** The most letters of what a protocol is for. */
const DESCRIPTION = 400;

/** Saves the cards that are selected, or all of the sector's, `here`. */
function Save({ here, onClose }: { readonly here: readonly string[]; readonly onClose: () => void }) {
	const { selected } = useKurowire();
	const { pending, error, run } = useCalls(onClose);
	const [written, setName] = useState("");
	const [description, setDescription] = useState("");
	const name = written.trim();
	const picked = here.filter((id) => selected.has(id));
	const ids = picked.length > 1 ? picked : here;
	const save = () =>
		run((edit, ctx) => edit.saveProtocol({ name, description: description.trim(), ids: [...ids] }, ctx), {
			say: `${name} saved for every grid`,
		});
	return (
		<Form onSend={() => void save()} ready={name !== ""}>
			<p className={shared.muted}>
				{picked.length > 1 ? `The ${picked.length} cards you selected` : "Everything in this sector"}: roles,
				briefs, cells, notes with their words, uplinks and layout. Not conversations.
			</p>
			<Field.Root>
				<Field.Label>Name</Field.Label>
				<Input autoFocus={true} maxLength={NAME_MAX} onValueChange={setName} value={written} />
			</Field.Root>
			<Field.Root>
				<Field.Label>What it is for (optional)</Field.Label>
				<Input maxLength={DESCRIPTION} onValueChange={setDescription} value={description} />
			</Field.Root>
			<Actions error={ids.length === 0 ? "There is nothing in this sector to save" : error} onClose={onClose}>
				<Submit disabled={name === "" || ids.length === 0} pending={pending}>
					Save
				</Submit>
			</Actions>
		</Form>
	);
}
