// What an agent runs on: its model, how hard that thinks, and whose it is.

import type { KindName, SessionId } from "@earendil-works/pi-roam/v1";
import type { ConversationKey, ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import type { ProviderRows } from "@earendil-works/pi-roam/v1/providers";
import { ConversationChoice } from "@earendil-works/pi-roam/v1/sessions";
import { useHeld } from "@earendil-works/pi-roam/v1/web";
import { ProviderMark } from "@earendil-works/pi-roam/v1/web/providers";
import { memo, useMemo } from "react";
import { useStill } from "../kurowire.ts";
import { type Maker, makerOf, modelWords } from "../makers.ts";
import { useStatus } from "../stores/statuses.ts";
import styles from "./glance.module.css";

/** The model an agent runs on, as a card names it, and whose it is. */
interface Runs {
	readonly name: string;
	readonly effort: string;
	readonly window: number;
	readonly maker: Maker | undefined;
}

const CHOICE = ["model"] as const;

/** What agent `id` runs on: said by the server, its session asleep or not. */
export function useRuns(id: SessionId): Runs | undefined {
	const { statuses, models } = useStill();
	const { main } = useStatus(statuses, id);
	const params = useMemo(
		() => (main === undefined ? undefined : { session: id, conversation: main as ConversationKey }),
		[id, main],
	);
	const hold = useHeld(ConversationChoice, params, CHOICE);
	const choice = hold.kind === "ready" ? hold.held.data.model : null;
	return useMemo(() => (choice === null ? undefined : runsOf(choice, models)), [choice, models]);
}

function runsOf(choice: ModelChoice, models: readonly ProviderRows[] | undefined): Runs {
	const all = models?.flatMap((row) => (row.provider === choice.provider ? row.models : [])) ?? [];
	const model = all.find((each) => each.model === choice.model);
	return {
		name: modelWords(model?.name ?? choice.model),
		effort: choice.thinking === "off" || model?.reasoning === false ? "" : choice.thinking,
		window: model?.contextWindow ?? 0,
		maker: makerOf(choice.model),
	};
}

/** Whose model an agent runs on: their mark, beside its name. Nothing where nobody known makes it. */
export const MakerMark = memo(function MakerMarkView({ runs }: { readonly runs: Runs | undefined }) {
	if (runs?.maker === undefined) {
		return null;
	}
	const { mark, name } = runs.maker;
	return (
		<span className={styles.maker} data-kurowire-maker={mark} title={`${runs.name}, by ${name}`}>
			<ProviderMark kind={`pi.providers.${mark}` as KindName} labelled={true} name={name} size="1em" />
		</span>
	);
});

export const MakerOf = memo(function MakerOfView({ id }: { readonly id: SessionId }) {
	return <MakerMark runs={useRuns(id)} />;
});
