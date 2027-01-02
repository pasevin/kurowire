// Markdown as an answer has it, in the still text of a conversation and in what another agent said.

import { githubTags } from "@earendil-works/elanor-markdown/core";
import { Markdown, type MarkdownHeadingProps } from "@earendil-works/elanor-markdown/react";
import { Heading } from "@earendil-works/elanor-react";
import { CodeOrFile } from "./chips.tsx";
import styles from "./still.module.css";

/** Headings as Pi has them in an answer: they begin below the page's own, and are smaller. */
const LEVEL = { 1: 2, 2: 3, 3: 4, 4: 5, 5: 6, 6: 6 } as const;
const SIZE = { 1: 4, 2: 5, 3: 6, 4: 6, 5: 6, 6: 6 } as const;
const heading = ({ depth, children }: MarkdownHeadingProps) => (
	<Heading dir="auto" level={LEVEL[depth]} size={SIZE[depth]}>
		{children}
	</Heading>
);
export const PLAIN = { heading };
/** With names of files that can be pressed. */
export const WITH_FILES = { ...PLAIN, inlineCode: CodeOrFile };

/** `grows`: more of it comes. */
export function Prose({
	text,
	parts = PLAIN,
	grows = false,
}: {
	readonly text: string;
	readonly parts?: typeof PLAIN | typeof WITH_FILES;
	readonly grows?: boolean;
}) {
	return (
		<div className={styles.prose}>
			<Markdown allowedTags={githubTags} breaks={true} components={parts} text={text} writing={grows} />
		</div>
	);
}
