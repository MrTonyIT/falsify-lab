import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  checkLessonInput,
  demoProblemFor,
  demoRunnerFor,
  demoScriptsFor,
  examples,
} from "../fixtures/demo-catalog.js";
import { validateProblem } from "../src/domain.js";
import { Evaluator } from "../src/evaluator.js";
import { DockerSandbox, MockSandbox } from "../src/sandbox.js";
import { testValidator } from "../src/validators.js";

const verdicts = {
  "signed-sum": ["survived", "kill", "kill"],
  "sum-survivor": ["survived", "survived", "survived"],
  "last-maximum": ["survived", "survived", "kill"],
};

test("each lesson has valid sample data, evidence for every attempt and Vietnamese guidance", async () => {
  const vi = JSON.parse(
    await readFile(
      new URL("../web/src/locales/vi.json", import.meta.url),
      "utf8",
    ),
  );
  for (const example of examples) {
    const problem = validateProblem(demoProblemFor(example.id));
    await testValidator(problem);
    const runner = new Evaluator(new MockSandbox(demoRunnerFor(example.id)));
    const scripts = demoScriptsFor(example.id);
    assert.equal(scripts.length, 3);
    assert.equal(example.explanations.length, scripts.length);
    for (const key of [
      example.name,
      example.statement,
      example.constraints,
      example.hint,
      ...example.explanations,
    ])
      assert(vi[key], "Missing Vietnamese lesson text: " + key);
    for (const [index, script] of scripts.entries()) {
      const result = await runner.evaluate(
        problem,
        { code: example.code },
        script,
      );
      assert.deepEqual(checkLessonInput(example.id, result.data.toString()), {
        expected: result.expected.toString(),
        actual: result.got.toString(),
        matches: result.verdict === "survived",
      });
      // Each generator is a single print of an authored string literal.
      const literal = /^print\((".*")\)$/.exec(script);
      assert(literal);
      assert.equal(result.data.toString(), JSON.parse(literal[1]) + "\n");
      assert.equal(result.verdict, verdicts[example.id][index]);
      if (index === 0) {
        assert.equal(result.data.toString(), example.sample.input);
        assert.equal(result.expected.toString(), example.sample.output);
      }
    }
  }
});

test("a scripted lesson rejects unknown roles, inputs and sources", () => {
  const id = "last-maximum";
  const runner = demoRunnerFor(id);
  const problem = demoProblemFor(id);
  const input = Buffer.from(problem.samples[0].input);
  assert.throws(() =>
    runner(problem.references[0].code, input, { role: "target" }),
  );
  assert.throws(() =>
    runner(problem.dev[0].code, input, { role: "reference" }),
  );
  assert.throws(() =>
    runner(problem.dev[0].code, Buffer.from("1\n8\n"), { role: "target" }),
  );
  assert.throws(() =>
    runner(problem.dev[0].code, input, { role: "validator" }),
  );
  assert.throws(() =>
    runner("print(8)", Buffer.alloc(0), { role: "generator" }),
  );
});

test(
  "real Python matches the authored maximum lesson on all three attempts",
  {
    skip: process.env.FALSIFIER_DOCKER_TEST !== "1",
    timeout: 180000,
  },
  async () => {
    const id = "last-maximum";
    const problem = demoProblemFor(id);
    const target = problem.dev[0];
    const simulated = new Evaluator(new MockSandbox(demoRunnerFor(id)));
    const actual = new Evaluator(new DockerSandbox());
    for (const script of demoScriptsFor(id)) {
      const recorded = await simulated.evaluate(problem, target, script);
      const live = await actual.evaluate(problem, target, script);
      for (const field of ["data", "expected", "got", "verdict"])
        assert.deepEqual(live[field], recorded[field], field);
    }
  },
);
