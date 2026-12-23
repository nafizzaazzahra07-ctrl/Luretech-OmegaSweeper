import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { calculateDiscount } from "../src/targets/discount-engine.js";
import { syncPayment } from "../src/targets/payment-sync.js";
import { processFolder } from "../src/targets/shell-runner.js";
import { fixNext } from "../src/fixer.js";
import { scan } from "../src/scanner.js";
import { fetchOpenIssues } from "../src/sonar-client.js";
import { logEvent, main } from "../src/index.js";

async function inTemporaryDirectory(callback) {
  const originalDirectory = process.cwd();
  const temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "omegasweeper-test-"));
  process.chdir(temporaryDirectory);
  try {
    await callback(temporaryDirectory);
  } finally {
    process.chdir(originalDirectory);
    fs.rmSync(temporaryDirectory, { recursive: true, force: true });
  }
}

async function silenceConsole(callback) {
  const originalLog = console.log;
  const originalError = console.error;
  console.log = () => {};
  console.error = () => {};
  try {
    await callback();
  } finally {
    console.log = originalLog;
    console.error = originalError;
  }
}

function writeState(state) {
  fs.mkdirSync("runs", { recursive: true });
  fs.writeFileSync("runs/state.json", JSON.stringify(state));
}

function replaceFetch(fetchImplementation) {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = fetchImplementation;
  return () => {
    globalThis.fetch = originalFetch;
  };
}

test("calculateDiscount covers premium and non-premium tiers", () => {
  assert.equal(calculateDiscount({ isPremium: true, years: 6, isVip: true }), 0.5);
  assert.equal(calculateDiscount({ isPremium: true, years: 6, isVip: false }), 0.3);
  assert.equal(calculateDiscount({ isPremium: true, years: 5, isVip: true }), 0.2);
  assert.equal(calculateDiscount({ isPremium: false, isGold: true }), 0.1);
  assert.equal(calculateDiscount({ isPremium: false, isGold: false }), 0.05);
});

test("syncPayment accepts an ID and rejects a missing ID", () => {
  assert.equal(syncPayment({ id: "payment-1" }), undefined);
  assert.throws(() => syncPayment({}), { message: "Missing ID" });
});

test("processFolder logs successful and failed read-only ls calls", async () => {
  await inTemporaryDirectory(async (directory) => {
    await silenceConsole(async () => {
      processFolder(directory);
      processFolder(path.join(directory, "not-present"));
      await new Promise((resolve) => setTimeout(resolve, 100));
    });
  });
});

test("fetchOpenIssues validates its token, handles API errors, and maps issues", async () => {
  const originalToken = process.env.SONAR_TOKEN;
  const restoreFetch = replaceFetch(async () => ({
    ok: true,
    json: async () => ({
      issues: [{
        key: "issue-1",
        component: "project:src/file.js",
        line: 4,
        rule: "rule-1",
        message: "Example issue",
        type: "BUG",
      }],
    }),
  }));
  try {
    delete process.env.SONAR_TOKEN;
    await assert.rejects(fetchOpenIssues(), { message: "SONAR_TOKEN not set" });

    process.env.SONAR_TOKEN = "test-token";
    const issues = await fetchOpenIssues();
    assert.deepEqual(issues, [{
      key: "issue-1",
      component: "project:src/file.js",
      line: 4,
      rule: "rule-1",
      message: "Example issue",
      type: "BUG",
    }]);

    globalThis.fetch = async () => ({ ok: false, statusText: "Unavailable" });
    await assert.rejects(fetchOpenIssues(), { message: "SonarQube API error: Unavailable" });
  } finally {
    restoreFetch();
    if (originalToken === undefined) delete process.env.SONAR_TOKEN;
    else process.env.SONAR_TOKEN = originalToken;
  }
});

test("scan enqueues only issues not already pending or completed", async () => {
  await inTemporaryDirectory(async () => {
    const existing = { key: "pending-1", component: "project:one.js" };
    const restoreFetch = replaceFetch(async () => ({
      ok: true,
      json: async () => ({
        issues: [
          { key: "completed-1", component: "project:done.js" },
          existing,
          { key: "fresh-1", component: "project:fresh.js", line: 2, rule: "r", message: "m", type: "BUG" },
        ],
      }),
    }));
    const originalToken = process.env.SONAR_TOKEN;
    process.env.SONAR_TOKEN = "test-token";
    try {
      writeState({
        pending: [existing],
        completed: ["completed-1"],
      });
      await silenceConsole(async () => {
        assert.equal(await scan(), true);
        assert.equal(await scan(), false);
      });
      const state = JSON.parse(fs.readFileSync("runs/state.json", "utf8"));
      assert.deepEqual(state.pending.map((issue) => issue.key), ["pending-1", "fresh-1"]);
      const events = fs.readFileSync("runs/events.jsonl", "utf8").trim().split("\n");
      assert.equal(events.length, 1);
      assert.equal(JSON.parse(events[0]).issueKey, "fresh-1");
    } finally {
      restoreFetch();
      if (originalToken === undefined) delete process.env.SONAR_TOKEN;
      else process.env.SONAR_TOKEN = originalToken;
    }
  });
});

