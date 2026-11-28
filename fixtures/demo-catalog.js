import { tokenChecker } from "../src/checkers.js";
import { assert, sha256 } from "../src/domain.js";
import { integers, strictLines } from "../src/validators.js";
import { smokeProblem } from "./sum-problem.js";

const sum = smokeProblem();

function validateMaximum(data) {
  try {
    const lines = strictLines(data);
    if (lines.length !== 2) return { ok: false };
    const [n] = integers(lines[0], 1, 1, 10);
    integers(lines[1], n, -10, 10);
    return { ok: true, semanticSize: n };
  } catch {
    return { ok: false };
  }
}

const maximum = {
  id: "synthetic-maximum",
  oracleSource: "bundled",
  statement: "Print the largest integer in the array.",
  constraints:
    "The first line contains n (1 to 10). The second line contains exactly n integers, each from -10 to 10.",
  division: "A",
  publishedAt: null,
  semanticSizeDefinition: "number of array elements",
  validator: validateMaximum,
  validatorHash: sha256(String(validateMaximum)),
  validatorCases: [
    { name: "minimum length", input: "1\n-10\n", valid: true },
    {
      name: "maximum length",
      input: "10\n1 2 3 4 5 6 7 8 9 10\n",
      valid: true,
    },
    { name: "too few values", input: "2\n3\n", valid: false },
    { name: "out of range", input: "1\n11\n", valid: false },
    { name: "extra line", input: "1\n0\n1\n", valid: false },
  ],
  checker: tokenChecker,
  checkerName: "tokens",
  samples: [{ input: "3\n8 3 2\n", output: "8\n" }],
  references: [
    "n = int(input())\nprint(max(map(int, input().split())))",
    "n = int(input())\nvalues = sorted(map(int, input().split()))\nprint(values[-1])",
    "n = int(input())\nvalues = iter(map(int, input().split()))\nbest = next(values)\nfor value in values:\n    if value > best:\n        best = value\nprint(best)",
  ].map((code, i) => ({ id: "maximum-ref-" + (i + 1), code })),
  dev: [
    {
      id: "maximum-skips-last",
      split: "dev",
      language: "Python 3",
      origin: "synthetic",
      verdict: "WRONG_ANSWER",
      passedTestCount: 1,
      code: "n = int(input())\nvalues = list(map(int, input().split()))\nbest = values[0]\nfor i in range(1, n - 1):\n    best = max(best, values[i])\nprint(best)",
    },
  ],
  heldOut: [],
};

// The mock replays only these authored input/output triples. Live runs use
// the actual Python sources in Docker.
const sumCases = [
  { input: "1\n2\n1 2\n", expected: "3\n", actual: "3\n" },
  { input: "1\n1\n-1\n", expected: "-1\n", actual: "1\n" },
  { input: "1\n2\n-3 2\n", expected: "-1\n", actual: "5\n" },
];

function modelSum(lines, useAbsoluteValues) {
  const expected = [],
    actual = [];
  for (let i = 2; i < lines.length; i += 2) {
    const values = lines[i].trim().split(/\s+/).map(Number);
    expected.push(values.reduce((total, value) => total + value, 0));
    actual.push(
      values.reduce(
        (total, value) => total + (useAbsoluteValues ? Math.abs(value) : value),
        0,
      ),
    );
  }
  return {
    expected: expected.join("\n") + "\n",
    actual: actual.join("\n") + "\n",
  };
}

function modelLastMaximum(lines) {
  const values = lines[1].trim().split(/\s+/).map(Number);
  let best = values[0];
  for (let i = 1; i < values.length - 1; i++) best = Math.max(best, values[i]);
  return { expected: Math.max(...values) + "\n", actual: best + "\n" };
}

