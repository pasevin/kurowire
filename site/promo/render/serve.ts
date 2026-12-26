// A small server for the film's page: the site as it stands here, the app's own film as pictures, and the app's fonts.

import { execFileSync } from "node:child_process";
import { createReadStream, existsSync, mkdirSync, rmSync, statSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const SITE = fileURLToPath(new URL("../..", import.meta.url));
/** The app's own film (studio/), as pictures the page can show at any moment. */
const REEL = join(tmpdir(), "kurowire-reel");
/** The app's fonts come with Pi: the film's cards wear them, nothing here hands them on. */
const FONTS = join(SITE, "../node_modules/@earendil-works/elanor-fonts/files");
/** Which folder a path is from, by how it begins. */
const ROOTS = [
	["/pi-fonts/", FONTS],
	["/reel/", REEL],
	["/", SITE],
] as const;
const TYPES: Readonly<Record<string, string>> = {
	".html": "text/html",
	".js": "text/javascript",
	".css": "text/css",
	".json": "application/json",
	".svg": "image/svg+xml",
	".woff2": "font/woff2",
	".jpg": "image/jpeg",
};

/** Takes the app's own film apart, unless that is done and nothing newer is there. */
export function unreel(): void {
	for (const layer of ["near", "far"]) {
		const [source, folder] = [join(SITE, `footage/launch-zoom-${layer}.mkv`), join(REEL, layer)];
		if (existsSync(folder) && statSync(folder).mtimeMs >= statSync(source).mtimeMs) {
			continue;
		}
		rmSync(folder, { recursive: true, force: true });
		mkdirSync(folder, { recursive: true });
		execFileSync("ffmpeg", [
			"-v",
			"error",
			"-i",
			source,
			"-pix_fmt",
			"yuvj444p",
			"-q:v",
			"1",
			join(folder, "%05d.jpg"),
		]);
	}
}

/** The file for `pathname`, if there is one and it is in its folder. */
function fileOf(pathname: string): string | undefined {
	for (const [start, root] of ROOTS) {
		if (pathname.startsWith(start)) {
			const file = normalize(join(root, pathname.slice(start.length)));
			return file.startsWith(normalize(root)) && existsSync(file) ? file : undefined;
		}
	}
	return undefined;
}
/** Answers the server and its address, once it listens. */
export async function serve(): Promise<{ readonly server: Server; readonly address: string }> {
	const server = createServer((request, response) => {
		const file = fileOf(new URL(request.url ?? "/", "http://x").pathname);
		if (file === undefined) {
			response.writeHead(404).end();
			return;
		}
		response.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
		createReadStream(file).pipe(response);
	}).listen(0);
	await new Promise((done) => server.once("listening", done));
	return { server, address: `http://127.0.0.1:${(server.address() as AddressInfo).port}` };
}
