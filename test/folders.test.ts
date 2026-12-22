// How a grid's folder in the sidebar lists its agents, and which of their marks stands for all.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Agent, Cell, Sector } from "../contract.ts";
import { arranged, mostUrgent } from "../folders.ts";

// Only what the arrangement reads.
const agent = (id: string, more: Partial<Agent> = {}) =>
	({ id, name: id, operator: false, sector: "core", cell: null, ...more }) as unknown as Agent;
const cell = (id: string) => ({ id, name: id, hue: "blue", sector: "core" }) as Cell;
const sector = (id: string, kind: Sector["kind"] = "worktree") => ({ id, name: id, hue: "red", kind }) as Sector;
const listed = (...given: Parameters<typeof arranged>) => {
	const { loose, groups } = arranged(...given);
	return [
		loose.map((each) => each.id),
		...groups.map((group) => [group.name, ...group.agents.map((each) => each.id)]),
	];
};

describe("a grid's folder", () => {
	it("starts with the operators, the others as they came on the grid", () => {
		assert.deepEqual(
			listed([agent("b"), agent("a"), agent("boss", { operator: true })], [], [sector("core", "core")]),
			[["boss", "b", "a"]],
		);
	});
	it("gathers a cell, then a sector, each of two agents or more, everyone once", () => {
		const agents = [
			agent("one", { cell: "duo" }),
			agent("two", { cell: "duo", sector: "pay" }),
			agent("three", { sector: "pay" }),
			agent("four", { sector: "pay" }),
			agent("five", { cell: "alone" }),
			agent("six", { sector: "docs" }),
		];
		assert.deepEqual(
			listed(agents, [cell("duo"), cell("alone")], [sector("core", "core"), sector("pay"), sector("docs")]),
			[
				["five", "six"],
				["duo", "one", "two"],
				["pay", "three", "four"],
			],
		);
	});
	it("shows the mark that most needs a look", () => {
		assert.equal(mostUrgent([]), "idle");
		assert.equal(mostUrgent(["idle", "unread", "working"]), "working");
		assert.equal(mostUrgent(["working", "failed", "unread"]), "failed");
	});
});
