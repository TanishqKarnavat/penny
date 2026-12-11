import { Resvg } from "@resvg/resvg-js";
import { readFile, writeFile } from "node:fs/promises";
const icon = await readFile(new URL("../public/penny.svg", import.meta.url));
for (const size of [180, 192, 512]) {
  const filename = size === 180 ? "apple-touch-icon.png" : `penny-${size}.png`;
  const png = new Resvg(icon, { fitTo: { mode: "width", value: size } })
    .render()
    .asPng();
  await writeFile(new URL("../public/" + filename, import.meta.url), png);
}
