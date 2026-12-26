// The Pi's library, as the grid's page offers it: its roles and protocols, and Kurowire's own while it isn't there.

import { BACKGROUND_CONTEXT, PI_WORKSPACE } from "@earendil-works/pi-roam/v1";
import { useThing, useThings } from "@earendil-works/pi-roam/v1/web";
import { LibraryKind } from "../contract.ts";
import { PROTOCOLS, ROLES } from "../library.ts";
import type { Role } from "../shapes.ts";

const LIBRARY = ["roles", "protocols"] as const;

export function useLibrary() {
	const listed = useThings(PI_WORKSPACE, { kind: LibraryKind });
	const row = listed.kind === "ready" ? listed.rows.at(-1) : undefined;
	const hold = useThing(LibraryKind, PI_WORKSPACE, row?.thing as never, LIBRARY);
	const ready = hold.kind === "ready" ? hold.held : undefined;
	const edit = ready?.can.edit;
	return {
		roles: ready?.data.roles ?? ROLES,
		protocols: ready?.data.protocols ?? PROTOCOLS,
		...(edit === undefined
			? { saveRole: undefined, removeProtocol: undefined }
			: {
					saveRole: (role: Role) => edit.putRole(role, BACKGROUND_CONTEXT),
					removeProtocol: (id: string) => void edit.removeProtocol({ id }, BACKGROUND_CONTEXT),
				}),
	};
}
