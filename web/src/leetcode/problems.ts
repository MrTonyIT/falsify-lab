export type PracticeCase = { input: any; expected: any };
export type Outcome = { passed: boolean; actual?: unknown; error?: string };
export type PracticeProblem = {
  id: string;
  title: string;
  language: "JavaScript" | "SQL";
  starter: string;
  cases: PracticeCase[];
};

const columns = ["firstName", "lastName", "city", "state"];
export const problems: PracticeProblem[] = [
  {
    id: "two-sum",
    title: "1 · Two Sum",
    language: "JavaScript",
    starter: "var twoSum = function(nums, target) {\n  \n};",
    cases: [
      { input: [[2, 7, 11, 15], 9], expected: [0, 1] },
      { input: [[3, 2, 4], 6], expected: [1, 2] },
      { input: [[3, 3], 6], expected: [0, 1] },
      { input: [[-8, 4, 0, -3], -11], expected: [0, 3] },
    ],
  },
  {
    id: "reverse-linked-list",
    title: "206 · Reverse Linked List",
    language: "JavaScript",
    starter: "var reverseList = function(head) {\n  \n};",
    cases: [
      { input: [1, 2, 3, 4, 5], expected: [5, 4, 3, 2, 1] },
      { input: [1, 2], expected: [2, 1] },
      { input: [], expected: [] },
      { input: [-2, 0, -2, 1], expected: [1, -2, 0, -2] },
    ],
  },
  {
    id: "lru-cache",
    title: "146 · LRU Cache",
    language: "JavaScript",
    starter:
      "class LRUCache {\n  constructor(capacity) {}\n  get(key) {}\n  put(key, value) {}\n}",
    cases: [
      {
        input: [
          [
            "LRUCache",
            "put",
            "put",
            "get",
            "put",
            "get",
            "put",
            "get",
            "get",
            "get",
          ],
          [[2], [1, 1], [2, 2], [1], [3, 3], [2], [4, 4], [1], [3], [4]],
        ],
        expected: [null, null, null, 1, null, -1, null, -1, 3, 4],
      },
      {
        input: [
          ["LRUCache", "put", "put", "put", "get", "get"],
          [[1], [4, 0], [4, 9], [5, 2], [4], [5]],
        ],
        expected: [null, null, null, null, -1, 2],
      },
    ],
  },
  {
    id: "first-bad-version",
    title: "278 · First Bad Version",
    language: "JavaScript",
    starter:
      "var solution = function(isBadVersion) {\n  return function(n) {\n    \n  };\n};",
    cases: [
      { input: [5, 4], expected: 4 },
      { input: [1, 1], expected: 1 },
      { input: [2147483647, 2147483646], expected: 2147483646 },
    ],
  },
  {
    id: "combine-two-tables",
    title: "175 · Combine Two Tables",
    language: "SQL",
    starter:
      "-- Person(personId, lastName, firstName)\n-- Address(addressId, personId, city, state)\n",
    cases: [
      {
        input: {
          Person: [
            [1, "Wang", "Allen"],
            [2, "Alice", "Bob"],
          ],
          Address: [
            [1, 2, "New York City", "New York"],
            [2, 3, "Leetcode", "California"],
          ],
        },
        expected: {
          columns,
          rows: [
            ["Allen", "Wang", null, null],
            ["Bob", "Alice", "New York City", "New York"],
          ],
        },
      },
      {
        input: {
          Person: [
            [11, "Le", "An"],
            [12, "Le", "An"],
          ],
          Address: [],
        },
        expected: {
          columns,
          rows: [
            ["An", "Le", null, null],
            ["An", "Le", null, null],
          ],
        },
      },
      { input: { Person: [], Address: [] }, expected: { columns, rows: [] } },
    ],
  },
  {
    id: "custom",
    title: "Custom JavaScript function",
    language: "JavaScript",
    starter: "function solve(value) {\n  return value;\n}",
    cases: [],
  },
];

function sameJson(left: any, right: any): boolean {
  if (left === right) return true;
  if (
    !left ||
    !right ||
    typeof left !== "object" ||
    typeof right !== "object" ||
    Array.isArray(left) !== Array.isArray(right)
  )
    return false;
  const keys = Object.keys(left);
  return (
    keys.length === Object.keys(right).length &&
    keys.every(
      (key) => Object.hasOwn(right, key) && sameJson(left[key], right[key]),
    )
  );
}

export function matches(
  id: string,
  sample: PracticeCase,
  actual: any,
): boolean {
  if (id === "two-sum") {
    const [nums, target] = sample.input;
    return (
      Array.isArray(actual) &&
      actual.length === 2 &&
      actual.every((i) => Number.isInteger(i) && i >= 0 && i < nums.length) &&
      actual[0] !== actual[1] &&
      nums[actual[0]] + nums[actual[1]] === target
    );
  }
  if (id === "combine-two-tables") {
    const { columns, rows } = sample.expected;
    if (
      !actual ||
      !Array.isArray(actual.columns) ||
      !Array.isArray(actual.rows) ||
      actual.columns.length !== columns.length ||
      actual.rows.length !== rows.length
    )
      return false;
    const indices = columns.map((name) => actual.columns.indexOf(name));
    if (indices.includes(-1)) return false;
    const sorted = (values) => values.map((row) => JSON.stringify(row)).sort();
    return sameJson(
      sorted(rows),
      sorted(actual.rows.map((row) => indices.map((i) => row[i]))),
    );
  }
  return sameJson(sample.expected, actual);
}
