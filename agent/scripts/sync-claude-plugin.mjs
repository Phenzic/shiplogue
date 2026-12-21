// Bundle the agent CLI/MCP runtime into the full Claude Code plugin.
// Run after `npm run build`:
//   npm run sync:claude-plugin
//   npm run check:claude-plugin
import { build } from "esbuild";
import { createHash } from "node:crypto";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const plugin = path.resolve(root, "..", "plugins", "shiplogue");
const vendor = path.join(plugin, "vendor", "shiplogue-agent");
const outfile = path.join(vendor, "cli.cjs");
const check = process.argv.includes("--check");

const agentPackage = JSON.parse(await readFile(path.join(root, "package.json"), "utf8"));
const result = await build({
  entryPoints: [path.join(root, "dist", "agent", "src", "cli.js")],
  bundle: true,
  platform: "node",
  format: "cjs",
  target: "node20",
  minify: false,
  sourcemap: false,
  legalComments: "none",
  write: false,
});
const bundle = result.outputFiles[0].text;
const manifest = JSON.stringify({
  name: agentPackage.name,
  version: agentPackage.version,
  private: true,
}, null, 2) + "\n";

if (check) {
  let current = "";
  try { current = await readFile(outfile, "utf8"); } catch {}
  if (current !== bundle) {
    console.error("Claude plugin runtime is stale. Run: npm run sync:claude-plugin");
    process.exit(1);
  }
  console.log("Claude plugin runtime is in sync");
  process.exit(0);
}

await mkdir(vendor, { recursive: true });
await writeFile(outfile, bundle);
await writeFile(path.join(vendor, "package.json"), manifest);
const digest = createHash("sha256").update(bundle).digest("hex").slice(0, 12);
console.log(`Bundled agent ${agentPackage.version} into ${path.relative(root, outfile)} (${digest})`);
