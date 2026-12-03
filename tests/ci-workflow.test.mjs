import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const ciWorkflow = readFileSync(new URL("../.github/workflows/ci.yml", import.meta.url), "utf8");
const packageJson = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const healthCheck = readFileSync(new URL("../docs/health-check.md", import.meta.url), "utf8");

const scriptCommands = Object.values(packageJson.scripts).join("\n");

function setupActions() {
  return [...ciWorkflow.matchAll(/- uses:\s*(\S+)/g)]
    .map((match) => match[1])
    .filter((action) => /(?:^|\/)setup-/.test(action));
}

function toolName(action) {
  return action.split("/").pop().split("@")[0].replace(/^setup-/, "");
}

function runSteps() {
  return [...ciWorkflow.matchAll(/^\s*- run:\s*(.+)$/gm)].map((match) => match[1].trim());
}

function documentedCiRow() {
  return healthCheck
    .split("\n")
    .find((line) => line.startsWith("| `.github/workflows/ci.yml` |"));
}

test("CI installs no toolchain that package scripts do not invoke", () => {
  const unused = setupActions()
    .map((action) => ({ action, tool: toolName(action) }))
    .filter(({ tool }) => !new RegExp(`\\b${tool}\\b`).test(scriptCommands));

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
