import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { HttpLLM } from "../src/llm.js";
import { WebBudget } from "../server/web-budget.js";
import { LabService, examples } from "../server/service.js";

const config = {
  model: "fixture",
  endpoint: "https://provider.example/complete",
  maxInputTokens: 1000,
  maxCompletionTokens: 16000,
  reasoningEffort: "high",
  pricing: { input: 1, cachedInput: 3, output: 1 },
  costLimitUsd: 1,
  responseCache: false,
};

test("a missing provider response leaves a durable hold; reconciliation is applied once", async () => {
  const root = await mkdtemp(join(tmpdir(), "lab-billing-"));
  const path = join(root, "web-budget.sqlite");
  const budget = new WebBudget(path, 1);
  let calls = 0;
  try {
    const model = new HttpLLM(config, {
      budget,
      apiKey: "fixture",
      runId: "one",
      fetchImpl: async () => {
        calls++;
        throw new Error("connection closed");
      },
    });
    await assert.rejects(model.call("hello"), /connection closed/);
    await assert.rejects(model.call("try again"), /Unsettled/);
    assert.equal(calls, 1);
    const second = new WebBudget(path, 1);
    try {
      const [hold] = second.pending();
      assert.equal(hold.run_id, "one");
      assert.equal(hold.reserved, 0.019);
      assert.throws(
        () => second.reserve(1, { runId: "two", model: "fixture" }),
        /Unsettled/,
      );
      second.charge(0.2, hold.id, "operator");
      assert.throws(() => budget.charge(0.2, hold.id), /already settled/);
      assert.throws(
        () => budget.reserve(0.9, { runId: "two", model: "fixture" }),
        /insufficient/,
      );
      const billed = new HttpLLM(config, {
        budget,
        apiKey: "fixture",
        runId: "two",
        fetchImpl: async () => {
          const [inFlight] = second.pending();
          assert.equal(second.costForRun("two"), null);
          assert.throws(
            () => second.charge(0, inFlight.id, "operator"),
            /locked/,
          );
          return {
            ok: true,
            json: async () => ({
              usage: { prompt_tokens: 100, completion_tokens: 50 },
            }),
          };
        },
      });
      await billed.call("hello");
      assert.equal(second.costForRun("two"), 0.00015);
      assert.deepEqual(second.status(), {
        limit: 1,
        spent: 0.2 + 0.00015,
        pending: 0,
      });
    } finally {
      second.close();
    }
  } finally {
    budget.close();
  }
});

test("a missing or empty ledger cannot reset an existing web budget", async () => {
  const root = await mkdtemp(join(tmpdir(), "lab-missing-ledger-"));
  const path = join(root, "web-budget.sqlite");
  assert.throws(
    () => new WebBudget(path, 1, { allowCreate: false }),
    /missing/,
  );
  await writeFile(path, "");
  assert.throws(() => new WebBudget(path, 1), /no such table/);
});

test("live budget imports existing web runs across restarts and ignores demos", async () => {
  const root = await mkdtemp(join(tmpdir(), "lab-upgrade-"));
  const configPath = join(root, "config.json");
  await writeFile(configPath, JSON.stringify(config));
  for (const [id, mode, status] of [
    ["completed", "playground", "finished"],
    ["stopped", "benchmark", "running"],
    ["sample", "demo", "finished"],
  ]) {
    await mkdir(join(root, id));
    await writeFile(
      join(root, id, "web.json"),
      JSON.stringify({
        id,
        mode,
        status,
        model: "fixture",
        createdAt: new Date().toISOString(),
        events: [],
        attempts: [{ cost_usd: 0.3 }],
      }),
    );
  }
  for (let index = 0; index < 2; index++) {
    const service = new LabService({ root, configPath });
    await service.init();
    try {
      if (!index) {
        assert.deepEqual(service.budget.status(), {
          limit: 1,
          spent: 0.3,
          pending: 1,
        });
        const [hold] = service.budget.pending();
        assert.equal(hold.run_id, "stopped");
        service.budget.charge(0.4, hold.id, "operator");
      }
      assert.deepEqual(service.budget.status(), {
        limit: 1,
        spent: 0.7,
        pending: 0,
      });
    } finally {
      service.budget.close();
    }
  }
});

test("simultaneous starts share one execution slot; a failed save releases it", async () => {
  const root = await mkdtemp(join(tmpdir(), "lab-admission-"));
  const service = new LabService({ root, demoDelay: 0 });
  await service.init();
  const payload = { ...examples[0], mode: "demo" };
  const save = service.save;
  service.save = async () => {
    throw new Error("disk full");
  };
  await assert.rejects(service.start(payload), /disk full/);
  assert.equal(service.active, null);
  assert.equal(service.list().length, 0);
  service.save = save;
  const results = await Promise.allSettled([
    service.start(payload),
    service.start(payload),
  ]);
  assert.deepEqual(
    results.map((r) => r.status),
    ["fulfilled", "rejected"],
  );
  assert.equal(results[1].reason.code, "RUN_ACTIVE");
  const job = service.get(results[0].value.id);
  for (let i = 0; i < 500 && service.active; i++) {
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  assert.equal(service.active, null);
  assert.equal(job.status, "finished");
});