const lessons = [
  {
    id: "signed-sum",
    practice: (lines) => modelSum(lines, true),
    name: "The missing minus sign",
    tag: "LOGIC BUG",
    problem: sum,
    code: sum.dev[0].code,
    cases: sumCases,
    hint: "Compare what abs(x) does to a positive number and to a negative one.",
    explanations: [
      "Both inputs are positive. Taking their absolute values leaves the sum at 3.",
      "The array contains only -1. Taking its absolute value changes the answer to 1. Sum the signed values to preserve the minus sign.",
      "The signed sum of -3 and 2 is -1. Taking absolute values gives 5.",
    ],
  },
  {
    id: "sum-survivor",
    practice: (lines) => modelSum(lines, false),
    name: "A sum that survives",
    tag: "NO KILL",
    problem: sum,
    code: sum.references[0].code,
    cases: sumCases.map((c) => ({ ...c, actual: c.expected })),
    hint: "Trace the same addition with positive numbers, a negative number, and a mix of both.",
    explanations: [
      "The program adds 1 and 2 and prints 3.",
      "With a single negative value, the signed sum stays -1.",
      "Adding -3 and 2 gives -1. All three examples match. Other valid arrays and multi-case inputs remain untested in this run.",
    ],
  },
  {
    id: "last-maximum",
    practice: modelLastMaximum,
    name: "The last maximum",
    tag: "LOGIC BUG",
    problem: maximum,
    code: maximum.dev[0].code,
    cases: [
      { input: maximum.samples[0].input, expected: "8\n", actual: "8\n" },
      { input: "3\n1 5 5\n", expected: "5\n", actual: "5\n" },
      { input: "3\n2 2 9\n", expected: "9\n", actual: "2\n" },
    ],
    hint: "List the indices visited by range(1, n - 1) for a three-element array.",
    explanations: [
      "The largest value is first. The initial assignment already stores 8, so this input passes.",
      "The middle and last values are both 5. Checking the middle value is enough to pass this case.",
      "Only the last element is 9. For n = 3, range(1, n - 1) visits only index 1, leaving best at 2. Use range(1, n) to include index 2.",
    ],
  },
];

export const examples = lessons.map(
  ({ id, name, tag, problem, code, hint, explanations }) => ({
    id,
    name,
    tag,
    statement: problem.statement,
    constraints: problem.constraints,
    code,
    sample: problem.samples[0],
    hint,
    explanations,
  }),
);

function lessonFor(id) {
  const lesson = lessons.find((item) => item.id === id);
  assert(lesson, "Unknown bundled example");
  return lesson;
}

export function demoProblemFor(id) {
  return lessonFor(id).problem;
}

export function checkLessonInput(id, input) {
  const { problem, practice } = lessonFor(id);
  if (typeof input !== "string" || Buffer.byteLength(input) > 4096) return null;
  const data = Buffer.from(input);
  if (!problem.validator(data).ok) return null;
  const { expected, actual } = practice(strictLines(data));
  return { matches: problem.checker(expected, actual), expected, actual };
}

export function demoScriptsFor(id) {
  return lessonFor(id).cases.map(
    ({ input }) => "print(" + JSON.stringify(input.trimEnd()) + ")",
  );
}

export function demoRunnerFor(id) {
  const { cases, code: targetCode, problem } = lessonFor(id);
  const scripts = demoScriptsFor(id);
  return (code, input, { role }) => {
    if (role === "generator") {
      const index = scripts.indexOf(code);
      assert(index >= 0, "Unknown demo generator");
      return { stdout: Buffer.from(cases[index].input) };
    }
    const candidate = cases.find((c) => Buffer.from(c.input).equals(input));
    assert(candidate, "Unknown demo input");
    if (role === "target") {
      assert(code === targetCode, "Unknown demo target");
      return { stdout: Buffer.from(candidate.actual) };
    }
    assert(
      role === "reference" &&
        problem.references.some((ref) => ref.code === code),
      "Unknown demo reference",
    );
    return { stdout: Buffer.from(candidate.expected) };
  };
}
