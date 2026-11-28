export type PracticeCase = { input: any; expected: any; hint?: string };
export type Outcome = { passed: boolean; actual?: unknown; error?: string };
export type SearchResult = {
  checked: number;
  sample?: PracticeCase;
  outcome?: Outcome;
};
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
      {
        input: [[0, 5], 5],
        expected: [0, 1],
        hint: "Which values does a truthiness check discard?",
      },
      {
        input: [[0, 0], 0],
        expected: [0, 1],
        hint: "Two equal values can occupy different indices.",
      },
      {
        input: [[8, -2, 7, 1, 11, -6], 2],
        expected: [0, 5],
        hint: "Check whether the last element can complete a pair.",
      },
      {
        input: [[1000000000, 17, -1000000000], 0],
        expected: [0, 2],
        hint: "A valid pair may contain values of opposite signs.",
      },
      {
        input: [[1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048], 3072],
        expected: [10, 11],
        hint: "Does the search visit both positions near the end of a longer array?",
      },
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
      {
        input: [0],
        expected: [0],
        hint: "What should the new head be when there is only one node?",
      },
      {
        input: [4, 4, 1],
        expected: [1, 4, 4],
        hint: "Equal node values can belong to different nodes.",
      },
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
      {
        input: [
          ["LRUCache", "put", "put", "put", "put", "get", "get"],
          [[2], [0, 0], [1, 11], [0, 9], [2, 22], [0], [1]],
        ],
        expected: [null, null, null, null, null, 9, -1],
        hint: "Updating an existing key also changes its recency.",
      },
      {
        input: [
          ["LRUCache", "get", "put", "get", "get"],
          [[1], [0], [0, 0], [0], [1]],
        ],
        expected: [null, -1, null, 0, -1],
        hint: "Can a cached value of zero be distinguished from a missing key?",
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
      {
        input: [8, 1],
        expected: 1,
        hint: "The very first version may already be bad.",
      },
      {
        input: [8, 8],
        expected: 8,
        hint: "The last version may be the only bad one.",
      },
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
      {
        input: {
          Person: [[7, "Nguyen", "Mai"]],
          Address: [
            [11, 7, "Hue", "VN"],
            [12, 7, "Hue", "VN"],
          ],
        },
        expected: {
          columns,
          rows: [
            ["Mai", "Nguyen", "Hue", "VN"],
            ["Mai", "Nguyen", "Hue", "VN"],
          ],
        },
        hint: "A person can match more than one address row.",
      },
      {
        input: {
          Person: [[3, "Tran", "An"]],
          Address: [[3, 99, "Hanoi", "VN"]],
        },
        expected: { columns, rows: [["An", "Tran", null, null]] },
        hint: "Which column identifies the person in both tables?",
      },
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
