import { readFile, writeFile, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
const files = [
  "/",
  "/manifest.webmanifest",
  "/apple-touch-icon.png",
  "/penny.svg",
  ...(await readdir("dist/assets")).map((name) => "/assets/" + name),
];
const sw = await readFile("scripts/worker.js", "utf8");
const version = createHash("sha256")
  .update(await readFile("dist/index.html"))
  .update(sw)
  .digest("hex")
  .slice(0, 16);
await writeFile(
  "dist/sw.js",
  `const cacheName="penny-shell-${version}",files=${JSON.stringify(files)};\n` +
    sw,
);
