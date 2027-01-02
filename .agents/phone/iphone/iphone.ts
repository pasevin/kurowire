// A simulated iPhone, with the real Safari and its keyboard, and a finger for it. No window opens.
// `/tmp/heavy.sh node .agents/phone/iphone/iphone.ts <file of steps>`: see README.md.
//
// It is a load for the Mac. So it comes only when nobody sits at that, stays five minutes at the most, and is always switched
// off again. All places are points of its screen, from the upper left: 440 × 956, as the maintainer's iPhone has it.

import { type ChildProcess, execFileSync, spawn } from "node:child_process";
import { mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { connect } from "node:net";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

const PHONE = "Kurowire 440";
const KIND = "com.apple.CoreSimulator.SimDeviceType.iPhone-17-Pro-Max";
const PORT = 4395;
const LONGEST = 5 * 60_000;
/** So long nobody has touched the Mac before it comes, and so lately somebody has when it goes, in seconds. */
const AWAY = 600;
const BACK = 20;
const NIGHT = { from: 23, to: 7 };
const kept = join(homedir(), ".cache/kurowire-phone/iphone");
const built = join(kept, "built/Build/Products");
/** Who has it now: there is one. */
const TAKEN = "/tmp/kurowire-iphone";
const SPACES = /\s+/u;
const NUMBER = /^-?[\d.]+$/u;
const IDLE = /"HIDIdleTime" = (?<ns>\d+)/u;

export interface Frame {
	readonly name: string;
	readonly x: number;
	readonly y: number;
	readonly width: number;
	readonly height: number;
}
type Wish = Readonly<Record<string, string | number | undefined>>;
type Answer = Readonly<Record<string, unknown>>;

const run = (command: string, ...args: string[]): string =>
	execFileSync(command, args, {
		encoding: "utf8",
		stdio: ["ignore", "pipe", "pipe"],
		maxBuffer: 64 * 1024 * 1024,
		timeout: 180_000,
	});
const simctl = (...args: string[]): string => run("xcrun", "simctl", ...args);
const rest = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

/** For how many seconds nobody has touched the Mac. */
const idle = (): number => Number(IDLE.exec(run("ioreg", "-c", "IOHIDSystem", "-d", "4"))?.groups?.ns ?? 0) / 1e9;
const isNight = (): boolean => {
	const hour = new Date().getHours();
	return hour >= NIGHT.from || hour < NIGHT.to;
};

/** Tells the finger what to do, and answers what it says once it has done it. */
const finger = (wish: Wish, ms = 60_000): Promise<Answer> =>
	new Promise((done, fail) => {
		let heard = "";
		const line = connect(PORT, "127.0.0.1", () => line.write(`${JSON.stringify(wish)}\n`));
		line.setTimeout(ms, () => line.destroy(new Error("the finger doesn't answer")));
		line.on("data", (part) => {
			heard += part;
		});
		line.on("error", fail);
		line.on("close", () => {
			const answer = heard === "" ? { error: "the finger is gone" } : (JSON.parse(heard) as Answer);
			if (typeof answer.error === "string") {
				fail(new Error(answer.error));
			} else {
				done(answer);
			}
		});
	});

function phone(): string {
	const { devices } = JSON.parse(simctl("list", "devices", "available", "-j")) as {
		devices: Readonly<Record<string, readonly { readonly name: string; readonly udid: string }[]>>;
	};
	const known = Object.values(devices)
		.flat()
		.find(({ name }) => name === PHONE);
	if (known !== undefined) {
		return known.udid;
	}
	const { runtimes } = JSON.parse(simctl("list", "runtimes", "-j")) as {
		runtimes: readonly { readonly identifier: string; readonly isAvailable: boolean; readonly platform: string }[];
	};
	const system = runtimes.findLast(({ isAvailable, platform }) => isAvailable && platform === "iOS");
	if (system === undefined) {
		throw new Error("there is no iOS here: `xcodebuild -downloadPlatform iOS`, 9 GB");
	}
	return simctl("create", PHONE, KIND, system.identifier).trim();
}

/** What runs the finger. */
let test: ChildProcess | undefined;
/** It would wait for a phone that is off by now. */
function endTest(): void {
	try {
		process.kill(-(test?.pid ?? Number.NaN), "SIGKILL");
	} catch {
		// It has ended by itself.
	}
}

/** Its finger is a test of Apple's kind that never ends by itself: built once, and after a change to it. */
async function begin(id: string): Promise<void> {
	mkdirSync(kept, { recursive: true });
	const way = ["-destination", `platform=iOS Simulator,id=${id}`];
	const made = ["-project", resolve(import.meta.dirname, "Finger.xcodeproj"), "-scheme", "Finger"];
	run("nice", "xcodebuild", "build-for-testing", "-quiet", ...made, ...way, "-derivedDataPath", join(kept, "built"));
	const how = run("find", built, "-name", "*.xctestrun").trim().split("\n").at(-1) ?? "";
	const log = openSync(join(kept, "finger.log"), "w");
	// Else it gathers logs of the whole Mac for up to ten minutes, each time it is switched off.
	const quiet = ["-collect-test-diagnostics", "never"];
	test = spawn("xcodebuild", ["test-without-building", "-xctestrun", how, ...way, ...quiet], {
		detached: true,
		stdio: ["ignore", log, log],
		env: { ...process.env, TEST_RUNNER_FINGER_PORT: String(PORT) },
	});
	test.unref();
	const until = Date.now() + 90_000;
	while (Date.now() < until) {
		await rest(1000);
		const isThere = await finger({ do: "keyboard" }).then(
			() => true,
			() => false,
		);
		if (isThere) {
			return;
		}
	}
	throw new Error(`the finger doesn't come: ${join(kept, "finger.log")}`);
}

export class Iphone {
	readonly #id: string;
	#film: ChildProcess | undefined;
	#isOff = false;
	constructor(id: string) {
		this.#id = id;
	}
	/** Once it is off nothing is done any more, whoever still wants to. */
	#ask(wish: Wish): Promise<Answer> {
		return this.#isOff ? Promise.reject(new Error("it is off")) : finger(wish);
	}
	/** Opens `address` in Safari. The iPhone is on this Mac: `localhost` is the Mac's. */
	async open(address: string): Promise<void> {
		simctl("openurl", this.#id, address);
		await rest(1000);
	}
	async tap(...on: readonly [string] | readonly [number, number]): Promise<void> {
		await this.#ask(on.length === 1 ? { do: "tap", name: on[0] } : { do: "tap", x: on[0], y: on[1] });
	}
	/** Holds what is there, goes with it to `to`, and rests there before it lets go. */
	async hold(
		x: number,
		y: number,
		to?: { readonly x: number; readonly y: number; readonly rest?: number },
	): Promise<void> {
		await this.#ask({ do: "hold", x, y, toX: to?.x, toY: to?.y, rest: to?.rest });
	}
	async swipe(x: number, y: number, toX: number, toY: number): Promise<void> {
		await this.#ask({ do: "hold", x, y, ms: 20, toX, toY, speed: 1200 });
	}
	/**
	 * A finger for each of `ways`, along its points: where, and when it is there, in ms. Two at one place: it rests there. It goes
	 * evenly between them, so name only the corners: what is shorter than a picture is left out.
	 */
	async path(...ways: readonly (readonly (readonly [x: number, y: number, ms: number])[])[]): Promise<void> {
		await this.#ask({ do: "path", ways: ways.map((way) => way.map(([x, y, ms]) => [x, y, ms / 1000])) });
	}
	/** Two fingers: 2 is twice as large, 0.5 half. */
	async pinch(by: number): Promise<void> {
		await this.#ask({ do: "pinch", by });
	}
	async type(text: string): Promise<void> {
		await this.#ask({ do: "type", text });
	}
	/** All that is called `name` or has it in it, and where. */
	async where(name: string): Promise<readonly Frame[]> {
		return (await this.#ask({ do: "where", name })).found as readonly Frame[];
	}
	async keyboard(): Promise<Frame | undefined> {
		const found = await this.#ask({ do: "keyboard" });
		return "height" in found ? (found as unknown as Frame) : undefined;
	}
	async tree(): Promise<string> {
		return String((await this.#ask({ do: "tree" })).tree);
	}
	picture(file: string): void {
		simctl("io", this.#id, "screenshot", resolve(file));
	}
	/** Films until `cut`. */
	async film(file: string): Promise<void> {
		const how = ["simctl", "io", this.#id, "recordVideo", "--codec=h264", "--force", resolve(file)];
		this.#film = spawn("xcrun", how, { stdio: "ignore" });
		await rest(1500);
	}
	async cut(): Promise<void> {
		const film = this.#film;
		this.#film = undefined;
		if (film !== undefined) {
			const isOver = new Promise((done) => film.once("exit", done));
			film.kill("SIGINT");
			await isOver;
		}
	}
	/** Off, whatever happened. */
	async off(): Promise<void> {
		this.#isOff = true;
		await this.cut();
		await finger({ do: "stop" }, 3000).catch(() => undefined);
		endTest();
		simctl("shutdown", this.#id);
		rmSync(TAKEN, { force: true });
	}
}

/** Has the iPhone for `use`, and switches it off after that. */
export async function withIphone(use: (iphone: Iphone) => Promise<void>): Promise<void> {
	if (!isNight() && idle() < AWAY) {
		throw new Error("somebody sits at the Mac: it waits until they have been away for ten minutes, or for the night");
	}
	try {
		writeFileSync(TAKEN, `${process.cwd()}, since ${new Date().toLocaleTimeString("en-GB")}`, { flag: "wx" });
	} catch (error) {
		throw new Error(`it is in use: ${readFileSync(TAKEN, "utf8")}. If that is long over, remove ${TAKEN}`, {
			cause: error,
		});
	}
	const id = phone();
	const iphone = new Iphone(id);
	const isOff = Promise.withResolvers<never>();
	const watch = setInterval(() => {
		if (!isNight() && idle() < BACK) {
			isOff.reject(new Error("somebody came back to the Mac"));
		}
	}, 5000);
	const longest = setTimeout(() => isOff.reject(new Error("five minutes are over")), LONGEST);
	for (const end of ["SIGINT", "SIGTERM"] as const) {
		process.once(end, () => isOff.reject(new Error("ended")));
	}
	try {
		simctl("bootstatus", id, "-b");
		await Promise.race([begin(id).then(() => use(iphone)), isOff.promise]);
	} finally {
		clearInterval(watch);
		clearTimeout(longest);
		await iphone.off();
	}
}

const short = ({ name, x, y, width, height }: Frame): string =>
	`${Math.round(x)}, ${Math.round(y)}  ${Math.round(width)} × ${Math.round(height)}, ends at ${Math.round(y + height)}  ${name}`;

/** Does one step, as it stands in a file, and answers what there is to say. */
async function step(iphone: Iphone, [what = "", ...words]: readonly string[]): Promise<string | undefined> {
	const text = words.join(" ");
	const [x = 0, y = 0, toX, toY, last] = words.filter((word) => NUMBER.test(word)).map(Number);
	const isPlace = NUMBER.test(words[0] ?? "") && NUMBER.test(words[1] ?? "");
	switch (what) {
		case "open":
			await iphone.open(text);
			return;
		case "tap":
			await (isPlace ? iphone.tap(x, y) : iphone.tap(text));
			return;
		case "hold":
			await iphone.hold(
				x,
				y,
				toX === undefined || toY === undefined ? undefined : { x: toX, y: toY, rest: last ?? 0 },
			);
			return;
		case "swipe":
			await iphone.swipe(x, y, toX ?? x, toY ?? y);
			return;
		case "pinch":
			await iphone.pinch(x);
			return;
		case "type":
			await iphone.type(text);
			return;
		case "wait":
			await rest(x);
			return;
		case "film":
			await iphone.film(text);
			return;
		case "cut":
			await iphone.cut();
			return;
		case "picture":
			iphone.picture(text);
			return;
		case "where":
			return (await iphone.where(text)).map(short).join("\n") || "nowhere";
		case "keyboard": {
			const found = await iphone.keyboard();
			return found === undefined ? "none" : short(found);
		}
		case "tree":
			return iphone.tree();
		default:
			throw new Error(`it can't "${what}"`);
	}
}

if (process.argv[1] === import.meta.filename) {
	const lines = readFileSync(process.argv[2] ?? "/dev/stdin", "utf8")
		.split("\n")
		.map((line) => line.trim())
		.filter((line) => line !== "" && !line.startsWith("#"));
	try {
		await withIphone(async (iphone) => {
			for (const line of lines) {
				const answer = await step(iphone, line.split(SPACES));
				console.log(answer === undefined ? line : `${line}\n    ${answer.replaceAll("\n", "\n    ")}`);
			}
		});
	} catch (error) {
		console.error(error instanceof Error ? error.message : error);
		process.exitCode = 1;
	}
	process.exit();
}
