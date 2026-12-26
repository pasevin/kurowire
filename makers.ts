// Models as a card names them, and who makes each.

import { capital } from "./words.ts";

const VERSION = /(?<=\d)-(?=\d\b)/gu;
const JOINT = /[-_/]+/gu;
const CLAUDE = /^claude /iu;
/** A model's name where room is short: "Claude Haiku 5.5" is "Haiku 5.5", and an id nobody named reads as words. */
export const modelWords = (name: string): string => {
	const words = name.includes(" ") ? name : name.replaceAll(VERSION, ".").replaceAll(JOINT, " ");
	return capital(words.replace(CLAUDE, "")) || name;
};

/** Who makes a model: the mark Pi has of them, and their name. */
export interface Maker {
	readonly mark: string;
	readonly name: string;
}
/** `of`: what an id of theirs has in it, whichever account or router the model comes through. */
const MAKERS: readonly (Maker & { readonly of: RegExp })[] = [
	{ of: /claude/u, mark: "anthropic", name: "Anthropic" },
	{ of: /gpt|codex|(?:^|\/)o\d/u, mark: "openai", name: "OpenAI" },
	{ of: /gemini|gemma/u, mark: "google", name: "Google" },
	{ of: /grok/u, mark: "xai", name: "xAI" },
	{ of: /mistral|codestral|devstral|magistral/u, mark: "mistral", name: "Mistral" },
	{ of: /deepseek/u, mark: "deepseek", name: "DeepSeek" },
	{ of: /kimi|moonshot/u, mark: "moonshotai", name: "Moonshot AI" },
	{ of: /glm/u, mark: "zai", name: "Z.ai" },
	{ of: /qwen/u, mark: "qwen-token-plan", name: "Alibaba" },
	{ of: /minimax/u, mark: "minimax", name: "MiniMax" },
	{ of: /llama|muse/u, mark: "meta", name: "Meta" },
	{ of: /nemotron/u, mark: "nvidia", name: "NVIDIA" },
];
/** Whose model `model` is, where one knows by its id. */
export function makerOf(model: string): Maker | undefined {
	const maker = MAKERS.find(({ of }) => of.test(model.toLowerCase()));
	return maker === undefined ? undefined : { mark: maker.mark, name: maker.name };
}
