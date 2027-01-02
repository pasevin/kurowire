// All another agent said, set as Markdown where that hides nothing of it, and else as it was written (`letters.ts`).

import type { LinkNode } from "@earendil-works/elanor-markdown/core";
import {
	MarkdownBlock,
	type MarkdownImageProps,
	type MarkdownLinkProps,
	MarkdownRoot,
	markdownComponents,
} from "@earendil-works/elanor-markdown/react";
import { Text } from "@earendil-works/elanor-react";
import { Children, type ReactNode, useMemo } from "react";
import { AS_READ, leadsTo, partsOf, pictured } from "../letters.ts";
import { seen } from "../unseen.ts";
import lines from "./from-agent.module.css";
import { PLAIN } from "./prose.tsx";
import styles from "./still.module.css";

const ENDS = /^\n+|\s+$/gu;
const Link = markdownComponents.link;
function LinkAndWhere({ children, ...link }: MarkdownLinkProps) {
	const all = Children.toArray(children);
	const words = all.every((each) => typeof each === "string") ? all.join("") : undefined;
	return (
		<>
			<Link {...link}>{children}</Link>
			{leadsTo(link as LinkNode, words)}
		</>
	);
}
const PARTS = {
	...PLAIN,
	link: LinkAndWhere,
	image: (picture: MarkdownImageProps) => pictured(picture),
	images: ({ children }: { readonly children: ReactNode }) => children,
};

export function Heard({ text }: { readonly text: string }) {
	const parts = useMemo(() => partsOf(seen(text)), [text]);
	return (
		<div className={styles.prose}>
			<MarkdownRoot {...AS_READ} components={PARTS}>
				{parts.map((part, at) =>
					"written" in part ? (
						// biome-ignore lint/suspicious/noArrayIndexKey: what was said stays as it is.
						<Text className={lines.written} data-kurowire-written="" dir="auto" key={at}>
							{part.written.replaceAll(ENDS, "")}
						</Text>
					) : (
						<MarkdownBlock block={part.block} key={part.block.start} />
					),
				)}
			</MarkdownRoot>
		</div>
	);
}
