// What ffmpeg makes of the pictures the camera took.
import { execFile } from "node:child_process";

/** How wide a clip is, and how many pictures a second it has. */
export const WIDE = Number(process.env.STUDIO_WIDTH ?? 1920);
export const RATE = Number(process.env.STUDIO_FPS ?? 30);

const ffmpeg = (...argv: string[]) =>
	new Promise<void>((done, failed) =>
		execFile("ffmpeg", ["-y", "-loglevel", "error", ...argv], { maxBuffer: 64 * 1024 * 1024 }, (error, _out, said) =>
			error === null ? done() : failed(new Error(`ffmpeg: ${said.slice(-1500)}`)),
		),
	);

/** A clip out of the pictures in `list`, each as long as it says there: `crop` is what is seen of them. */
export const clip = (list: string, crop: string, wide: number, to: string) =>
	ffmpeg(
		...["-f", "concat", "-safe", "0", "-i", list],
		// The page's pictures are full range; a film says which colours it means, or each browser guesses.
		...[
			"-vf",
			`${crop},fps=${RATE},scale=${wide}:-2:flags=lanczos:in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p`,
		],
		...["-c:v", "libx264", "-preset", "slow", "-crf", "19", "-aq-mode", "3", "-movflags", "+faststart"],
		...["-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv"],
		to,
	);

/** One picture after the other, 60 a second, in the page's own colours. */
export const reel = (pictures: string, to: string) =>
	ffmpeg("-framerate", "60", "-i", pictures, "-c:v", "libx264rgb", "-preset", "medium", "-crf", "5", to);
