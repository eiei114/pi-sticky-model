import assert from "node:assert/strict";
import { readdir, readFile, stat } from "node:fs/promises";
import { extname, join, relative, resolve } from "node:path";
import test from "node:test";
import { SDK_PACKAGE_NAMES, sdkVersionsFromManifest } from "../scripts/pi-sdk-smoke-contract.mjs";

const ROOT = resolve(import.meta.dirname, "..");
const packageJson = JSON.parse(await readFile(join(ROOT, "package.json"), "utf8"));

const PEER_SCOPE = "@earendil-works/";
const SOURCE_EXTENSIONS = new Set([".ts", ".mts", ".cts", ".js", ".mjs", ".cjs"]);

// Matches every module specifier position: `import ... from "x"`, `export ... from "x"`,
// bare `import "x"`, dynamic `import("x")` and `require("x")`.
const SPECIFIER_PATTERN = /(?:\bfrom\s*|\bimport\s*\(\s*|\brequire\s*\(\s*|\bimport\s+)["']([^"'\n]+)["']/g;

function isSourceFile(path) {
  return SOURCE_EXTENSIONS.has(extname(path));
}

/** Bare package name of a specifier, or null for relative and builtin specifiers. */
function packageName(specifier) {
  if (specifier.startsWith(".") || specifier.startsWith("/") || specifier.startsWith("node:")) return null;
  const segments = specifier.split("/");
  return specifier.startsWith("@") && segments.length > 1 ? segments.slice(0, 2).join("/") : segments[0];
}

/** Package names imported by the given source texts. */
function importedPackageNames(sources) {
  const names = new Set();
  for (const source of sources) {
    for (const match of source.matchAll(SPECIFIER_PATTERN)) {
      const name = packageName(match[1]);
      if (name) names.add(name);
    }
  }
  return names;
}

/**
 * Both drift directions between the manifest peer list and the shipped imports:
 * peers nothing imports, and shipped Pi SDK imports no peer covers.
 */
function peerDrift(peerDependencies, importedNames) {
  const peers = Object.keys(peerDependencies ?? {});
  return {
    unimportedPeers: peers.filter((name) => !importedNames.has(name)).sort(),
    undeclaredPeers: [...importedNames]
      .filter((name) => name.startsWith(PEER_SCOPE) && !peers.includes(name))
      .sort(),
  };
}

async function collectFiles(directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await collectFiles(path));
    else files.push(path);
  }
  return files;
}

/** Paths, relative to the repository root, of the source files `package.json` `files` ships. */
async function shippedSourceFiles(manifest, root) {
  const paths = [];
  for (const entry of manifest.files ?? []) {
    const path = join(root, entry.replace(/\/+$/, ""));
    paths.push(...((await stat(path)).isDirectory() ? await collectFiles(path) : [path]));
  }
  return paths
    .map((path) => relative(root, path).replaceAll("\\", "/"))
    .filter(isSourceFile)
    .sort();
}

async function shippedSourceTexts() {
  const files = await shippedSourceFiles(packageJson, ROOT);
  return Promise.all(files.map(async (file) => readFile(join(ROOT, file), "utf8")));
}

test("peerDependencies match the imports of the shipped files", async () => {
  const sources = await shippedSourceTexts();
  assert.ok(sources.length > 0, "package.json files must ship at least one source file");

  const imported = importedPackageNames(sources);
  assert.ok(imported.size > 0, "shipped source files must import at least one package");
  assert.deepEqual(
    peerDrift(packageJson.peerDependencies, imported),
    { unimportedPeers: [], undeclaredPeers: [] },
  );
});

test("peer guard fails when a peer dependency has no import in a shipped file", () => {
  const imported = importedPackageNames([
    'import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";',
  ]);
  assert.deepEqual(
    peerDrift({ "@earendil-works/pi-coding-agent": "*", "@earendil-works/pi-tui": "*" }, imported).unimportedPeers,
    ["@earendil-works/pi-tui"],
  );
});

test("peer guard fails when a shipped @earendil-works import has no peer dependency", () => {
  const imported = importedPackageNames([
    'import { Type } from "typebox";\nexport * from "@earendil-works/pi-ai/providers";',
    'const ui = await import("@earendil-works/pi-tui");',
  ]);
  assert.deepEqual(
    peerDrift({ "@earendil-works/pi-coding-agent": "*" }, imported).undeclaredPeers,
    ["@earendil-works/pi-ai", "@earendil-works/pi-tui"],
  );
});

test("devDependencies keep the smoke SDK pins and typebox", () => {
  const sdkVersions = sdkVersionsFromManifest(packageJson);
  assert.deepEqual([...Object.keys(sdkVersions)].sort(), [...SDK_PACKAGE_NAMES].sort());
  for (const [name, version] of Object.entries(sdkVersions)) {
    assert.match(version, /^\d+\.\d+\.\d+$/, `${name} must stay an exact devDependency pin`);
  }
  assert.ok("typebox" in packageJson.devDependencies, "the Pi SDK smoke needs typebox installed");
  for (const name of Object.keys(packageJson.peerDependencies)) {
    assert.ok(name in packageJson.devDependencies, `${name} must also be a devDependency so typecheck resolves it`);
  }
});
