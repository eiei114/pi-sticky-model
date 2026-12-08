import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { selectPreviousStableTag } from "../scripts/release-tags.mjs";

const workflow = readFileSync(new URL("../.github/workflows/auto-release.yml", import.meta.url), "utf8");
const publishWorkflow = readFileSync(new URL("../.github/workflows/publish.yml", import.meta.url), "utf8");
const releaseDoc = readFileSync(new URL("../docs/release.md", import.meta.url), "utf8");

test("auto release is opt-in and requires both release permissions", () => {
  assert.match(workflow, /workflow_dispatch:/);
  assert.doesNotMatch(workflow, /^\s+push:/m);
  assert.match(workflow, /release_allowed:[\s\S]*?default: false/);
  assert.match(workflow, /package_publish_expected:[\s\S]*?default: false/);
  assert.match(workflow, /if: github\.ref == 'refs\/heads\/main' && inputs\.release_allowed == true && inputs\.package_publish_expected == true/);
});

test("stable baseline selects an older tag, excluding prereleases, current, and future tags", () => {
  assert.equal(selectPreviousStableTag([
    "v1.2.5", "v9.0.0-rc.1", "v1.2.4", "v1.2.3", "v1.2.2", "nightly", "1.0.0",
  ], "v1.2.4"), "v1.2.3");
  assert.equal(selectPreviousStableTag(["v1.2.5", "v1.2.4", "v1.2.4-rc.1"], "v1.2.4"), "");
});

test("stable baseline uses numeric ordering instead of Git's version-refname ordering", () => {
  assert.equal(selectPreviousStableTag([
    "v1.10.0", "v1.2.0", "v1.09.0",
  ], "v1.10.0"), "v1.09.0");
});

test("both release stages use the stable baseline after setting TAG", () => {
  assert.match(workflow, /TAG="v\$\{CURRENT_VERSION\}"\s+PREVIOUS_TAG=\$\(node scripts\/release-tags\.mjs "\$TAG"\)/);
  assert.match(workflow, /PREV_TAG=\$\(node scripts\/release-tags\.mjs "\$TAG"\)/);
  assert.doesNotMatch(workflow, /git tag --sort=-version:refname \| head -1/);
});

test("release doc states the manual-only contract the workflows enforce", () => {
  assert.match(releaseDoc, /`\.github\/workflows\/auto-release\.yml` is manual-only/);

  // Input names come from the workflow's workflow_dispatch inputs, so the doc
  // must keep naming whichever inputs the workflow actually declares.
  const inputNames = [...workflow.matchAll(/^ {6}(\w+):$/gm)].map((match) => match[1]).sort();
  assert.deepEqual(inputNames, ["package_publish_expected", "release_allowed"]);
  for (const name of inputNames) {
    assert.match(workflow, new RegExp(`${name}:[\\s\\S]*?default: false`));
    assert.ok(releaseDoc.includes(`\`${name}\``), `docs/release.md must name the ${name} input`);
  }
  assert.match(releaseDoc, /Both inputs default to `false`, and the job is skipped unless both are enabled/);

  assert.match(publishWorkflow, /echo "skip=true"/);
  assert.match(publishWorkflow, /if: steps\.published\.outputs\.skip != 'true'/);
  assert.match(releaseDoc, /skips `name@version` if that exact package version already exists on npm/);
});

test("publish.yml keeps the release-event guard that prevents publishing twice", () => {
  assert.match(publishWorkflow, /if: github\.event_name != 'release' \|\| github\.actor != 'github-actions\[bot\]'/);
  assert.match(releaseDoc, /cannot publish the same version twice/);
});
