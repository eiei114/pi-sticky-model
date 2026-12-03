import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  behaviorAssertions,
  parseJsonLines,
  redactTemporaryPaths,
  resolveSmokeReportPath,
  SDK_PACKAGE_NAMES,
  sdkVersionsFromManifest,
  VERIFICATION_CONTRACT,
} from "../scripts/pi-sdk-smoke-contract.mjs";
import { resolve } from "node:path";

const packageManifest = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
const sdkVersions = sdkVersionsFromManifest(packageManifest);

const response = (id, command, data = {}, success = true) => ({
  id,
  type: "response",
  command,
  success,
  data,
});

function featureResponses() {
  return [
    response("select-model-a", "set_model"),
    response("new-session", "new_session", { cancelled: false }),
    response("select-model-b", "set_model"),
    response("resume-session-a", "switch_session", { cancelled: false }),
    response("restored-state", "get_state", {
      model: { provider: "sticky-smoke", id: "sticky-a" },
      thinkingLevel: "high",
    }),
  ];
}

test("smoke report contract derives SDK versions from package manifest pins", () => {
  assert.equal(VERIFICATION_CONTRACT, "pi-sdk-behavior-v2");
  assert.deepEqual(Object.keys(sdkVersions), SDK_PACKAGE_NAMES);
  assert.deepEqual(sdkVersions, Object.fromEntries(SDK_PACKAGE_NAMES.map((name) => [
    name,
    packageManifest.devDependencies[name],
  ])));
  assert.throws(() => sdkVersionsFromManifest({ devDependencies: {} }), /Missing exact Pi SDK devDependency pin/);
});

test("committed smoke report matches the manifest contract and records only passing cases", async () => {
  const committedReport = JSON.parse(
    await readFile(new URL("../docs/verification/pi-sdk-smoke.json", import.meta.url), "utf8"),
  );
  const assertReportContract = (report) => {
    assert.equal(report.verification_contract, VERIFICATION_CONTRACT);
    assert.deepEqual(report.sdk_versions, sdkVersionsFromManifest(packageManifest));
    assert.equal(report.unhandled_errors, 0);
    assert.equal(report.extension_load_errors, 0);
    assert.ok(report.cases.length > 0, "committed report must contain smoke cases");
    for (const smokeCase of report.cases) {
      assert.equal(smokeCase.passed, true, `smoke case ${smokeCase.name} must pass`);
    }
  };
  assertReportContract(committedReport);

  const driftedVersions = structuredClone(committedReport);
  driftedVersions.sdk_versions[SDK_PACKAGE_NAMES[0]] = "0.0.0-drift";
  assert.throws(() => assertReportContract(driftedVersions), /Expected values to be strictly deep-equal/);

  const failedCase = structuredClone(committedReport);
  failedCase.cases[0].passed = false;
  assert.throws(() => assertReportContract(failedCase), /must pass/);
});

test("JSON line parser keeps valid RPC responses and ignores non-JSON output", () => {
  assert.deepEqual(parseJsonLines('noise\n{"type":"response","success":true}\n'), [
    { type: "response", success: true },
  ]);
});

test("smoke report defaults to temporary storage and accepts an explicit repository path", () => {
  const repositoryRoot = resolve("smoke-test-repository");
  const temporaryDirectory = resolve("smoke-test-temporary-directory");
  assert.equal(
    resolveSmokeReportPath(repositoryRoot, undefined, temporaryDirectory),
    resolve(temporaryDirectory, "pi-sticky-model-smoke.json"),
  );
  assert.equal(
    resolveSmokeReportPath(repositoryRoot, "docs/verification/pi-sdk-smoke.json", temporaryDirectory),
    resolve(repositoryRoot, "docs/verification/pi-sdk-smoke.json"),
  );
  assert.equal(
    resolveSmokeReportPath(repositoryRoot, " \tdocs/verification/pi-sdk-smoke.json\n", temporaryDirectory),
    resolve(repositoryRoot, "docs/verification/pi-sdk-smoke.json"),
  );
  assert.equal(
    resolveSmokeReportPath(repositoryRoot, " \t\n", temporaryDirectory),
    resolve(temporaryDirectory, "pi-sticky-model-smoke.json"),
  );
});

test("smoke report redacts nested temporary roots from output and response data", () => {
  const temporaryRoot = resolve("multica-task-private-root");
  const report = redactTemporaryPaths({
    evidence: `Pi session path: ${temporaryRoot}/scenario-agent/sessions/session.jsonl; encoded path: ${temporaryRoot.replaceAll("\\", "\\\\")}\\scenario-agent\\sessions\\session.jsonl`,
    observed: { sessionFile: `${temporaryRoot}\\scenario-agent\\sessions\\session.jsonl` },
  }, temporaryRoot);
  const serialized = JSON.stringify(report);
  assert.match(serialized, /<SMOKE_TEMP>/);
  assert.doesNotMatch(serialized, /multica-task-private-root/);
});

test("positive feature response proves session restore and preserves thinking level", () => {
  const assertions = behaviorAssertions("happy_path", {
    responses: featureResponses(),
    exit_code: 0,
  });
  assert.equal(assertions[0].id, "feature_response");
  assert.equal(assertions[0].passed, true);
});

test("missing model/session response fails the positive feature assertion", () => {
  const assertions = behaviorAssertions("happy_path", {
    responses: [response("restored-state", "get_state", {
      model: { provider: "sticky-smoke", id: "sticky-b" },
      thinkingLevel: "low",
    })],
    exit_code: 0,
  });
  assert.equal(assertions[0].passed, false);
});

test("handled-error assertion rejects a missing or unexpected negative response", () => {
  const missing = behaviorAssertions("error_path", { responses: [], exit_code: 0 });
  const unexpected = behaviorAssertions("error_path", {
    responses: [response("missing-model", "set_model", {}, true)],
    exit_code: 0,
  });
  assert.equal(missing[0].passed, false);
  assert.equal(unexpected[0].passed, false);
});

test("host-shell assertion rejects a missing or incorrect pinned CLI version", () => {
  const expectedVersion = sdkVersions["@earendil-works/pi-coding-agent"];
  const missing = behaviorAssertions("host_shell", {
    responses: [],
    exit_code: 0,
    fullOutput: "",
    expectedVersion,
  });
  const incorrect = behaviorAssertions("host_shell", {
    responses: [],
    exit_code: 0,
    fullOutput: `${expectedVersion}.wrong\n`,
    expectedVersion,
  });
  assert.equal(missing[0].passed, false);
  assert.equal(incorrect[0].passed, false);
  const correct = behaviorAssertions("host_shell", {
    responses: [],
    exit_code: 0,
    fullOutput: `${expectedVersion}\n`,
    expectedVersion,
  });
  assert.equal(correct[0].passed, true);
});
