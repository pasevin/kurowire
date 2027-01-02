// The names of files in still text, drawn as Pi draws them in a conversation: a chip that opens it. What it opens Pi finds
// out, in the agent's own conversation: a press goes on to it (`onward.ts`).

import type { MarkdownInlineCodeProps } from "@earendil-works/elanor-markdown/react";
import { Chip, InlineCode } from "@earendil-works/elanor-react";
import { DescriptionIcon, FolderIcon } from "@earendil-works/pi-roam/v1/web";
import { isPath } from "../paths.ts";
import styles from "./still.module.css";

export function CodeOrFile({ code }: MarkdownInlineCodeProps) {
	if (!isPath(code)) {
		return <InlineCode>{code}</InlineCode>;
	}
	return (
		<button className={styles.chip} data-kurowire-onward="file" title={`Open ${code}`} type="button">
			<Chip.Root density="compact" variant="soft">
				<Chip.Icon>{code.endsWith("/") ? <FolderIcon /> : <DescriptionIcon />}</Chip.Icon>
				<Chip.Label data-kurowire-chip="">{code}</Chip.Label>
			</Chip.Root>
		</button>
	);
}
