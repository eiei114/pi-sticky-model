import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const ciWorkflow = readFileSync(new URL("../.github/workflows/ci.yml", import.meta.url), "utf8");
const packageJson = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const healthCheck = readFileSync(new URL("../docs/health-check.md", import.meta.url), "utf8");

const scriptCommands = Object.values(packageJson.scripts).join("\n");

// Steps are parsed as blocks so a step is found whether its keys sit on the
// dash line (`- run: npm ci`) or not (`- name: Set up Bun` + `  uses: ...`),
// and regardless of key order.
function stepBlocks() {
  const lines = ciWorkflow.split(/\r?\n/);
  const stepsIndex = lines.findIndex((line) => /^\s*steps:\s*$/.test(line));
  assert.notEqual(stepsIndex, -1, "ci.yml must declare a steps list");

  const stepsIndent = lines[stepsIndex].search(/\S/);
  const blocks = [];

  for (let i = stepsIndex + 1; i < lines.length; i += 1) {
    const line = lines[i];
    if (line.trim() === "" || line.trimStart().startsWith("#")) continue;

    const lineIndent = line.search(/\S/);
    if (lineIndent <= stepsIndent) break;

    const item = line.match(/^(\s*)- (.*)$/);
    if (item) {
      blocks.push({ indent: item[1].length, lines: [item[2]] });
      continue;
    }

    blocks.at(-1)?.lines.push(line);
  }

  return blocks;
}

function stepValue(block, key) {
  const keyPattern = new RegExp(`^\\s*${key}:`);
  const index = block.lines.findIndex((line) => keyPattern.test(line));
  if (index === -1) return null;

  const raw = block.lines[index].replace(keyPattern, "").trim();
  if (!/^[|>][-+]?$/.test(raw)) return unquote(raw);

  const folded = [];
  for (let i = index + 1; i < block.lines.length; i += 1) {
    const line = block.lines[i];
    if (line.trim() !== "" && line.search(/\S/) <= block.indent) break;
    folded.push(line.trim());
  }

  return unquote(folded.join("\n").trim());
}

function unquote(value) {
  if (value === "") return null;
  return value.replace(/^(['"])(.*)\1$/, "$2");
}

function setupActions() {
  return stepBlocks()
    .map((block) => stepValue(block, "uses"))
    .filter((action) => action !== null && /(?:^|\/)setup-/.test(action));
}

function toolName(action) {
  return action.split("/").pop().split("@")[0].replace(/^setup-/, "");
}

function runSteps() {
  return stepBlocks()
    .map((block) => stepValue(block, "run"))
    .filter((command) => command !== null);
}

function documentedCiRow() {
  return healthCheck
    .split(/\r?\n/)
    .find((line) => line.startsWith("| `.github/workflows/ci.yml` |"));
}

test("CI installs no toolchain that package scripts do not invoke", () => {
  const unused = setupActions()
    .map((action) => ({ action, tool: toolName(action) }))
    .filter(({ tool }) => !new RegExp(`\\b${tool.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(scriptCommands));

  assert.deepEqual(
    unused,
    [],
    "remove the setup action or add a package script that uses it",
  );
});

test("CI executes npm run ci as its entry point", () => {
  assert.equal(runSteps().at(-1), "npm run ci");
});

test("CI Node major matches the documented health-check toolchain", () => {
  const workflowMajor = Number(ciWorkflow.match(/node-version:\s*(\d+)/)?.[1]);
  const documentedMajor = Number(documentedCiRow()?.match(/\bNode (\d+)\b/)?.[1]);

  assert.ok(Number.isInteger(workflowMajor), "ci.yml must pin an integer node-version");
  assert.equal(documentedMajor, workflowMajor);
});
