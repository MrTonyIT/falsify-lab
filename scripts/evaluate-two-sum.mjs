import assert from "node:assert/strict";
import { matches, problems } from "../web/src/leetcode/problems.ts";
import {
  smallTwoSumCases,
  twoSumExample,
} from "../web/src/leetcode/two-sum-domain.js";

const fixed = problems.find((p) => p.id === "two-sum").cases;
const legacy = fixed.slice(0, 4);
assert.deepEqual(
  legacy.map((c) => c.input),
  [
    [[2, 7, 11, 15], 9],
    [[3, 2, 4], 6],
    [[3, 3], 6],
    [[-8, 4, 0, -3], -11],
  ],
);
const small = [...smallTwoSumCases()];

function enumeratePairs(nums, target) {
  const pairs = [];
  for (let i = 0; i < nums.length; i++)
    for (let j = i + 1; j < nums.length; j++)
      if (nums[i] + nums[j] === target) pairs.push([i, j]);
  return pairs;
}

// Independently reconstruct the domain and verify exact membership and unique answers.
const universe = new Set();
for (const a of [-2, -1, 0, 1, 2])
  for (const b of [-2, -1, 0, 1, 2]) {
    for (const nums of [[a, b], ...[-2, -1, 0, 1, 2].map((c) => [a, b, c])]) {
      for (let target = -4; target <= 4; target++) {
        const pairs = enumeratePairs(nums, target);
        if (pairs.length === 1) {
          universe.add(JSON.stringify([nums, target]));
          assert.deepEqual(twoSumExample([nums, target]).expected, pairs[0]);
        } else
          assert.throws(
            () => twoSumExample([nums, target]),
            /exactly one valid pair/,
          );
      }
    }
  }
assert.equal(small.length, universe.size);
assert.deepEqual(new Set(small.map((c) => JSON.stringify(c.input))), universe);
const longInput = Array(10000).fill(10);
longInput[9998] = -6;
longInput[9999] = 7;
assert.deepEqual(twoSumExample([longInput, 1]).expected, [9998, 9999]);
for (const invalid of [
  [[], 0],
  [[0, 1], 0.5],
  [[0, 1000000001], 0],
  [Array(10001).fill(0), 0],
])
  assert.throws(() => twoSumExample(invalid), /problem range/);
for (const sample of [...fixed, ...small]) {
  assert.deepEqual(enumeratePairs(...sample.input), [sample.expected]);
}

// These authored variants are the entire measured panel. Never load external submissions here.
function scan(nums, target, bug = "") {
  const seen = new Map();
  for (let i = 0; i < nums.length; i++) {
    const value = nums[i],
      difference = target - value;
    if (bug === "skip-zero" && value === 0) continue;
    if (bug === "skip-negatives" && value < 0) continue;
    if (bug === "reuse-index") seen.set(value, i);
    const found =
      bug === "lose-index-zero"
        ? Boolean(seen.get(difference))
        : seen.has(difference);
    if (found && !(bug === "reject-equal-values" && value === difference))
      return [seen.get(difference), i];
    seen.set(value, i);
  }
  return [];
}
const controls = [
  ["map", (a, t) => scan(a, t)],
  [
    "nested-loops-reversed-indices",
    (a, t) => enumeratePairs(a, t)[0].reverse(),
  ],
];
const mutants = [
  ["skip-zero", (a, t) => scan(a, t, "skip-zero"), [[0, 5], 5]],
  [
    "skip-negatives",
    (a, t) => scan(a, t, "skip-negatives"),
    [[-8, 4, 0, -3], -11],
  ],
  ["reuse-index", (a, t) => scan(a, t, "reuse-index"), [[3, 3], 6]],
  [
    "lose-index-zero",
    (a, t) => scan(a, t, "lose-index-zero"),
    [[2, 7, 11, 15], 9],
  ],
  [
    "reject-equal-values",
    (a, t) => scan(a, t, "reject-equal-values"),
    [[3, 3], 6],
  ],
  [
    "sorted-indices",
    (a, t) =>
      scan(
        [...a].sort((x, y) => x - y),
        t,
      ),
    [[3, 2, 4], 6],
  ],
  ["skip-last", (a, t) => scan(a.slice(0, -1), t), [[3, 3], 6]],
  ["scan-four", (a, t) => scan(a.slice(0, 4), t), [[8, -2, 7, 1, 11, -6], 2]],
  ["zero-target", (a, t) => (t === 0 ? [] : scan(a, t)), [[-1, 1], 0]],
  [
    "reject-length-ten",
    (a, t) => (a.length >= 10 ? [] : scan(a, t)),
    [[0, 1, 2, 3, 4, 5, 6, 7, 8, 100], 108],
  ],
];
const fails = (solve, sample) =>
  !matches("two-sum", sample, solve(...structuredClone(sample.input)));
for (const [name, solve, input] of mutants) {
  const pairs = enumeratePairs(...input);
  assert.equal(pairs.length, 1, name);
  assert.ok(
    fails(solve, { input, expected: pairs[0] }),
    "Invalid witness for " + name,
  );
}
const suites = {
  legacy,
  firstRevision: fixed.slice(0, 8),
  fixed,
  small,
  combined: [...fixed, ...small],
};
const scores = Object.fromEntries(
  Object.entries(suites).map(([name, cases]) => {
    const caught = mutants
      .filter(([, solve]) => cases.some((c) => fails(solve, c)))
      .map(([name]) => name);
    const rejected = controls
      .filter(([, solve]) => cases.some((c) => fails(solve, c)))
      .map(([name]) => name);
    assert.deepEqual(rejected, []);
    return [
      name,
      {
        cases: cases.length,
        caught,
        survivors: mutants
          .map(([name]) => name)
          .filter((name) => !caught.includes(name)),
        rejectedControls: rejected,
      },
    ];
  }),
);
assert.ok(
  !scores.legacy.caught.includes("skip-zero") &&
    scores.fixed.caught.includes("skip-zero"),
);
assert.equal(scores.fixed.caught.length, mutants.length);
function sampleDomain(seed, budget) {
  const pool = [...small];
  let state = seed;
  for (let i = 0; i < budget; i++) {
    state = (state + 0x6d2b79f5) >>> 0;
    let bits = Math.imul(state ^ (state >>> 15), state | 1);
    bits ^= bits + Math.imul(bits ^ (bits >>> 7), bits | 61);
    const random = ((bits ^ (bits >>> 14)) >>> 0) / 4294967296;
    const j = i + Math.floor(random * (pool.length - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, budget);
}
const sampled = {};
for (const budget of [4, 8, 9]) {
  const counts = Array.from({ length: 32 }, (_, i) => {
    const cases = sampleDomain(i + 1, budget);
    return mutants.filter(([, solve]) => cases.some((c) => fails(solve, c)))
      .length;
  });
  sampled[budget] = {
    seeds: "1..32",
    counts,
    min: Math.min(...counts),
    max: Math.max(...counts),
    mean: counts.reduce((a, b) => a + b, 0) / counts.length,
  };
}
console.log(
  JSON.stringify(
    {
      problem: "Two Sum",
      mutants: mutants.length,
      controls: controls.length,
      scores,
      sampled,
    },
    null,
    2,
  ),
);