test("scan handles missing state and an issue-free result without writing state", async () => {
  await inTemporaryDirectory(async () => {
    const originalToken = process.env.SONAR_TOKEN;
    process.env.SONAR_TOKEN = "test-token";
    const restoreFetch = replaceFetch(async () => ({
      ok: true,
      json: async () => ({ issues: [] }),
    }));
    try {
      await silenceConsole(async () => assert.equal(await scan(), false));
      assert.equal(fs.existsSync("runs/state.json"), false);
    } finally {
      restoreFetch();
      if (originalToken === undefined) delete process.env.SONAR_TOKEN;
      else process.env.SONAR_TOKEN = originalToken;
    }
  });
});

test("fixNext handles absent, empty, missing, and successfully fixed state", async () => {
  await inTemporaryDirectory(async (directory) => {
    await silenceConsole(async () => {
      await fixNext();
      writeState({ pending: [], completed: [] });
      await fixNext();

      const missingIssue = { key: "missing", component: "project:missing.js", line: 1, message: "issue" };
      writeState({ pending: [missingIssue], completed: [] });
      await fixNext();
      assert.equal(JSON.parse(fs.readFileSync("runs/state.json", "utf8")).pending.length, 1);

      const target = path.join(directory, "target.js");
      fs.writeFileSync(target, "before");
      const issue = { key: "fixed", component: `project:${target}`, line: 1, message: "issue" };
      writeState({ pending: [issue], completed: [] });
      const commands = [];
      await fixNext({
        runCommand(command, args) {
          commands.push(command);
          if (command === "tirion") fs.writeFileSync(target, "after");
          else assert.deepEqual(args, ["--check", target]);
        },
      });

      assert.deepEqual(commands, ["tirion", "node"]);
      assert.deepEqual(JSON.parse(fs.readFileSync("runs/state.json", "utf8")), {
        pending: [],
        completed: ["fixed"],
      });
    });
  });
});

test("fixNext handles non-JavaScript targets without syntax checking and deduplicates completion", async () => {
  await inTemporaryDirectory(async (directory) => {
    const target = path.join(directory, "target.txt");
    fs.writeFileSync(target, "before");
    const issue = { key: "already-complete", component: `project:${target}`, line: 1, message: "issue" };
    writeState({ pending: [issue], completed: ["already-complete"] });
    const commands = [];
    await silenceConsole(() => fixNext({
      runCommand(command) {
        commands.push(command);
        fs.writeFileSync(target, "after");
      },
    }));

    assert.deepEqual(commands, ["tirion"]);
    assert.deepEqual(JSON.parse(fs.readFileSync("runs/state.json", "utf8")), {
      pending: [],
      completed: ["already-complete"],
    });
  });
});

test("fixNext reports a no-change result without consuming the issue", async () => {
  await inTemporaryDirectory(async (directory) => {
    const target = path.join(directory, "unchanged.js");
    fs.writeFileSync(target, "unchanged");
    const issue = { key: "unchanged", component: `project:${target}`, line: 1, message: "issue" };
    writeState({ pending: [issue], completed: [] });
    await silenceConsole(() => fixNext({ runCommand() {} }));
    assert.equal(JSON.parse(fs.readFileSync("runs/state.json", "utf8")).pending.length, 1);
    const events = fs.readFileSync("runs/events.jsonl", "utf8").trim().split("\n");
    assert.equal(JSON.parse(events.at(-1)).event, "failed_fixing");
  });
});

test("logEvent writes both string and structured events", async () => {
  await inTemporaryDirectory(async () => {
    logEvent("started");
    logEvent({ event: "finished", issueKey: "issue-1" });
    const events = fs.readFileSync("runs/events.jsonl", "utf8").trim().split("\n").map(JSON.parse);
    assert.equal(events[0].event, "started");
    assert.equal(events[1].issueKey, "issue-1");
    assert.ok(events.every((event) => event.timestamp));
  });
});

test("main runs a successful offline scan and writes the morning report", async () => {
  await inTemporaryDirectory(async () => {
    writeState({ pending: [], completed: ["done-1"] });
    const originalToken = process.env.SONAR_TOKEN;
    process.env.SONAR_TOKEN = "test-token";
    const restoreFetch = replaceFetch(async () => ({
      ok: true,
      json: async () => ({ issues: [] }),
    }));
    try {
      await silenceConsole(main);
      const report = fs.readFileSync("runs/morning-report.md", "utf8");
      assert.match(report, /Total Completed Issues: 1/);
      assert.match(report, /Pending Issues Remaining: 0/);
    } finally {
      restoreFetch();
      if (originalToken === undefined) delete process.env.SONAR_TOKEN;
      else process.env.SONAR_TOKEN = originalToken;
    }
  });
});

test("main logs scan errors and exits without writing a report", async () => {
  await inTemporaryDirectory(async () => {
    writeState({ pending: [], completed: [] });
    const originalToken = process.env.SONAR_TOKEN;
    process.env.SONAR_TOKEN = "test-token";
    const restoreFetch = replaceFetch(async () => ({ ok: false, statusText: "Unavailable" }));
    try {
      await silenceConsole(main);
      assert.equal(fs.existsSync("runs/morning-report.md"), false);
      const events = fs.readFileSync("runs/events.jsonl", "utf8");
      assert.match(events, /error in loop: SonarQube API error: Unavailable/);
    } finally {
      restoreFetch();
      if (originalToken === undefined) delete process.env.SONAR_TOKEN;
      else process.env.SONAR_TOKEN = originalToken;
    }
  });
});
