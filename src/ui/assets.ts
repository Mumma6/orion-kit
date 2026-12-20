export const assets = [
  ["style.css", "text/css", "public/style.css"],
  ["client.js", "text/javascript", "public/client.js"],
  ["mark.svg", "image/svg+xml", "public/mark.svg"],
  ...["inter", "space-grotesk"].map(
    (font) =>
      [
        `${font}.woff2`,
        "font/woff2",
        `node_modules/@fontsource-variable/${font}/files/${font}-latin-wght-normal.woff2`,
      ] as const,
  ),
] as const;
