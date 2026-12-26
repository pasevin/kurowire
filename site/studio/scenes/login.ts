// The story most films tell: a passwordless login. Who works on it, what they say, and the code they commit.

import type { SessionId } from "@earendil-works/pi-roam/v1";
import { assign, CARD, put, report, type Stage, sh, uplink } from "../kit.ts";

/** What each of them says and does, one answer after the other. */
export const LOGIN = {
	operator: [
		assign(
			[
				{
					to: "Kaito",
					title: "Magic-link endpoint",
					details: "Add POST /login/link: single-use, expires in 10 minutes. Have Iris check it.",
				},
				{
					to: "Mika",
					title: "Sign-in screen",
					details: "One email field. Cover sent, expired and already used.",
				},
			],
			true,
		),
		"Kaito has the endpoint, Mika has the screen. I'll put both together when they're back.",
		"Passwordless login is ready to merge. Links work once, expire in 10 minutes and only open in the browser that asked. Passwords still work. Reviewed, 24 tests pass.",
	],
	builder: [
		report("Writing the magic-link endpoint", "working", 0.3),
		sh("npm test -- links:1.6"),
		assign([
			{
				to: "Iris",
				title: "Review the endpoint",
				details: "Read src/login/link.js. Look for replay and theft.",
			},
		]),
		"The endpoint is written. Waiting for the review.",
		"POST /login/link is in. Links are now bound to the browser that asked, as the review found.",
	],
	reviewer: [
		sh("git diff --stat && npm test -- replay:3.4"),
		"One finding: a stolen link opens in any browser. Bind it to the one that asked.",
	],
	designer: [sh("npm test -- screen:9"), "The screen has one field and three states: sent, expired, already used."],
};

/** The four of the login story, uplinked. */
export async function loginCrew(
	stage: Stage,
	words: Partial<Record<keyof typeof LOGIN, string[]>> = {},
): Promise<SessionId> {
	const lines = { ...LOGIN, ...words };
	const operator = await put(stage, "Nova", lines.operator, {
		role: "Operator",
		operator: true,
		x: 0,
		y: 195,
		...CARD,
	});
	const builder = await put(stage, "Kaito", lines.builder, { role: "Builder", x: 570, y: 0, ...CARD });
	const reviewer = await put(stage, "Iris", lines.reviewer, { role: "Reviewer", x: 1140, y: 0, ...CARD });
	const designer = await put(stage, "Mika", lines.designer, { role: "Designer", x: 570, y: 390, ...CARD });
	await uplink(stage, [operator, builder], [operator, designer], [builder, reviewer]);
	return operator;
}

/** What the login sector is merged with: each file, what is in it, and what its commit says. */
export const COMMITS = [
	[
		"src/login/link.js",
		`import { randomBytes, timingSafeEqual } from "node:crypto";

const MINUTES = 10;
const links = new Map();

/** A link for \`email\`, good once, in the browser that asked. */
export function makeLink(email, browser) {
	const token = randomBytes(32).toString("base64url");
	links.set(token, { email, browser, until: Date.now() + MINUTES * 60_000 });
	return \`/login/link/\${token}\`;
}

export function openLink(token, browser) {
	const link = links.get(token);
	if (link === undefined) return { state: "used" };
	if (link.until < Date.now()) return { state: "expired" };
	if (!same(link.browser, browser)) return { state: "elsewhere" };
	links.delete(token);
	return { state: "in", email: link.email };
}

const same = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
`,
		"Add magic links",
	],
	[
		"src/login/screen.js",
		`export const states = {
	ask: "What is your email?",
	sent: "Check your mail. The link works for ten minutes.",
	expired: "That link has expired. We can send another.",
	used: "That link was used already.",
};
`,
		"Add the sign-in screen",
	],
	[
		"test/login.js",
		`import assert from "node:assert/strict";
import { makeLink, openLink } from "../src/login/link.js";

const token = makeLink("mo@example.com", "browser-a").split("/").at(-1);
assert.equal(openLink(token, "browser-b").state, "elsewhere");
assert.equal(openLink(token, "browser-a").state, "in");
assert.equal(openLink(token, "browser-a").state, "used");
`,
		"Test links that are stolen, used and late",
	],
] as const;
