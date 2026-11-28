import {
  mkdir,
  readdir,
  readFile,
  writeFile,
  appendFile,
  rename,
} from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { languages, languageFor } from "../src/languages.js";
import { runPair } from "../src/falsify.js";
import { Evaluator } from "../src/evaluator.js";
import { DockerSandbox, MockSandbox } from "../src/sandbox.js";
import { HttpLLM, MockLLM } from "../src/llm.js";
import { JsonlLog, readJsonl } from "../src/logging.js";
import { metadataFor } from "../src/workflow.js";
import { loadCorpus } from "../src/corpus.js";
import { analyze } from "../src/metrics.js";
import { checkerFor } from "../src/checkers.js";
import { sha256, validateConfig } from "../src/domain.js";
import {
  examples,
  demoProblemFor,
  demoRunnerFor,
  demoScriptsFor,
} from "../fixtures/demo-catalog.js";

export { examples };

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const text = (value, max = 65536) =>
  Buffer.from(value ?? "")
    .toString("utf8")
    .slice(0, max);

export class LabService {
  constructor({ root, configPath, corpusPath, demoDelay = 160 } = {}) {
    this.root = root;
    this.configPath = configPath;
    this.corpusPath = corpusPath;
    this.demoDelay = demoDelay;
    this.jobs = new Map();
    this.listeners = new Map();
    this.active = null;
    this.config = null;
    this.configError = null;
    this.problems = [];
    this.sandbox = new DockerSandbox();
    this.multilang = new DockerSandbox({
      image:
        process.env.FALSIFIER_MULTILANG_IMAGE || "ai-falsifier-multilang:local",
    });
  }
  async init() {
    await mkdir(this.root, { recursive: true });
    if (this.configPath)
      try {
        this.config = validateConfig(
          JSON.parse(await readFile(this.configPath, "utf8")),
        );
        this.sandbox = new DockerSandbox({ image: this.config.sandboxImage });
      } catch {
        this.config = null;
        this.configError =
          "The model configuration file could not be loaded or validated.";
      }
    if (this.corpusPath)
      try {
        this.problems = await loadCorpus(this.corpusPath);
      } catch {
        this.corpusError =
          "The corpus could not be loaded. Check its manifest and validators.";
      }
    for (const dir of await readdir(this.root, { withFileTypes: true })) {
      if (!dir.isDirectory()) continue;
      try {
        const job = JSON.parse(
          await readFile(join(this.root, dir.name, "web.json"), "utf8"),
        );
        if (job.status === "running" || job.status === "queued") {
          job.status = "error";
          job.error =
            "The server restarted before this run completed. Start a new run; no calls are automatically repeated.";
          job.events.push({
            id: job.events.length + 1,
            type: "job_failed",
            error: job.error,
            at: new Date().toISOString(),
          });
        }
        this.jobs.set(job.id, job);
      } catch (e) {
        if (e.code !== "ENOENT")
          this.storageWarning = "A saved web run could not be read.";
      }
    }
    if (this.config) {
      try {
        if (this.storageWarning) throw new Error(this.storageWarning);
        const path = join(this.root, "web-budget.sqlite");
        const { WebBudget } = await import("./web-budget.js");
        const hasPaidHistory = [...this.jobs.values()].some(
          (job) => job.budgetVersion === 1,
        );
        this.budget = new WebBudget(path, this.config.costLimitUsd, {
          allowCreate: !hasPaidHistory,
        });
        for (const job of this.jobs.values())
          this.budget.importPreviousRun(job);
      } catch {
        this.budget?.close();
        this.budget = null;
        this.configError =
          "Live billing history could not be opened. Check the saved runs and web-budget.sqlite.";
      }
    }
  }
  async status() {
    let sandbox;
    try {
      sandbox = { status: "available", ...(await this.sandbox.check()) };
    } catch {
      sandbox = {
        status: "unavailable",
        message:
          "Linux Docker and the falsifier Python image are required for live execution.",
      };
    }
    let multiAvailable = false;
    try {
      await this.multilang.check();
      multiAvailable = true;
    } catch {}
    return {
      languages: languages.map((l) => ({
        ...l,
        status: (
          l.id === "python" ? sandbox.status === "available" : multiAvailable
        )
          ? "available"
          : "unavailable",
      })),
      api: "online",
      sandbox,
      provider: {
        status:
          this.config && this.budget && process.env.FALSIFIER_API_KEY
            ? "configured"
            : "not_configured",
        model: this.config?.model ?? null,
        effort: "high",
        maxAttempts: 3,
        message: this.configError,
      },
      corpus: {
        count: this.problems.length,
        target: 30,
        error: this.corpusError,
      },
      validators: this.problems.length,
      references: this.problems.reduce((n, p) => n + p.references.length, 0),
      storage: this.storageWarning ? "warning" : "available",
      activeJob: this.active,
      demo: "available",
      budget: this.budget?.status() ?? null,
    };
  }
  problemList() {
    return this.problems.map((p) => ({
      id: p.id,
      statement: p.statement,
      constraints: p.constraints,
      division: p.division,
      oracleSource: p.oracleSource,
      checkerName: p.checkerName,
      dev: p.dev.map((s) => ({ id: s.id, code: s.code })),
    }));
  }
  summary(job) {
    return {
      id: job.id,
      title: job.title,
      exampleId: job.exampleId,
      mode: job.mode,
      language: job.language ?? "python",
      oracleSource: job.oracleSource ?? null,
      checkerName: job.checkerName ?? null,
      status: job.status,
      createdAt: job.createdAt,
      model: job.model,
      final: job.final,
      attempts: job.attempts.length,
      verdict: job.attempts.at(-1)?.verdict ?? null,
      elapsed_ms: job.elapsed_ms,
      cost:
        job.mode !== "demo" && this.budget
          ? this.budget.costForRun(job.id)
          : job.mode === "demo" || job.status === "finished"
            ? job.attempts.reduce((n, a) => n + a.cost_usd, 0)
            : null,
      error: job.error,
    };
  }
  list() {
    return [...this.jobs.values()]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((j) => this.summary(j));
  }
  get(id) {
    const j = this.jobs.get(id);
    if (!j) throw new ApiError(404, "RUN_NOT_FOUND", "This run was not found.");
    return j;
  }
  async save(job) {
    const path = join(this.root, job.id, "web.json");
    await writeFile(path + ".tmp", JSON.stringify(job));
    await rename(path + ".tmp", path);
  }
  async emit(job, type, data = {}) {
    const event = {
      id: job.events.length + 1,
      type,
      at: new Date().toISOString(),
      attempt: job.currentAttempt ?? 0,
      ...data,
    };
    job.events.push(event);
    await appendFile(
      join(this.root, job.id, "stream.jsonl"),
      JSON.stringify(event) + "\n",
    );
    for (const send of this.listeners.get(job.id) ?? []) send(event);
    return event;
  }
  subscribe(id, callback) {
    this.get(id);
    if (!this.listeners.has(id)) this.listeners.set(id, new Set());
    this.listeners.get(id).add(callback);
    return () => this.listeners.get(id)?.delete(callback);
  }
  async start(payload) {
    if (this.active)
      throw new ApiError(
        409,
        "RUN_ACTIVE",
        "A run is already active. Wait for it to finish before starting another.",
      );
    if (!["demo", "playground", "benchmark"].includes(payload?.mode))
      throw new ApiError(400, "INVALID_MODE", "Choose a valid run mode.");
    for (const key of ["statement", "constraints", "code"])
      if (
        typeof payload[key] !== "string" ||
        !payload[key].trim() ||
        payload[key].length > 100000
      )
        throw new ApiError(
          400,
          "INVALID_PROBLEM_FORMAT",
          "Provide a statement, constraints and source code (up to 100,000 characters each).",
        );
    let language;
    try {
      language = languageFor(payload.language).id;
    } catch {
      throw new ApiError(
        400,
        "UNSUPPORTED_LANGUAGE",
        "Select a supported programming language.",
      );
    }
    if (payload.mode !== "playground" && language !== "python")
      throw new ApiError(
        422,
        "PYTHON_PROTOCOL_ONLY",
        "Demo examples and the benchmark protocol use Python. Select Live playground for other languages.",
      );
    let problem, target, example;
    if (payload.mode === "demo") {
      example = examples.find(
        (e) =>
          e.code === payload.code &&
          e.statement === payload.statement &&
          e.constraints === payload.constraints,
      );
      if (!example)
        throw new ApiError(
          422,
          "DEMO_EXAMPLE_ONLY",
          "Load a bundled example for Demo, or select Live playground to test your own code.",
        );
      problem = demoProblemFor(example.id);
      target = { ...problem.dev[0], code: example.code, origin: "synthetic" };
    } else if (payload.mode === "benchmark") {
      problem = this.problems.find((p) => p.id === payload.problemId);
      target = problem?.dev.find(
        (s) => String(s.id) === String(payload.submissionId),
      );
      if (!problem || !target)
        throw new ApiError(
          422,
          "DEV_TARGET_REQUIRED",
          "Select a DEV submission from the configured corpus.",
        );
    } else {
      const selected = this.problems.find((p) => p.id === payload.problemId);
      if (
        selected &&
        (payload.statement !== selected.statement ||
          payload.constraints !== selected.constraints)
      )
        throw new ApiError(
          422,
          "ORACLE_MISMATCH",
          "The statement and constraints must match the selected corpus problem.",
        );
      const bundled =
        payload.oracle === "example" &&
        examples.find(
          (entry) =>
            entry.statement === payload.statement &&
            entry.constraints === payload.constraints,
        );
      if (selected) problem = selected;
      else if (bundled) problem = demoProblemFor(bundled.id);
      else {
        if (
          typeof payload.validator !== "string" ||
          !payload.validator.trim() ||
          payload.validator.length > 100000 ||
          !Array.isArray(payload.references) ||
          payload.references.length !== 3 ||
          payload.references.some(
            (r) => typeof r !== "string" || !r.trim() || r.length > 100000,
          ) ||
          new Set(
            payload.references.map((code) =>
              code.replace(/\r\n/g, "\n").trim(),
            ),
          ).size !== 3
        )
          throw new ApiError(
            422,
            "ORACLE_REQUIRED",
            "A custom problem needs a Python input validator and three distinct reference solutions. Expand Verification setup to add them.",
          );
        let checker;
        try {
          checker = checkerFor(payload.checkerName);
        } catch (error) {
          throw new ApiError(422, "UNSUPPORTED_CHECKER", error.message);
        }
        problem = {
          id: "custom-" + randomUUID().slice(0, 8),
          oracleSource: "user_supplied",
          checkerName: payload.checkerName,
          checker,
          statement: payload.statement,
          constraints: payload.constraints,
          validatorHash: sha256(payload.validator),
          dev: [],
          heldOut: [],
          references: payload.references.map((code, i) => ({
            id: "custom-ref-" + i,
            code,
          })),
          validator: async (data) => {
            const r = await this.sandbox.run(payload.validator, data, {
              role: "validator",
              seconds: 30,
            });
            if (r.timedOut || r.mle || r.overflow)
              throw new Error(
                "The custom validator exceeded its resource limits.",
              );
            return { ok: !r.crashed && r.exitCode === 0 };
          },
        };
      }
      target = {
        id: "custom",
        split: "dev",
        code: payload.code,
        language,
        origin: "custom",
        passedTestCount: 0,
      };
    }
    if (payload.mode !== "demo") {
      const status = await this.status();
      if (status.provider.status !== "configured")
        throw new ApiError(
          503,
          "MODEL_NOT_CONFIGURED",
          status.provider.message ??
            "Live generation needs a configured model provider. Open System for setup. Demo mode is ready now.",
        );
      if (status.budget?.pending)
        throw new ApiError(
          409,
          "BUDGET_PENDING",
          "A previous provider charge is unsettled. Check npm run budget -- status.",
        );
      if (status.sandbox.status !== "available")
        throw new ApiError(503, "SANDBOX_UNAVAILABLE", status.sandbox.message);
      if (
        language !== "python" &&
        status.languages.find((l) => l.id === language)?.status !== "available"
      )
        throw new ApiError(
          503,
          "LANGUAGE_RUNTIME_UNAVAILABLE",
          "Build the multi-language sandbox image before testing this language. See System.",
        );
      if (payload.allowPaid !== true)
        throw new ApiError(
          422,
          "PAID_RUN_NOT_ENABLED",
          "Enable paid model calls in the run configuration before starting a live run.",
        );
    }
    // Claim the single execution slot after async health checks too.
    if (this.active)
      throw new ApiError(409, "RUN_ACTIVE", "Another run has just started.");
    const id = "lab-" + randomUUID().slice(0, 12);
    const job = {
      id,
      exampleId: example?.id,
      title:
        example?.name ??
        (payload.mode === "benchmark"
          ? problem.id
          : "Custom counterexample search"),
      mode: payload.mode,
      budgetVersion: payload.mode === "demo" ? undefined : 1,
      language,
      oracleSource: problem.oracleSource,
      checkerName: problem.checkerName,
      model:
        payload.mode === "demo"
          ? "Scripted fixture provider"
          : this.config.model,
      status: "queued",
      createdAt: new Date().toISOString(),
      attempts: [],
      events: [],
      currentAttempt: 0,
      knownWrong: payload.mode === "benchmark",
      elapsed_ms: 0,
    };
    this.active = id;
    try {
      await mkdir(join(this.root, id));
      await this.save(job);
      this.jobs.set(id, job);
    } catch (error) {
      this.active = null;
      throw error;
    }
    setImmediate(() =>
      this.execute(job, problem, target).catch(async () => {
        job.status = "error";
        job.error =
          "Results could not be persisted. Check storage permissions.";
        this.active = null;
        for (const cb of this.listeners.get(id) ?? [])
          cb({
            id: job.events.length + 1,
            type: "job_failed",
            error: job.error,
            at: new Date().toISOString(),
          });
      }),
    );
    return this.summary(job);
  }
  async execute(job, problem, target) {
    const started = Date.now();
    job.status = "running";
    const config =
      job.mode === "demo"
        ? {
            model: "scripted-demo",
            reasoningEffort: "high",
            maxCompletionTokens: 16000,
            pricing: { input: 0, output: 0, cachedInput: 0 },
          }
        : this.config;
    const metadata = {
      ...metadataFor([problem], config, job.mode),
      run_id: job.id,
    };
    const log = new JsonlLog(join(this.root, job.id));
    await log.initialize(metadata);
    const observer = async (type, data) => {
      if (type === "attempt_started") job.currentAttempt = data.attempt;
      await this.emit(job, type, data);
      if (
        job.mode === "demo" &&
        !["attempt_finished", "generator_created"].includes(type)
      )
        await pause(this.demoDelay);
    };
    try {
      await this.emit(job, "job_started", { mode: job.mode });
      await log.append("events", { ...metadata, event: "run_started" });
      const sandbox =
        job.mode === "demo"
          ? new MockSandbox(demoRunnerFor(job.exampleId))
          : {
              run: (code, input, options) => {
                const multi =
                  options.role === "target" &&
                  languageFor(options.language).id !== "python";
                return (multi ? this.multilang : this.sandbox).run(
                  code,
                  input,
                  { ...options, multilang: multi },
                );
              },
            };
      // Check compiled source before spending tokens. Compiler output is never a counterexample.
      if (job.mode === "playground") {
        await this.emit(job, "compilation_started", {});
        const checked =
          job.language === "python"
            ? await this.sandbox.run(
                "compile(bytes.fromhex('" +
                  Buffer.from(target.code, "utf8").toString("hex") +
                  "').decode('utf-8'), '<submission>', 'exec')",
                Buffer.alloc(0),
                { role: "syntax-check", seconds: 10 },
              )
            : await this.multilang.run(target.code, Buffer.alloc(0), {
                language: job.language,
                multilang: true,
                prepareOnly: true,
                seconds: 1,
              });
        if (
          checked.compileFailed ||
          checked.crashed ||
          checked.timedOut ||
          checked.mle ||
          checked.overflow
        ) {
          const error = new Error(
            "Compilation failed or exceeded sandbox limits.",
          );
          error.code = "COMPILE_FAILED";
          error.diagnostics = checked.stderr;
          throw error;
        }
        await this.emit(job, "compilation_finished", {});
      }
      const lesson =
        job.mode === "demo"
          ? examples.find((entry) => entry.id === job.exampleId)
          : null;
      const llm =
        job.mode === "demo"
          ? new MockLLM(
              demoScriptsFor(job.exampleId).map(
                (s) => "```python\n" + s + "\n```",
              ),
            )
          : new HttpLLM(config, { budget: this.budget, runId: job.id });
      const evaluator = new Evaluator(sandbox, { onEvent: observer });
      job.final = await runPair({
        problem,
        target,
        evaluator,
        llm,
        log,
        metadata,
        method: job.mode === "demo" ? "demo" : "ai",
        knownWrong: job.knownWrong,
        onEvent: observer,
        onEvaluation: async (evaluation, record) => {
          const view = {
            ...record,
            explanation: lesson?.explanations[record.attempt - 1],
            input: text(evaluation.data),
            expected: text(evaluation.expected),
            actual: text(evaluation.got),
            input_truncated: evaluation.data.length > 65536,
            outputs_truncated:
              (evaluation.expected?.length ?? 0) > 65536 ||
              (evaluation.got?.length ?? 0) > 65536,
          };
          job.attempts.push(view);
          await this.save(job);
          await this.emit(job, "attempt_result", { result: view });
        },
      });
      job.status = "finished";
      job.elapsed_ms = Date.now() - started;
      await log.append("events", { run_id: job.id, event: "run_complete" });
      await this.emit(job, "job_finished", {
        final: job.final,
        elapsed_ms: job.elapsed_ms,
      });
    } catch (error) {
      job.status = "error";
      job.elapsed_ms = Date.now() - started;
      job.error =
        error.code === "COMPILE_FAILED"
          ? "Compilation failed. Fix your source code before testing."
          : job.mode === "demo"
            ? "The demonstration could not complete. Please start a new run."
            : "Execution stopped. Check the model configuration, budget and sandbox in System.";
      if (error.code === "COMPILE_FAILED")
        job.diagnostics = String(error.diagnostics ?? "").slice(0, 4096);
      await log.append("events", {
        run_id: job.id,
        event: "web_job_failed",
        message: error.message,
      });
      await this.emit(job, "job_failed", {
        error: job.error,
        diagnostics: job.diagnostics,
      });
    } finally {
      await this.save(job);
      this.active = null;
    }
  }
  async data() {
    const runs = [],
      suites = [];
    // Read existing benchmark JSONL and web jobs, without executing any analysis scripts.
    for (const dir of await readdir(this.root, { withFileTypes: true })) {
      if (!dir.isDirectory()) continue;
      const path = join(this.root, dir.name);
      const [attempts, finals, events, track2] = await Promise.all(
        ["attempts", "finals", "events", "track2"].map((name) =>
          readJsonl(join(path, name + ".jsonl")),
        ),
      );
      if (!finals.length && !track2.length) continue;
      const meta = events.find((e) => e.event === "run_started") ?? {};
      const official =
        meta.kind === "official" &&
        events.some((e) => e.event === "run_complete");
      runs.push({
        id: dir.name,
        kind: meta.kind ?? "development",
        corpusId: meta.corpus_id,
        official,
        attempts,
        finals,
        analysis: analyze(finals, attempts, { repetitions: 500 }),
      });
      for (const e of track2.filter((e) => e.suite)) {
        const held = track2.find((h) => h.suite_sha === e.suite.sha);
        suites.push({
          runId: dir.name,
          official,
          problemId: e.suite.problem_id,
          matrix: e.matrix,
          selection: e.suite.selection,
          tests: e.suite.tests,
          heldOut: held ?? null,
        });
      }
    }
    return {
      officialStatus: runs.some((r) => r.official) ? "MEASURED" : "NOT RUN",
      runs,
      suites,
    };
  }
}
