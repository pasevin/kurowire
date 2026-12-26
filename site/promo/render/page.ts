// The film's page in a Chromium of its own, spoken to by DevTools' protocol: it says how fast the picture moves, goes to a
// moment, and takes a picture of that.

import { type ChildProcess, spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sure } from "../../../sure.ts";

const later = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
const SOCKET = /ws:\/\/\S+/u;

interface Browser {
	readonly chrome: ChildProcess;
	/** The folder it keeps its things in. */
	readonly profile: string;
	/** Where one speaks to it, as it says itself. */
	readonly address: Promise<string>;
}
function launch(): Browser {
	const { CHROMIUM_APP } = process.env;
	if (CHROMIUM_APP === undefined) {
		throw new Error("CHROMIUM_APP has to say where a whole Chromium is.");
	}
	const profile = mkdtempSync(join(tmpdir(), "promo-"));
	const chrome = spawn(CHROMIUM_APP, [
		"--headless=new",
		"--use-angle=metal",
		"--enable-gpu-rasterization",
		"--ignore-gpu-blocklist",
		// From afar the film has more layers than Chromium's budget holds: it drops them without a word.
		"--force-gpu-mem-available-mb=8192",
		"--hide-scrollbars",
		"--no-first-run",
		"--use-mock-keychain",
		`--user-data-dir=${profile}`,
		"--remote-debugging-port=0",
		"about:blank",
	]);
	const address = new Promise<string>((done, failed) => {
		let said = "";
		chrome.stderr.on("data", (data) => {
			said += String(data);
			const [found] = SOCKET.exec(said) ?? [];
			if (found !== undefined) {
				done(found);
			}
		});
		setTimeout(() => failed(new Error("no Chromium")), 20_000).unref();
	});
	return { chrome, profile, address };
}

/** What went wrong in the page. */
interface Exception {
	readonly text: string;
	readonly exception?: { readonly description?: string };
}
const reasonOf = ({ text, exception }: Exception) => exception?.description ?? text;
/** An answer to a call, or something that happened in the page. */
interface Message {
	readonly id?: number;
	readonly method?: string;
	readonly params?: { readonly exceptionDetails: Exception };
	readonly result?: unknown;
	readonly error?: { readonly message: string };
}
type Call = <T>(method: string, params?: object) => Promise<T>;
/** Speaks to the page that `browser` has open. */
async function connect(browser: string): Promise<Call> {
	const pages: unknown = await (await fetch(`http://${new URL(browser).host}/json`)).json();
	const { webSocketDebuggerUrl } = sure(
		(pages as { type: string; webSocketDebuggerUrl: string }[]).find(({ type }) => type === "page"),
	);
	const socket = new WebSocket(webSocketDebuggerUrl);
	await new Promise((done) => socket.addEventListener("open", done));
	const waiting = new Map<number, (message: Message) => void>();
	socket.addEventListener("message", ({ data }) => {
		const message = JSON.parse(String(data)) as Message;
		if (message.method === "Runtime.exceptionThrown" && message.params !== undefined) {
			console.error(reasonOf(message.params.exceptionDetails));
		}
		if (message.id !== undefined) {
			waiting.get(message.id)?.(message);
			waiting.delete(message.id);
		}
	});
	let calls = 0;
	return <T>(method: string, params: object = {}) =>
		new Promise<T>((done, failed) => {
			calls += 1;
			waiting.set(calls, ({ result, error }) => {
				if (error === undefined) {
					done(result as T);
				} else {
					failed(new Error(`${method}: ${error.message}`));
				}
			});
			socket.send(JSON.stringify({ id: calls, method, params }));
		});
}

export interface Page {
	/** How fast the picture moves at each of `count` pictures from `first` on, of `fps` a second. */
	readonly paces: (first: number, count: number, fps: number) => Promise<readonly number[]>;
	/** Takes a picture of second `t`. */
	readonly shoot: (t: number, file: string) => Promise<void>;
	readonly close: () => void;
}
/** Opens the film at `url`, `scale` dots of the screen for each of its pixels. */
export async function openPage(url: string, scale: number): Promise<Page> {
	const { chrome, profile, address } = launch();
	const call = await connect(await address);
	await call("Runtime.enable");
	await call("Emulation.setDeviceMetricsOverride", {
		width: 1920,
		height: 1080,
		deviceScaleFactor: scale,
		mobile: false,
	});
	await call("Page.navigate", { url });
	const run = async <T>(expression: string) => {
		const { result, exceptionDetails } = await call<{
			readonly result: { readonly value?: T };
			readonly exceptionDetails?: Exception;
		}>("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
		if (exceptionDetails !== undefined) {
			console.error(reasonOf(exceptionDetails));
		}
		return result.value;
	};
	// As long as the page loads there may be nobody in it who answers.
	const isReady = () => run<boolean>("globalThis.ready === true").catch(() => false);
	for (let tries = 0; tries < 200 && (await isReady()) !== true; tries++) {
		await later(50);
	}
	return {
		paces: async (first, count, fps) =>
			sure(await run<number[]>(`Array.from({ length: ${count} }, (_, n) => pace((${first} + n) / ${fps}))`)),
		async shoot(t, file) {
			// It is on the screen only after the next frame.
			await run(
				`seek(${t}).then(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))`,
			);
			const { data } = await call<{ readonly data: string }>("Page.captureScreenshot", {
				format: "jpeg",
				quality: 96,
				optimizeForSpeed: true,
			});
			writeFileSync(file, Buffer.from(data, "base64"));
		},
		close() {
			chrome.kill();
			setTimeout(() => rmSync(profile, { recursive: true, force: true }), 500);
		},
	};
}
