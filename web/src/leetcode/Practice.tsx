import { useEffect, useRef, useState } from "react";
import { t } from "../i18n";
import { problems, type PracticeCase, type Outcome } from "./problems";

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
  const [results, setResults] = useState<Outcome[]>([]);
  const [samples, setSamples] = useState<PracticeCase[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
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
  }
  function editCode(value: string) {
    reset();
    setCode(value);
    try {
      sessionStorage.setItem("falsify.practice." + id, value);
    } catch {}
  }
  function run() {
    reset();
    try {
      let cases = problem.cases;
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
      const timer = window.setTimeout(() => {
        finish();
        setError("Time limit exceeded.");
      }, 7000);
      active.current = { worker, timer };
      setBusy(true);
      setSamples(cases);
      worker.onmessage = ({ data }) => {
        if (worker !== active.current?.worker) return;
        finish();
        if (data.error) setError(data.error);
        else setResults(data.results);
      };
      worker.onerror = () => {
        if (worker !== active.current?.worker) return;
        finish();
        setError("Could not start the local runner.");
      };
      worker.postMessage({
        id,
        code,
        entry,
        customCase: id === "custom" ? cases[0] : undefined,
      });
    } catch (err) {
      stop();
      setBusy(false);
      setError(err instanceof Error ? err.message : String(err));
    }
  }
  const visibleCases = id === "custom" ? samples : problem.cases;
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
            onClick={run}
          >
            {busy ? t("Running…") : t("Run local cases")}
          </button>
          {busy && <button onClick={reset}>{t("Cancel")}</button>}
          <span role="status">
            {results.length > 0 &&
              results.filter((r) => r.passed).length +
                " / " +
                results.length +
                " " +
                t("local cases passed")}
          </span>
        </div>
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
              {results[i] && (
                <span className={results[i].passed ? "lc-pass" : "lc-fail"}>
                  {results[i].passed ? t("Passed") : t("Failed")}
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
              {results[i] && (
                <>
                  <dt>{t("Actual")}</dt>
                  <dd>
                    <code>
                      {results[i].error
                        ? t(results[i].error)
                        : JSON.stringify(results[i].actual)}
                    </code>
                  </dd>
                </>
              )}
            </dl>
          </article>
        ))}
      </div>
    </section>
  );
}
