// A name written anew in its place: Enter or a press elsewhere keeps it, Escape doesn't.

import { NAME_MAX } from "../shapes.ts";

export function Rename({
	name,
	className,
	onRename,
	onClose,
}: {
	readonly name: string;
	readonly className: string | undefined;
	/** Told of another name. */
	readonly onRename: (name: string) => void;
	readonly onClose: () => void;
}) {
	return (
		<input
			// biome-ignore lint/a11y/noAutofocus: the person asked to rename it.
			autoFocus={true}
			className={className}
			defaultValue={name}
			maxLength={NAME_MAX}
			onBlur={(event) => {
				onClose();
				const next = event.target.value.trim();
				if (next !== "" && next !== name) {
					onRename(next);
				}
			}}
			onKeyDown={(event) => {
				event.stopPropagation();
				if (event.key === "Enter") {
					event.currentTarget.blur();
				}
				if (event.key === "Escape") {
					onClose();
				}
			}}
			onPointerDown={(event) => event.stopPropagation()}
		/>
	);
}
