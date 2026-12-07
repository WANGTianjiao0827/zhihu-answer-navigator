import { execFileSync } from "node:child_process";
import {
	copyFile,
	cp,
	mkdir,
	mkdtemp,
	readFile,
	stat,
	writeFile,
} from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";

const root = fileURLToPath(new URL("../../", import.meta.url));
const output = join(root, "dist");
const site = join(root, "site");
const downloads = join(site, "download");
const port = Number(process.argv[2] ?? 8000);
if (!Number.isInteger(port) || port < 0 || port > 65535) {
	throw new Error("Provide a port number between 0 and 65535.");
}

await mkdir(output, { recursive: true });
const preview = await mkdtemp(join(output, "shanzhu-preview-"));
await cp(site, preview, {
	recursive: true,
	filter: (source) => source !== downloads,
});

const localDownloads = join(preview, "download");
execFileSync(
	process.execPath,
	[join(root, "scripts/package.js"), localDownloads],
	{
		cwd: root,
		stdio: "inherit",
	},
);
const { version } = JSON.parse(
	await readFile(join(root, "extension/manifest.json"), "utf8"),
);
const file = `shanzhu-${version}.zip`;
const asset = join(localDownloads, file);
const { size } = await stat(asset);
await copyFile(asset, join(localDownloads, "shanzhu-latest.zip"));
await writeFile(
	join(localDownloads, "latest.json"),
	`${JSON.stringify({ version, file, size, publishedAt: new Date().toISOString() }, null, "\t")}\n`,
);
const app = new Hono();
app.use(serveStatic({ root: preview }));
serve(
	{ fetch: app.fetch, hostname: "127.0.0.1", port },
	({ port: actualPort }) => {
		console.log(`山竹本地预览 http://127.0.0.1:${actualPort}`);
	},
);
