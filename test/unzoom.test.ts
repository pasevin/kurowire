// How far away one looks from: whom it is told, and when, while the view is still under way.
import assert from "node:assert/strict";
import { it } from "node:test";
import { Unzoom, unzoomAt } from "../stores/unzoom.ts";
import { sure } from "../sure.ts";
import "./proof.ts";

it("tells hundreds a few at a time while the view is under way, each in its turn, and all of them as it rests", () => {
	const unzoom = new Unzoom();
	const all = Array.from({ length: 30 }, () => ({ has: "1", isSeen: true, times: 0 }));
	const stops = all.map((one) =>
		unzoom.inTurn((value, isAtRest) => {
			const isMeant = one.isSeen || isAtRest;
			if (isMeant) {
				one.has = value;
				one.times += 1;
			}
			return isMeant;
		}, "1"),
	);
	const told = () => all.filter(({ has }) => has === unzoom.value).length;
	const away = sure(all.at(-1));
	away.isSeen = false;
	unzoom.follow(0.5, true);
	assert.equal(told(), 12);
	unzoom.follow(0.5, true);
	unzoom.follow(0.5, true);
	assert.equal(told(), 29, "all that are seen");
	unzoom.follow(0.5, true);
	const timesOf = (from: number, to: number) => new Set(all.slice(from, to).map((one) => one.times));
	assert.deepEqual(timesOf(0, 29), new Set([1]), "one was told twice of the same");
	// Further away they begin with whose turn it was longest ago.
	unzoom.follow(0.3, true);
	assert.deepEqual([timesOf(0, 12), timesOf(12, 29), away.times], [new Set([2]), new Set([1]), 0]);
	unzoom.follow(0.3);
	assert.deepEqual([told(), away.has], [30, unzoomAt(0.3)]);
	// Back where it rested last, all of them are, too.
	unzoom.follow(1, true);
	unzoom.follow(0.3);
	assert.equal(told(), 30);
	for (const stop of stops) {
		stop();
	}
	unzoom.follow(1);
	assert.equal(told(), 0, "one was told that had gone");
});
