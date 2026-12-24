// How a grid's folder in the sidebar lists its agents, and which of their marks stands for all.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Agent, Cell, Sector } from "../contract.ts";
import { arranged, mostUrgent } from "../folders.ts";
import "./proof.ts";

// Only what the arrangement reads.
const agent = (id: string, more: Partial<Agent> = {}) =>
	({ id, name: id, operator: false, sector: "core", cell: null, ...more }) as unknown as Agent;
const cell = (id: string) => ({ id, name: id, hue: "blue", sector: "core" }) as Cell;
const sector = (id: string, kind: Sector["kind"] = "worktree") => ({ id, name: id, hue: "red", kind }) as Sector;
const cellIn = (id: string, at: string) => ({ ...cell(id), sector: at });
/** Each sector as `[name, those in no cell, [cell, those in it], ...]`. */
const listed = (...given: Parameters<typeof arranged>) =>
	arranged(...given).map(({ sector: at, agents, cells }) => [
		at.name,
		agents.map((each) => each.id),
		...cells.map(({ cell: one, agents: members }) => [one.name, ...members.map((each) => each.id)]),
	]);

describe("a grid's folder", () => {
	it("starts with the operators, the others as they came on the grid", () => {
		assert.deepEqual(
			listed([agent("b"), agent("a"), agent("boss", { operator: true })], [], [sector("core", "core")]),
			[["core", ["boss", "b", "a"]]],
		);
	});
	it("lists every sector and every cell in it, one with a single agent and one with none too", () => {
		const agents = [
			agent("one", { cell: "duo" }),
			agent("two", { cell: "duo" }),
			agent("three", { sector: "pay", cell: "alone" }),
			agent("four", { sector: "pay" }),
		];
		assert.deepEqual(
			listed(
				agents,
				[cell("duo"), cellIn("alone", "pay"), cell("empty")],
				[sector("core", "core"), sector("pay"), sector("docs")],
			),
			[
				["core", [], ["duo", "one", "two"], ["empty"]],
				["pay", ["four"], ["alone", "three"]],
				["docs", []],
			],
		);
	});
	it("loses nobody whose cell is in another sector", () => {
		assert.deepEqual(listed([agent("one", { cell: "far" })], [cellIn("far", "pay")], [sector("core", "core")]), [
			["core", ["one"]],
		]);
	});
	it("shows the mark that most needs a look", () => {
		assert.equal(mostUrgent([]), "idle");
		assert.equal(mostUrgent(["idle", "unread", "working"]), "working");
		assert.equal(mostUrgent(["working", "failed", "unread"]), "failed");
	});
});
