import { deepStrictEqual } from "node:assert";
import { writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

// Evaluate only the workspace's explicit resource list. Production imports the
// resulting data module without opening files or resolving font packages.
const output = pathToFileURL("dist/resources.js");
const { resources } = await import(output.href);
const code = `export const resources = ${JSON.stringify(resources)};\n`;

// Prove the generated module is self-contained and preserves the exact data.
const packed = await import(`data:text/javascript;base64,${Buffer.from(code).toString("base64")}`);
deepStrictEqual(packed.resources, resources);
await writeFile(output, code);
