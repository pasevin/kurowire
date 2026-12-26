// The grid's dialogs, one at a time. Each asks for what can't be guessed and offers the rest filled in; what they are made
// of is in `dialogs/frame.tsx`.

import type { SessionId } from "@earendil-works/pi-roam/v1";
import { AgentDialog } from "./dialogs/agent.tsx";
import { CellDialog } from "./dialogs/cell.tsx";
import { CloseDialog } from "./dialogs/close.tsx";
import { DaemonsDialog } from "./dialogs/daemons.tsx";
import { ExistingDialog } from "./dialogs/existing.tsx";
import { FindDialog } from "./dialogs/find.tsx";
import { MergeDialog } from "./dialogs/merge.tsx";
import { NoteDialog, ScopeDialog } from "./dialogs/note.tsx";
import { ProtocolsDialog } from "./dialogs/protocols.tsx";
import { SectorDialog } from "./dialogs/sector.tsx";
import { SettingsDialog } from "./dialogs/settings.tsx";
import { WriteDialog } from "./dialogs/write.tsx";
import type { Dialog } from "./kurowire.ts";
import type { Protocol, Role } from "./shapes.ts";

export function Dialogs({
	dialog,
	onClose,
	roles,
	protocols,
	saveRole,
	removeProtocol,
	write,
}: {
	readonly dialog: Dialog;
	readonly onClose: () => void;
	readonly roles: readonly Role[];
	readonly protocols: readonly Protocol[];
	readonly saveRole: ((role: Role) => Promise<unknown>) | undefined;
	readonly removeProtocol: ((id: string) => void) | undefined;
	/** Sends the person's own words to agents. */
	readonly write: (ids: readonly SessionId[], text: string) => Promise<void>;
}) {
	switch (dialog.kind) {
		case "agent":
			return (
				<AgentDialog
					dialog={dialog}
					key={dialog.id ?? "new"}
					onClose={onClose}
					roles={roles}
					saveRole={saveRole}
					write={write}
				/>
			);
		case "note":
			return <NoteDialog dialog={dialog} onClose={onClose} />;
		case "scope":
			return <ScopeDialog dialog={dialog} onClose={onClose} />;
		case "sector":
			return <SectorDialog protocols={protocols} onClose={onClose} />;
		case "merge":
			return <MergeDialog onClose={onClose} sector={dialog.sector} />;
		case "close":
			return <CloseDialog onClose={onClose} sector={dialog.sector} />;
		case "protocols":
			return (
				<ProtocolsDialog
					protocols={protocols}
					onClose={onClose}
					onRemove={removeProtocol}
					saving={dialog.saving === true}
				/>
			);
		case "daemons":
			return <DaemonsDialog onClose={onClose} to={dialog.to} />;
		case "settings":
			return <SettingsDialog onClose={onClose} />;
		case "write":
			return <WriteDialog cell={dialog.cell} ids={dialog.ids} onClose={onClose} write={write} />;
		case "cell":
			return <CellDialog dialog={dialog} onClose={onClose} roles={roles} />;
		case "existing":
			return <ExistingDialog dialog={dialog} onClose={onClose} />;
		case "find":
			return <FindDialog onClose={onClose} />;
	}
}
