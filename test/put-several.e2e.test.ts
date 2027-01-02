// Several sessions put on a grid at once, by hand: ticked in the list, told of together, side by side, and taken back by one
// undo. One alone is in `put-on.e2e.test.ts`.
// Runs with the browser tests: PI_ROAM_BROWSER_TESTS=1 CHROMIUM_BIN=<chromium> npm test
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import { setTimeout as nap } from "node:timers/promises";
import {
	BACKGROUND_CONTEXT as context,
	type FolderPath,
	type SessionId,
	until,
	Workspace,
	type WorkspaceId,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { DocumentKind } from "@earendil-works/pi-roam/v1/markdown-documents";
import { makeThing, makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
import { BROWSER_SKIP, person, within } from "@earendil-works/pi-roam/v1/testing";
import { sure } from "../sure.ts";
import { type Desk, desk } from "./desk.ts";
import { card, dialog, found, onMessage, SELECTED, submit, text } from "./elements.ts";
import { type Hands, noErrors } from "./hands.ts";
import { call, gridAs, type World } from "./kit.ts";

const [LIST, PUT, CHANGES] = [dialog("existing"), dialog("put-several"), "[data-kurowire-changes]"];
const tick = (name: string) => `${LIST} [data-kurowire-tick="${name}"]`;

describe("putting several sessions on a grid", { skip: BROWSER_SKIP }, () => {
	let d: Desk;
	let h: Hands;
	let w: World;
	const start = async (how: Parameters<typeof desk>[0] = {}) => {
		d = await desk(how);
		({ h, w } = d);
	};
	const close = () => d?.close();
	const makeBlog = async () => {
		const folder = join(w.base, "blog");
		await mkdir(folder);
		const by = { kind: "person", person: w.owner.person } as const;
		const { workspace } = await w.asServer(async (ctx) =>
			makeWorkspace(
				await ctx.get(Things, {}),
				Project,
				{ workspace: w.pi, name: "Blog", input: { folder: folder as FolderPath }, by },
				ctx,
			),
		);
		return { workspace, folder };
	};
	/** Waits until session `session` is in `workspace`: whoever asks Pi right after a move may hear where it was. */
	const comesTo = (session: SessionId, workspace: WorkspaceId) =>
		w.asServer(async (ctx) => {
			const { info } = await ctx.get(Workspace, { workspace: session as string as WorkspaceId });
			await until(info, ({ parent }) => parent === workspace, within(`it in ${workspace}`, ctx));
		});
	const list = async () => {
		await h.click("[data-kurowire-more]");
		await h.choose("Add something already here");
		await h.there(LIST);
	};
	const put = async () => {
		await h.see(`!${found(submit("put-several"))}.disabled`);
		await h.click(submit("put-several"));
	};
	/** That none of the cards lies on another. */
	const standApart = async () => {
		const all = await w.agents();
		for (const [n, a] of all.entries()) {
			for (const b of all.slice(n + 1)) {
				const isApart = a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
				assert.ok(isApart, `${a.name} lies on ${b.name}`);
			}
		}
	};

	describe("of its project and of another", () => {
		const TITLES = ["Ann", "Bea", "Cy", "Dee", "Eli", "Fay", "Gus", "Hal"];
		const ids = new Map<string, SessionId>();
		let blog: Awaited<ReturnType<typeof makeBlog>>;
		before(async () => {
			await start();
			await w.add("Ann", ["ok"], { x: 0, y: 0 });
			for (const title of TITLES) {
				ids.set(title, await w.makeSession(title));
			}
			blog = await makeBlog();
			for (const title of ["Post one", "Post two"]) {
				ids.set(title, await w.makeSession(title, blog.workspace));
			}
			await h.there(card("Ann"));
		});
		after(close);

		it("puts all that were ticked on side by side, each by its own name, and wakes none of them", async () => {
			await list();
			// By the keys: down to the first, its box, down from box to box.
			await h.key("ArrowDown");
			await h.see(`document.activeElement?.textContent.includes("Ann")`);
			await h.key("Tab", { shift: true });
			await h.key(" ");
			await h.key("ArrowDown");
			await h.key(" ");
			await h.there(`${tick("Bea")}[data-checked]`);
			await h.there(text(submit("existing"), "Put 2 on the grid"));
			await h.click("[data-kurowire-tick-all]");
			await h.there(text(submit("existing"), `Put ${TITLES.length} on the grid`));
			await h.click(text("[data-kurowire-tick-all]", "Untick all"));
			await h.gone(submit("existing"));
			assert.equal(await h.count(`${LIST} [data-kurowire-tick][data-checked]`), 0);
			await h.click("[data-kurowire-tick-all]");
			// While some are ticked, a press on a name lets go of it.
			await h.reach(text(`${LIST} button`, "Hal"));
			await h.click(text(`${LIST} button`, "Hal"));
			await h.there(text(submit("existing"), "Put 7 on the grid"));
			await h.shot("several-list");
			await h.click(submit("existing"));
			await h.says(PUT, "Put 7 sessions on the grid");
			await h.says(PUT, "Called otherwise on the grid: “Ann 2”. Its session keeps its title.");
			await h.there(text(submit("put-several"), "Put 7 on grid"));
			// To the roles and back, and one taken again: this dialog stays as it was.
			await h.click("[data-kurowire-role-for-all]");
			await h.click("[data-kurowire-role-menu] [data-kurowire-manage-roles]");
			await h.there(dialog("roles"));
			await h.key("Escape");
			await h.gone(dialog("roles"));
			await h.click("[data-kurowire-role-for-all]");
			await h.click('[data-kurowire-role-menu] [data-kurowire-role="Tester"]');
			await h.says("[data-kurowire-role-for-all]", "Tester");
			const middle = async (what: string) => {
				const { top, bottom } = await h.box(what);
				return (top + bottom) / 2;
			};
			const [none, words] = [
				await middle("[data-kurowire-no-role]"),
				await middle("[data-kurowire-no-role] + span"),
			];
			assert.ok(Math.abs(none - words) <= 1, `${none} beside ${words}`);
			await h.click("[data-kurowire-no-role]");
			await h.says("[data-kurowire-role-for-all]", "None");
			await h.click("[data-kurowire-role-for-all]");
			await h.click('[data-kurowire-role-menu] [data-kurowire-role="Reviewer"]');
			await h.says("[data-kurowire-role-for-all]", "Reviewer");
			await nap(400);
			await h.shot("several");
			await put();
			await h.gone(PUT);
			const agents = await w.settled("agents", (all) => all.length === 8);
			await standApart();
			assert.deepEqual(
				agents
					.slice(1)
					.map(({ name, role, operator }) => [name, role, operator])
					.sort(),
				["Ann 2", "Bea", "Cy", "Dee", "Eli", "Fay", "Gus"].map((name) => [name, "Reviewer", false]),
			);
			// All of them are in view, and chosen.
			await h.thereAre(7, SELECTED);
			await nap(900);
			const [wide, high] = await h.js<[number, number]>("[innerWidth, innerHeight]");
			for (const name of ["Ann 2", "Gus"]) {
				const { left, top, right, bottom } = await h.box(card(name));
				assert.ok(left >= 0 && top >= 0 && right <= wide && bottom <= high, `${name} is out of view`);
			}
			await h.shot("several-on");
			for (const title of TITLES) {
				assert.equal((await w.said(sure(ids.get(title)))).length, 0, `${title} was woken`);
			}
		});

		it("takes all of them back by one undo, and does it again", async () => {
			await h.click(onMessage("7 sessions on the grid"));
			await h.says(dialog("remove"), "Take 7 agents off the grid?");
			await h.agree("remove");
			await w.settled("agents", (all) => all.length === 1);
			await h.gone(card("Gus"));
			await h.gridKey("z", { meta: true, shift: true });
			await w.settled("agents", (all) => all.length === 8);
			await h.gridKey("z", { meta: true });
			await h.agree("remove");
			await w.settled("agents", (all) => all.length === 1);
		});

		it("says once what a move changes for those of another project, and moves them back by the undo", async () => {
			const [one, two, bea] = ["Post one", "Post two", "Bea"].map((title) => sure(ids.get(title)));
			// One of the project's own that works elsewhere, and is at it.
			await w.workIn(sure(bea), { machine: await w.machine(), folder: blog.folder });
			await w.scripted(sure(bea), [call("bash", { command: "sleep 25" }), "Done."]);
			await w.tell(sure(bea), "Work");
			// Who has access to the one project and not to the other, what is only there, and one of the two private.
			await w.asServer(async (ctx) =>
				makeThing(
					await ctx.get(Things, {}),
					DocumentKind,
					{
						workspace: blog.workspace,
						name: "Style guide",
						input: {},
						by: { kind: "person", person: w.owner.person },
					},
					ctx,
				),
			);
			await person(h.page.server, { name: "Mo", in: [blog.workspace] }, context);
			await person(h.page.server, { name: "Zoe", in: [w.home] }, context);
			await w.link.root(async (ctx) => {
				const place = await ctx.get(Workspace, { workspace: sure(two) as string as WorkspaceId });
				await sure(withTicks(place, "share")).setPrivate({ private: true }, ctx);
			}, context);
			await list();
			await h.click(tick("Bea"));
			await h.click(`${LIST} input`);
			await h.write("post");
			await h.click(tick("Post one"));
			await h.click(tick("Post two"));
			await h.click(submit("existing"));
			await h.says(CHANGES, "Post one and Post two move from Blog to Shop");
			await h.says(CHANGES, "Zoe gets access to them.");
			await h.says(CHANGES, "Post two stays private.");
			await h.says(CHANGES, "Lose access: Mo.");
			await h.says(CHANGES, "Stay behind, out of their reach: Style guide.");
			await h.says(CHANGES, "All of them work in another folder from the next step");
			await h.says(CHANGES, "At work now: Bea.");
			assert.equal(await h.count("[data-kurowire-moves]"), 1);
			await h.there(text(submit("put-several"), "Move 2 and put 3 on grid"));
			await h.shot("several-move");
			await put();
			await h.gone(PUT);
			await w.settled("agents", (all) => all.length === 4);
			await Promise.all([comesTo(sure(one), w.home), comesTo(sure(two), w.home)]);
			await h.click(onMessage("3 sessions on the grid"));
			await h.says(dialog("remove"), "move back there");
			await h.agree("remove");
			await h.there(text("[data-kurowire-toast]", "Undone"));
			await Promise.all([
				comesTo(sure(one), blog.workspace),
				comesTo(sure(two), blog.workspace),
				comesTo(sure(bea), w.home),
			]);
			assert.equal(sure(await w.worksIn(sure(one))).folder, blog.folder);
		});

		it("keeps those that came where one is refused halfway, and says who is missing", async () => {
			await h.calm();
			await list();
			for (const title of ["Cy", "Dee", "Eli"]) {
				await h.click(tick(title));
			}
			await h.click(submit("existing"));
			await h.see(`!${found(submit("put-several"))}.disabled`);
			// Somebody is faster with one of them.
			const second = await w.makeGrid("Second");
			await w.link.root(async (ctx) => {
				const { edit } = await gridAs(ctx, w.home, second);
				await edit.adopt({ session: sure(ids.get("Dee")), name: "Dee" }, ctx);
			}, context);
			await put();
			await h.gone(PUT);
			await h.there(
				text("[data-kurowire-toast]", "2 sessions on the grid, but not for Dee. Dee is on the grid Second"),
			);
			const names = (await w.settled("agents", (all) => all.length === 3)).map(({ name }) => name);
			assert.deepEqual(names.toSorted(), ["Ann", "Cy", "Eli"]);
		});

		it("says so where those taken back can't go back to their project", async () => {
			await list();
			await h.write("post");
			await h.click(tick("Post one"));
			await h.click(tick("Post two"));
			await h.click(submit("existing"));
			await put();
			await h.gone(PUT);
			await w.settled("agents", (all) => all.length === 5);
			await w.link.root(async (ctx) => {
				const pi = await ctx.get(Workspace, { workspace: w.pi });
				await sure(withTicks(pi, "move")).archiveWorkspace({ workspace: blog.workspace, archived: true }, ctx);
			}, context);
			await h.gridKey("z", { meta: true });
			await h.agree("remove");
			await h.there(text("[data-kurowire-toast]", "Undone, but not all of them moved back to where they were"));
			await w.settled("agents", (all) => all.length === 3);
			await comesTo(sure(ids.get("Post one")), w.home);
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("for one who may only look at some of them", () => {
		before(async () => {
			await start({ inProject: true });
			await w.makeSession("Ours");
			await w.makeSession("Ours too");
			const blog = await makeBlog();
			await w.makeSession("Ours of the blog", blog.workspace);
			await w.link.root(async (ctx) => {
				const place = withTicks(await ctx.get(Workspace, { workspace: blog.workspace }), "share");
				await sure(place).setRole({ party: { kind: "person", person: h.page.as.person }, role: "viewer" }, ctx);
			}, context);
		});
		after(close);

		it("names whoever can't come, with the reason, and puts the others on", async () => {
			await list();
			await h.write("ours");
			await h.there(tick("Ours of the blog"));
			await h.click("[data-kurowire-tick-all]");
			await h.click(submit("existing"));
			await h.says("[data-kurowire-cant-come]", "1 session can't come");
			await h.says("[data-kurowire-cant-come]", "Ours of the blog: You can look at it, not change it");
			await h.there(text(submit("put-several"), "Put 2 on grid"));
			await h.shot("several-cant-come");
			await put();
			await h.gone(PUT);
			const agents = await w.settled("agents", (all) => all.length === 2);
			assert.deepEqual(agents.map(({ name }) => name).toSorted(), ["Ours", "Ours too"]);
		});
		it("wrote no error to the page", () => noErrors(h));
	});

	describe("on a phone", () => {
		before(async () => {
			await start({ phone: true });
			await w.add("Ann", [], { x: 0, y: 0 });
			for (let n = 1; n <= 30; n++) {
				await w.makeSession(`Session ${String(n).padStart(2, "0")} with a title that is long`);
			}
		});
		after(close);

		it("lists thirty on a phone, to be ticked and put on by a finger", async () => {
			await h.click('[aria-label="Something new"]');
			await h.click('[data-kurowire-new-part="other"]');
			await h.click(text(`${dialog("new")} button`, "Something already here"));
			await h.there(text("[data-kurowire-tick-all]", "Tick all 30"));
			await h.click(tick("Session 01 with a title that is long"));
			await h.click(tick("Session 02 with a title that is long"));
			await h.shot("several-list-phone");
			await h.click(submit("existing"));
			await h.see(`!${found(submit("put-several"))}.disabled`);
			await h.shot("several-phone");
			// Pi's own dialogs are a pixel off there, by rounding.
			assert.ok(await h.js(`${found(PUT)}.scrollWidth <= ${found(PUT)}.clientWidth + 1`));
			await put();
			await w.settled("agents", (all) => all.length === 3);
			await standApart();
		});
		it("wrote no error to the page", () => noErrors(h));
	});
});
