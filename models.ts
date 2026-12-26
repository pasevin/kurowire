// Which model an agent runs on, and how hard it thinks, as an operator asks for it: in words ("haiku 5.5", "low"),
// settled here against the models its session may use.

import {
	idOf,
	invalid,
	type SessionId,
	ThingsList,
	until,
	type WorkspaceId,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import type { ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import { type ProviderRows, SessionModels } from "@earendil-works/pi-roam/v1/providers";
import { nearestDefaults } from "@earendil-works/pi-roam/v1/server/sessions";
import { AgentKind } from "@earendil-works/pi-roam/v1/sessions";
import { folded } from "./board/names.ts";
import type { Root } from "./root.ts";
import type { ModelWish } from "./shapes.ts";
import { sure } from "./sure.ts";

interface Offer {
	readonly provider: string;
	readonly model: string;
	readonly name: string;
	readonly reasoning: boolean;
}

/** What thinking an agent gets when nobody said and its model does think. */
const EFFORT = "medium";

const offersOf = (rows: readonly ProviderRows[]): Offer[] =>
	rows.flatMap(({ provider, models }) =>
		models.map(({ model, name, reasoning }) => ({
			provider: provider as string,
			model: model as string,
			name,
			reasoning,
		})),
	);

/** What stands between the words of a model's name or id. */
const BETWEEN_WORDS = /[\s/_-]+/u;
/** The most models a refusal names. */
const LISTED = 12;

/**
 * The one of `offers` that `words` name: by its id or name, else the only model with all the words in them. One several
 * providers offer is taken from `near`, else from the first. Refused, with what there is, for none or several.
 */
export function modelNamed(offers: readonly Offer[], words: string, near?: string): Offer {
	const wanted = folded(words);
	const exact = offers.filter(({ model, name }) => folded(model) === wanted || folded(name) === wanted);
	const parts = wanted.split(BETWEEN_WORDS).filter((part) => part !== "");
	const found =
		exact.length > 0
			? exact
			: offers.filter(({ model, name }) => {
					const text = `${folded(name)} ${folded(model)}`;
					return parts.every((part) => text.includes(part));
				});
	const listed = (some: readonly Offer[]) =>
		[...new Set(some.map(({ name, model }) => `${name} (${model})`))].slice(0, LISTED).join(", ");
	if (found.length === 0) {
		throw invalid("args", `kurowire: no model here is named ${words}. There are: ${listed(offers) || "none"}`);
	}
	if (new Set(found.map(({ model }) => model)).size > 1) {
		throw invalid("args", `kurowire: several models are named like ${words}: ${listed(found)}. Give one's id`);
	}
	return found.find(({ provider }) => provider === near) ?? sure(found[0]);
}

/** The model `wish` comes to for the agents `agents` of `workspace`, over `now`, what they run on without it. */
async function settled(
	wish: ModelWish,
	now: ModelChoice | null,
	of: { readonly workspace: WorkspaceId; readonly agents: "own" | "new" },
	root: Root,
): Promise<ModelChoice> {
	if (wish.model === undefined) {
		if (now === null) {
			throw invalid("args", "kurowire: there is no model to set the effort of; name one too");
		}
		return { ...now, thinking: wish.effort ?? now.thinking };
	}
	const models = withTicks(await root.get(SessionModels, of), "worker");
	if (models === undefined) {
		throw invalid("args", "kurowire: the models can't be read here");
	}
	await until(models.complete, (complete) => complete, root);
	const { provider, model, reasoning } = modelNamed(offersOf(await models.list({}, root)), wish.model, now?.provider);
	const thinking = reasoning ? (wish.effort ?? now?.thinking ?? EFFORT) : "off";
	return { provider: provider as ModelChoice["provider"], model: model as ModelChoice["model"], thinking };
}

/** What a new agent in the project `place` runs on as wished. */
export const modelForNew = async (wish: ModelWish, place: WorkspaceId, root: Root): Promise<ModelChoice> =>
	settled(wish, (await nearestDefaults(place, root)).model, { workspace: place, agents: "new" }, root);

/** Session `session`'s agent, its main conversation and what that runs on. */
async function agentIn(session: SessionId, root: Root) {
	const { list } = await root.get(ThingsList, { workspace: session, kind: AgentKind.name, from: "" });
	const { rows } = await until(list, (now) => now.rows.length > 0, root);
	const own = rows.find((row) => row.from === null);
	const thing = own === undefined ? undefined : idOf(AgentKind, own);
	if (thing === undefined) {
		throw invalid("args", "kurowire: that agent's session can't be read");
	}
	const agent = await root.get(AgentKind.contract, { workspace: session, thing });
	const main = sure(await until(agent.main, (key) => key !== null, root));
	const settings = await until(agent.settings, () => true, root);
	const chosen = settings.rows.find((setting) => setting.conversation === main)?.model;
	const model = chosen === undefined ? await until(agent.model, () => true, root) : chosen;
	return { agent, main, model };
}

export const modelOf = async (session: SessionId, root: Root): Promise<ModelChoice | null> =>
	(await agentIn(session, root)).model;

/** Has the agent of `session` go on as wished, from its next step. */
export async function changeModel(wish: ModelWish, session: SessionId, root: Root): Promise<void> {
	const { agent, main, model: now } = await agentIn(session, root);
	const model = await settled(wish, now, { workspace: session, agents: "own" }, root);
	await withTicks(agent, "configure")?.setModel({ conversation: main, model }, root);
}
