import { useEffect, useRef, useState } from "react";
import { t } from "../i18n";
import { twoSumExample } from "./two-sum-domain.js";
import {
  problems,
  type PracticeCase,
  type Outcome,
  type SearchResult,
} from "./problems";

const debuggingExample = `function twoSum(nums, target) {
  const seen = new Map();
  for (let i = 0; i < nums.length; i++) {
    const value = nums[i];
    if (!value) continue;
    if (seen.has(target - value)) return [seen.get(target - value), i];
    seen.set(value, i);
  }
  return [];
}`;

function readDraft(id: string, fallback: string) {
  try {
    return sessionStorage.getItem("falsify.practice." + id) ?? fallback;
  } catch {
    return fallback;
  }
}

export default function Practice() {
  const [id, setId] = useState(problems[0].id);
  const problem = problems.find((p) => p.id === id)!;
  const [code, setCode] = useState(() => readDraft(id, problem.starter));
  const [entry, setEntry] = useState("solve");
  const [args, setArgs] = useState("[42]");
  const [expected, setExpected] = useState("42");
  const [twoSumInput, setTwoSumInput] = useState("[[0,5],5]");
  const [results, setResults] = useState<Outcome[]>([]);
  const [samples, setSamples] = useState<PracticeCase[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [searchResult, setSearchResult] = useState<SearchResult | null>(null);
  const active = useRef<{ worker: Worker; timer: number } | null>(null);
  function stop() {
    if (active.current) {
      clearTimeout(active.current.timer);
      active.current.worker.terminate();
      active.current = null;
    }
  }
  useEffect(() => stop, []);
  function reset() {
    stop();
    setBusy(false);
    setResults([]);
    setError("");
    setSamples([]);
    setSearchResult(null);
  }
  function editCode(value: string) {
    reset();
    setCode(value);
    try {
      sessionStorage.setItem("falsify.practice." + id, value);
    } catch {}
  }
  function run(mode: "fixed" | "search" | "input" = "fixed", source = code) {
    reset();
    try {
      let cases = problem.cases;
      const search = mode === "search";
      if (mode === "input") {
        let parsed;
        try {
          parsed = JSON.parse(twoSumInput);
        } catch {
          throw new Error("Enter valid JSON for the Two Sum input.");
        }
        cases = [twoSumExample(parsed)];
      }
      if (id === "custom") {
        if (!/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(entry))
          throw new Error("Enter a JavaScript function name.");
        let input, value;
        try {
          input = JSON.parse(args);
          value = JSON.parse(expected);
        } catch {
          throw new Error(
            "Enter valid JSON for arguments and expected result.",
          );
        }
        if (!Array.isArray(input))
          throw new Error("Arguments must be a JSON array.");
        cases = [{ input, expected: value }];
      }
      const worker = new Worker(
        new URL("./runner.worker.ts", import.meta.url),
        { type: "module" },
      );
      const finish = () => {
        stop();
        setBusy(false);
      };
      const timer = window.setTimeout(
        () => {
          finish();
          setError("Time limit exceeded.");
        },
        search ? 30000 : 10000,
      );
      active.current = { worker, timer };
      setBusy(true);
      setSamples(cases);
      worker.onmessage = ({ data }) => {
        if (worker !== active.current?.worker) return;
        finish();
        if (data.error) setError(data.error);
        else if (data.searchResult) setSearchResult(data.searchResult);
        else setResults(data.results);
      };
      worker.onerror = () => {
        if (worker !== active.current?.worker) return;
        finish();
        setError("Could not start the local runner.");
      };
      worker.postMessage({
        id,
        code: source,
        search,
        entry,
        customCase: id === "custom" || mode === "input" ? cases[0] : undefined,
      });
    } catch (err) {
      stop();
      setBusy(false);
      setError(err instanceof Error ? err.message : String(err));
    }
  }
  const visibleCases = searchResult
    ? searchResult.sample
      ? [searchResult.sample]
      : []
    : samples.length
      ? samples
      : problem.cases;
  const visibleResults = searchResult?.outcome
    ? [searchResult.outcome]
    : results;
  return (
    <section className="lc-practice">
      <header>
        <h1>{t("LeetCode practice")}</h1>
        <p>
          {t("Paste your solution and run local test cases in your browser.")}
        </p>
      </header>
      <div className="panel lc-editor">
        <div className="lc-fields">
          <label>
            {t("Practice problem")}
            <select
              value={id}
              onChange={(e) => {
                const next = problems.find((p) => p.id === e.target.value)!;
                reset();
                setId(next.id);
                setCode(readDraft(next.id, next.starter));
              }}
            >
              {problems.map((p) => (
                <option key={p.id} value={p.id}>
                  {t(p.title)}
                </option>
              ))}
            </select>
          </label>
          {id !== "custom" && (
            <a
              href={"https://leetcode.com/problems/" + id + "/"}
              target="_blank"
              rel="noreferrer"
            >
              {t("Read problem on LeetCode")} ↗
            </a>
          )}
        </div>
        {id === "custom" && (
          <div className="lc-fields">
            <label>
              {t("Function name")}
              <input
                value={entry}
                maxLength={128}
                onChange={(e) => {
                  reset();
                  setEntry(e.target.value);
                }}
              />
            </label>
            <label>
              {t("Arguments (JSON array)")}
              <input
                value={args}
                maxLength={16000}
                onChange={(e) => {
                  reset();
                  setArgs(e.target.value);
                }}
              />
            </label>
            <label>
              {t("Expected result (JSON)")}
              <input
                value={expected}
                maxLength={16000}
                onChange={(e) => {
                  reset();
                  setExpected(e.target.value);
                }}
              />
            </label>
          </div>
        )}
        <label className="lc-source">
          {problem.language === "SQL" ? "SQL · SQLite" : "JavaScript"}
          <textarea
            dir="ltr"
            aria-label={t("Practice solution")}
            spellCheck={false}
            maxLength={100000}
            value={code}
            onChange={(e) => editCode(e.target.value)}
          />
        </label>
        <div className="lc-actions">
          <button
            className="primary-button"
            disabled={!code.trim() || busy}
            onClick={() => run()}
          >
            {busy ? t("Running…") : t("Run local cases")}
          </button>
          {id === "two-sum" && (
            <>
              <button
                disabled={busy || !code.trim()}
                onClick={() => run("search")}
              >
                {t("Search small inputs")}
              </button>
              {!busy && (!code.trim() || code === problem.starter) && (
                <button
                  onClick={() => {
                    editCode(debuggingExample);
                    run("fixed", debuggingExample);
                  }}
                >
                  {t("Try a debugging example")}
                </button>
              )}
            </>
          )}
          {busy && <button onClick={reset}>{t("Cancel")}</button>}
          <span role="status">
            {results.length > 0 &&
              results.filter((r) => r.passed).length +
                " / " +
                results.length +
                " " +
                t("local cases passed")}
            {searchResult && (
              <>
                {t(
                  searchResult.outcome?.error
                    ? "Search stopped on an execution error."
                    : searchResult.sample
                      ? "Counterexample found."
                      : "All inputs in this domain passed.",
                )}{" "}
                {searchResult.checked} {t("inputs checked")}
              </>
            )}
          </span>
        </div>
        {id === "two-sum" && (
          <p>
            {t(
              "Small-input search checks every array of length 2 or 3 with values from −2 to 2 and exactly one valid pair for the target. It stops at the first failure.",
            )}
          </p>
        )}
        {id === "two-sum" && (
          <details>
            <summary>{t("Try your own Two Sum input")}</summary>
            <div className="lc-fields">
              <label>
                {t("Array and target (JSON)")}
                <input
                  dir="ltr"
                  value={twoSumInput}
                  maxLength={150000}
                  onChange={(e) => {
                    reset();
                    setTwoSumInput(e.target.value);
                  }}
                />
              </label>
              <button
                disabled={busy || !code.trim()}
                onClick={() => run("input")}
              >
                {t("Check this input")}
              </button>
            </div>
          </details>
        )}
        {error && (
          <p role="alert" className="error-text">
            {t(error)}
          </p>
        )}
      </div>
      <div className="lc-cases">
        {visibleCases.map((sample, i) => (
          <article className="panel" key={i}>
            <h3>
              {t("Case")} {i + 1}{" "}
              {visibleResults[i] && (
                <span
                  className={visibleResults[i].passed ? "lc-pass" : "lc-fail"}
                >
                  {visibleResults[i].passed ? t("Passed") : t("Failed")}
                </span>
              )}
            </h3>
            <dl>
              <dt>{t("Input")}</dt>
              <dd>
                <code>{JSON.stringify(sample.input)}</code>
              </dd>
              <dt>{t("Expected")}</dt>
              <dd>
                <code>{JSON.stringify(sample.expected)}</code>
              </dd>
              {visibleResults[i] && (
                <>
                  <dt>{t("Actual")}</dt>
                  <dd>
                    <code>
                      {visibleResults[i].error
                        ? t(visibleResults[i].error)
                        : JSON.stringify(visibleResults[i].actual)}
                    </code>
                  </dd>
                </>
              )}
            </dl>
            {visibleResults[i] && !visibleResults[i].passed && sample.hint && (
              <details>
                <summary>{t("Show a hint")}</summary>
                <p>{t(sample.hint)}</p>
              </details>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
