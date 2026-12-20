import { readFileSync } from "node:fs";

// Only these public files are embedded when the UI package is built.
const files = [
  ["style.css", "text/css", new URL("../public/style.css", import.meta.url)],
  ["client.js", "text/javascript", new URL("../public/client.js", import.meta.url)],
  ["mark.svg", "image/svg+xml", new URL("../public/mark.svg", import.meta.url)],
  [
    "inter.woff2",
    "font/woff2",
    new URL(import.meta.resolve("@fontsource-variable/inter/files/inter-latin-wght-normal.woff2")),
  ],
  [
    "space-grotesk.woff2",
    "font/woff2",
    new URL(
      import.meta.resolve(
        "@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2",
      ),
    ),
  ],
] as const;

export const resources = files.map(
  ([name, type, file]) => [name, type, readFileSync(file, "base64")] as const,
);
