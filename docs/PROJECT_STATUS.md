# Project status and continuation notes

The v0.4.0 community beta adds 29 fixed practice cases, a guided debugging exercise
and exhaustive search on 265 small Two Sum inputs. The reproducible comparison of
10 authored defects and two controls is in the [practice evaluation](PRACTICE_EVALUATION.md).
Outcomes from real learners and the official model benchmark remain unmeasured.

## Implemented

- Benchmark engine: generator, validator, three references, target, checker; DEV-only
  search, held-out suite evaluation, JSONL evidence and baseline/metric tooling.
- Local React/TypeScript web application with streamed execution, code editor, history,
  benchmark analysis, system status and an explicit simulated demo.
- 12 UI locale choices: English/Vietnamese have broad coverage; ten others translate
  core controls and visibly fall back to English for advanced copy.
- 11 source-language adapters for single-file stdin/stdout programs. Generators,
  validators, references and the official benchmark remain Python.
- Live syntax/compilation preflight before model calls; compilation errors are not kills.
- Three guided examples across two problems. Learners can enter new inputs, compare the outputs of the bundled algorithms and read explanations in English or Vietnamese.
- Web runs record reference provenance and checker profile. Paid web calls reserve funds in a persistent SQLite ledger and support reconciliation after an interruption.

## Earlier verification checkpoint (before LeetCode practice)

- 66 Node tests passed. Three Docker checks were skipped on this host (Python sandbox, multi-language runtimes and maximum-lesson replay).
- On GitHub's Linux runner both sandbox images built and all 69 tests passed, including the three real Docker tests. The runtime workflow publishes image IDs and toolchain versions in its job summary. [Linux run](https://github.com/MrTonyIT/falsify-lab/actions/runs/46152327210)
- Production TypeScript/Vite build passed.
- Both browser suites passed in headless Chrome, including invalid and novel practice inputs, demo kill/survival, history, language persistence, switching locale during a run and mobile RTL navigation. No external browser request was observed.
- The CLI smoke run produced JSONL evidence and HTML/JSON reports. The official benchmark status was `NOT RUN`.
- A fresh install from the lockfile succeeded. The npm advisory check reported zero known dependency vulnerabilities after updating Monaco, Vite and transitive packages.
- Local API healthy; Docker unavailable; provider not configured; loaded corpus: 0.
- No actual compiler/container execution, paid model run or official benchmark was
  performed on this Windows machine. Paid model and official benchmark results remain unmeasured.

## Continue here

1. Read [ROADMAP.md](ROADMAP.md), especially oracle/checker correctness and resource
   classification, before adding more product surface.
2. Run local tests/build; enable Docker integration on a machine with Linux Docker.
   The Docker workflow supports manual dispatch and runs for runtime-related pull requests.
3. Establish a small reviewed real dataset and a fair experimental protocol.
4. Preserve the user's request for candid evaluations: distinguish implemented features,
   measured findings, assumptions and unresolved risks.

## Repository exclusions

Generated `results/`, `artifacts/`, `web/dist/`, dependencies, npm cache, private configs,
the original user DOCX and extracted specification text are excluded. Architecture,
protocol decisions and implementation notes remain in version control. Keep the
original source document privately for specification traceability.

## Local operation

Run `npm ci`, `npm run build` and `npm start`, then open [the local app](http://localhost:4173).
Browser tests start their own local servers and accept `CHROME_PATH` or `LAB_URL` overrides.
