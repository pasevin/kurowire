// The library on the server: the roles and protocols saved in this Pi, beside those that come with Kurowire; and how a
// grid reads and adds to it.

import { arr, forbidden, invalid, obj, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { thingServer } from "@earendil-works/pi-roam/v1/server";
import { folded } from "../board/names.ts";
import { LibraryKind } from "../contract.ts";
import { isBuiltIn, PROTOCOLS, ROLES } from "../library.ts";
import { placeOfPi } from "../ops/site.ts";
import { kurowirePlugin } from "../plugin.ts";
import type { PluginHost, Root } from "../root.ts";
import { Protocol, Role, type Sponsor } from "../shapes.ts";
import { sure } from "../sure.ts";
import { checkKeeps } from "./callers.ts";

/**
 * Version 2: a protocol's agents may say what they run on. Version 3: its cells, where they are and what they are for.
 * Version 4: its notes, who sees them.
 */
const Saved = kurowirePlugin.thingValue(LibraryKind, "saved", {
	version: 4,
	schema: obj({ roles: arr(Role), protocols: arr(Protocol) }),
	empty: { roles: [], protocols: [] },
	migrate: (old) => old as { roles: Role[]; protocols: Protocol[] },
});

/** `list` with `one`, in the place of an earlier one with its id. */
const put = <T extends { readonly id: string }>(list: readonly T[], one: T): T[] =>
	list.some((each) => each.id === one.id) ? list.map((each) => (each.id === one.id ? one : each)) : [...list, one];

const without = <T extends { readonly id: string }>(list: readonly T[], id: string): T[] =>
	list.filter((each) => each.id !== id);

/** Refuses to put anything in the place of what comes with Kurowire. */
function checkOwn(id: string): void {
	if (isBuiltIn(id)) {
		throw invalid("args", "kurowire: the built-in ones stay as they are; save one under a new name");
	}
}

export function serveLibrary(host: PluginHost): void {
	thingServer(host, LibraryKind, {
		values: [Saved],
		implement: ({ thing, self }) => {
			const saved = Saved.at(self, thing);
			return {
				roles: () => self.derive([saved.value], ([{ roles }]) => [...ROLES, ...roles]),
				protocols: () => self.derive([saved.value], ([{ protocols }]) => [...PROTOCOLS, ...protocols]),
				putRole: (role, ctx) => {
					checkOwn(role.id);
					return saved.update((now) => ({ ...now, roles: put(now.roles, role) }), ctx);
				},
				removeRole: ({ id }, ctx) => saved.update((now) => ({ ...now, roles: without(now.roles, id) }), ctx),
				putProtocol: (protocol, ctx) => {
					checkOwn(protocol.id);
					return saved.update((now) => ({ ...now, protocols: put(now.protocols, protocol) }), ctx);
				},
				removeProtocol: ({ id }, ctx) =>
					saved.update((now) => ({ ...now, protocols: without(now.protocols, id) }), ctx),
			};
		},
	});
}

/** The library as a grid uses it. `thing` answers its id now; `""` while this Pi has none yet: then it is what comes along. */
export class Library {
	readonly #thing: () => string;

	constructor(thing: () => string) {
		this.#thing = thing;
	}

	/** The library as whoever `ctx` is of may use it. */
	async #open(pi: WorkspaceId, ctx: Root) {
		return ctx.get(LibraryKind.contract, { workspace: pi, thing: this.#thing() as never });
	}

	async #read(root: Root) {
		return this.#thing() === "" ? undefined : this.#open(await placeOfPi(root), root);
	}

	/** The role named `name`, if there is one. What a person saved wins over Kurowire's own of the same name. */
	async role(name: string, root: Root): Promise<Role | undefined> {
		const roles: readonly Role[] = (await this.#read(root))?.roles?.value ?? ROLES;
		return roles.findLast((each) => folded(each.name) === folded(name));
	}

	async protocols(root: Root): Promise<readonly Protocol[]> {
		return (await this.#read(root))?.protocols?.value ?? PROTOCOLS;
	}

	async protocol(id: string, root: Root): Promise<Protocol> {
		const found =
			PROTOCOLS.find((each) => each.id === id) ?? (await this.protocols(root)).find((each) => each.id === id);
		if (found === undefined) {
			throw invalid("args", "kurowire: that protocol is gone");
		}
		return found;
	}

	/** Saves `plan` for the person whose call `ctx` is: who may save in the library is its own to say. */
	async keep(plan: Protocol, ctx: Root, root: Root): Promise<void> {
		const { putProtocol } = await this.#open(await placeOfPi(root), ctx);
		if (putProtocol === undefined) {
			throw forbidden("kurowire: you may not save in the library");
		}
		await putProtocol(plan, ctx);
	}

	/** Saves `plan` for an operator. The library is every grid's: whom it works for may add to it, or it may not either. */
	async keepFor(sponsor: Sponsor, plan: Protocol, root: Root): Promise<void> {
		const pi = await placeOfPi(root);
		await checkKeeps(sponsor, pi, root);
		const { protocols, putProtocol } = await this.#open(pi, root);
		if (protocols?.value.some(({ name }) => folded(name) === folded(plan.name)) === true) {
			throw invalid("args", `kurowire: there is a protocol named ${plan.name} already; pick another name`);
		}
		await sure(putProtocol)(plan, root);
	}
}
