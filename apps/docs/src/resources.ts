import { readFileSync } from "node:fs";

const chapters = [
  ["", "Quick start", "start"],
  ["architecture", "Architecture", "architecture"],
  ["customize", "Customization", "customize"],
  ["billing", "Billing", "billing"],
  ["operations", "Operations", "operations"],
  ["migration", "Migration", "migration"],
] as const;

export const resources = chapters.map(
  ([slug, label, file]) =>
    [slug, label, readFileSync(new URL(`../content/${file}.md`, import.meta.url), "utf8")] as const,
);
