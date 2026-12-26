// From moments to a film. A picture is several moments of half its time, as a shutter sees them: more of them, the faster
// the picture moves. ffmpeg makes one of them, and puts all pictures together with the sound.

import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { sure } from "../../../sure.ts";
import type { Page } from "./page.ts";

const ffmpeg = (...argv: readonly string[]) =>
	execFileSync("ffmpeg", ["-v", "error", "-y", ...argv], { stdio: "inherit" });

/** What is made: from which second to which, with how many pictures in each; a draft has only one moment of each. */
export interface Plan {
	readonly from: number;
	readonly to: number;
	readonly fps: number;
	readonly draft: boolean;
}
/** Pictures in a row with as many moments each. */
interface Run {
	readonly from: number;
	count: number;
	readonly moments: number;
}
/** A picture is open for half its time; no two moments of it are more than three pixels apart. */
const momentsAt = (pace: number, fps: number) => [4, 8, 16, 24].find((n) => (pace * 0.5) / fps / n <= 3) ?? 32;
function runsOf(paces: readonly number[], first: number, { fps, draft }: Plan): readonly Run[] {
	const runs: Run[] = [];
	for (const [n, pace] of paces.entries()) {
		const moments = draft ? 1 : momentsAt(pace, fps);
		const run = runs.at(-1);
		// A run is no longer than four seconds: its moments are gone from the disk before the next one's are made.
		if (run?.moments === moments && run.count < 4 * fps) {
			run.count += 1;
		} else {
			runs.push({ from: first + n, count: 1, moments });
		}
	}
	return runs;
}

/** Takes all the moments of a run: whichever page is free takes the next one. */
async function shoot(
	pages: readonly Page[],
	{ from, count, moments }: Run,
	fps: number,
	folder: string,
): Promise<void> {
	const times = Array.from(
		{ length: count * moments },
		(_, n) => (from + Math.floor(n / moments) + ((n % moments) / moments) * 0.5) / fps,
	);
	const left = times.entries();
	await Promise.all(
		pages.map(async (page) => {
			for (const [n, t] of left) {
				await page.shoot(t, join(folder, `${String(n).padStart(6, "0")}.jpg`));
			}
		}),
	);
}
/** The moments of a picture become one, in ten bits: what is dark stays smooth. */
function blend(folder: string, moments: number, fps: number, film: string): void {
	const weights = Array.from({ length: moments }, () => 1).join(" ");
	const mixed = `,tmix=frames=${moments}:weights='${weights}',select='eq(mod(n+1\\,${moments})\\,0)'`;
	ffmpeg(
		...["-framerate", String(fps * moments), "-i", join(folder, "%06d.jpg")],
		...["-vf", `format=gbrp10le${moments > 1 ? mixed : ""},setpts=N/${fps}/TB`],
		// Without a loss: x264 breaks the edges of large letters in this format.
		...["-r", String(fps), "-c:v", "ffv1", "-level", "3", "-slices", "24", "-threads", "16", film],
	);
}

/**
 * Makes the film's pictures in the folder `work`, on as many `pages` at once, and answers the list of what they are in.
 * `since`: how long it takes so far.
 */
export async function develop(pages: readonly Page[], plan: Plan, work: string, since: () => string): Promise<string> {
	const { from, to, fps } = plan;
	const [first, last] = [Math.round(from * fps), Math.round(to * fps)];
	const runs = runsOf(await sure(pages[0]).paces(first, last - first, fps), first, plan);
	const all = runs.reduce((sum, { count, moments }) => sum + count * moments, 0);
	console.log(`${last - first} pictures of ${all} moments in ${runs.length} runs`);
	let done = 0;
	const parts: string[] = [];
	for (const [n, run] of runs.entries()) {
		const [folder, film] = [join(work, `${n}`), join(work, `${String(n).padStart(4, "0")}.mkv`)];
		mkdirSync(folder);
		await shoot(pages, run, fps, folder);
		blend(folder, run.moments, fps, film);
		rmSync(folder, { recursive: true, force: true });
		parts.push(`file '${film}'`);
		done += run.count * run.moments;
		if (n % 10 === 0 || n === runs.length - 1) {
			console.log(`${done} of ${all}, ${since()}`);
		}
	}
	const list = join(work, "list.txt");
	writeFileSync(list, parts.join("\n"));
	return list;
}

// The page's pictures are full range; a film says which colours it means, or each player guesses.
const FILM =
	"scale=out_range=tv:out_color_matrix=bt709,format=yuv420p,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709";
// A grain that keeps dark areas from banding. No light is spread over it all: each has its own, and letters stay sharp.
const LOOK = [
	"[0:v]format=gbrp10le,split[large][small]",
	`[large]noise=alls=5:allf=t,${FILM}[full]`,
	`[small]scale=1920:-1:flags=lanczos,noise=alls=3:allf=t,${FILM}[hd]`,
].join(";");
const PICTURE = ["-c:v", "libx264", "-preset", "slow", "-aq-mode", "3", "-movflags", "+faststart"];
const COLOUR = ["-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709"];
const SOUND = ["-c:a", process.platform === "darwin" ? "aac_at" : "aac", "-b:a", "320k", "-shortest"];
/** Puts together what is on `list`, with `music` if there is any: as `large` as it was drawn, and 1920 wide (`hd`). */
export function cut(list: string, music: string | undefined, large: string, hd: string): void {
	const [sound, coded] = music === undefined ? [[], []] : [["-map", "1:a"], SOUND];
	ffmpeg(
		...["-f", "concat", "-safe", "0", "-i", list, ...(music === undefined ? [] : ["-i", music])],
		...["-filter_complex", LOOK],
		...["-map", "[full]", ...sound, ...PICTURE, "-crf", "19", ...COLOUR, ...coded, large],
		...["-map", "[hd]", ...sound, ...PICTURE, "-crf", "15", ...COLOUR, ...coded, hd],
	);
}
