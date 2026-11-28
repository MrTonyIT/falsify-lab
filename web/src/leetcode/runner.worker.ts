import {
  newQuickJSWASMModuleFromVariant,
  shouldInterruptAfterDeadline,
} from "quickjs-emscripten-core";
import variant from "@jitl/quickjs-singlefile-browser-release-sync";
import initSql from "sql.js";
import sqliteWasm from "sql.js/dist/sql-wasm-browser.wasm?url";
import { matches, problems, type PracticeCase, type Outcome } from "./problems";
import { smallTwoSumCases } from "./two-sum-domain.js";

function errorText(error: unknown) {
  // QuickJS returns guest exceptions as plain objects in the browser worker.
  if (
    error &&
    typeof error === "object" &&
    "message" in error &&
    typeof error.message === "string"
  )
    return error.message.slice(0, 500);
  return String(error).slice(0, 500);
}

const drivers = {
  "two-sum": "return twoSum(...input);",
  "reverse-linked-list": `
    let head = null;
    for (let i=input.length-1; i>=0; i--) head = new ListNode(input[i], head);
    let node = reverseList(head);
    const values = [];
    while (node !== null) {
      if (!node || typeof node !== "object" || values.length >= input.length)
        throw new Error("Invalid or cyclic linked list");
      values.push(node.val);
      node = node.next;
    }
    return values;`,
  "lru-cache": `
    const [ops, args] = input;
    const cache = new LRUCache(...args[0]);
    return ops.map((op,i) => {
      if (i === 0) return null;
      if (op === "put") { cache.put(...args[i]); return null; }
      return cache.get(...args[i]);
    });`,
  "first-bad-version": `
    const [n,bad] = input;
    return solution(version => {
      if (!Number.isInteger(version) || version < 1 || version > n)
        throw new Error("Version outside the problem range");
      return version >= bad;
    })(n);`,
};

function scriptFor(id: string, code: string, input: any, entry: string) {
  if (id === "custom" && !/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(entry))
    throw new Error("Enter a JavaScript function name.");
  const callable =
    id === "custom" ? entry : "(input) => { " + drivers[id] + " }";
  const args = "JSON.parse(" + JSON.stringify(JSON.stringify(input)) + ")";
  return `(() => {
    const console = { log(){}, info(){}, warn(){}, error(){}, debug(){} };
    ${id === "reverse-linked-list" ? "function ListNode(val=0,next=null){this.val=val;this.next=next;}" : ""}
    const invoke = (() => {
      ${code}
      return ${callable};
    })();
    const answer = invoke(${id === "custom" ? "..." : ""}${args});
    const json = JSON.stringify(answer, (_, v) => {
      if (typeof v === "undefined" || typeof v === "function" || typeof v === "symbol" ||
          typeof v === "number" && !Number.isFinite(v)) throw new Error("Expected a JSON result");
      if (v && typeof v === "object" && !Array.isArray(v) &&
          Object.getPrototypeOf(v) !== Object.prototype && Object.getPrototypeOf(v) !== null)
        throw new Error("Expected a JSON result");
      return v;
    });
    if (json.length > 65536) throw new Error("Result exceeds 64 KiB");
    return json;
  })()`;
}

function queryCase(SQL, source: string, sample: PracticeCase) {
  const db = new SQL.Database();
  try {
    db.run("PRAGMA hard_heap_limit=16777216");
    db.run(
      "CREATE TABLE Person(personId INTEGER PRIMARY KEY, lastName TEXT, firstName TEXT)",
    );
    db.run(
      "CREATE TABLE Address(addressId INTEGER PRIMARY KEY, personId INTEGER, city TEXT, state TEXT)",
    );
    for (const person of sample.input.Person)
      db.run("INSERT INTO Person VALUES (?,?,?)", person);
    for (const address of sample.input.Address)
      db.run("INSERT INTO Address VALUES (?,?,?,?)", address);
    db.run("PRAGMA query_only=ON");
    const statements = db.iterateStatements(source);
    let table;
    try {
      for (const statement of statements) {
        if (table) throw new Error("Enter one SQL query.");
        const columns = statement.getColumnNames();
        if (!columns.length)
          throw new Error("Return a table with a SELECT query.");
        const rows: unknown[][] = [];
        let size = 0;
        while (statement.step()) {
          const row = statement.get();
          size += JSON.stringify(row).length;
          if (size > 65536 || rows.length >= 1000)
            throw new Error("Query result too large");
          rows.push(row);
        }
        table = { columns, rows };
      }
    } finally {
      statements.return();
    }
    if (!table) throw new Error("Enter one SQL query.");
    return table;
  } finally {
    db.close();
  }
}

self.onmessage = async ({ data }) => {
  try {
    const { id, code, entry, customCase, search } = data;
    const problem = problems.find((p) => p.id === id);
    if (
      !problem ||
      typeof code !== "string" ||
      !code.trim() ||
      code.length > 100000
    )
      throw new Error("Enter a solution of up to 100,000 characters.");
    if (search && id !== "two-sum")
      throw new Error("Choose Two Sum for this search.");
    const cases = search
      ? smallTwoSumCases()
      : id === "custom" || (id === "two-sum" && customCase)
        ? [customCase]
        : problem.cases;
    const sql =
      problem.language === "SQL"
        ? await initSql({ locateFile: () => sqliteWasm })
        : null;
    const js = sql ? null : await newQuickJSWASMModuleFromVariant(variant);
    const results: Outcome[] = [];
    let checked = 0;
    for (const sample of cases) {
      let outcome: Outcome;
      try {
        const actual = js
          ? JSON.parse(
              js.evalCode(scriptFor(id, code, sample.input, entry), {
                memoryLimitBytes: 16 * 1024 * 1024,
                maxStackSizeBytes: 512 * 1024,
                shouldInterrupt: shouldInterruptAfterDeadline(Date.now() + 750),
              }) as string,
            )
          : queryCase(sql, code, sample);
        outcome = { passed: matches(id, sample, actual), actual };
      } catch (error) {
        outcome = { passed: false, error: errorText(error) };
      }
      checked++;
      if (search && !outcome.passed) {
        self.postMessage({ searchResult: { checked, sample, outcome } });
        return;
      }
      if (!search) results.push(outcome);
    }
    self.postMessage(search ? { searchResult: { checked } } : { results });
  } catch (error) {
    self.postMessage({ error: errorText(error) });
  }
};
