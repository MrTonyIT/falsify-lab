# FALSIFY LAB

[![MIT license](https://img.shields.io/github/license/MrTonyIT/falsify-lab)](LICENSE)
[![CI](https://github.com/MrTonyIT/falsify-lab/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/MrTonyIT/falsify-lab/actions/workflows/ci.yml)
[![Docker runtimes](https://github.com/MrTonyIT/falsify-lab/actions/workflows/docker-validation.yml/badge.svg?branch=main)](https://github.com/MrTonyIT/falsify-lab/actions/workflows/docker-validation.yml)
[![Portable build](https://github.com/MrTonyIT/falsify-lab/actions/workflows/portable.yml/badge.svg?branch=main)](https://github.com/MrTonyIT/falsify-lab/actions/workflows/portable.yml)
[![CodeQL](https://github.com/MrTonyIT/falsify-lab/actions/workflows/codeql.yml/badge.svg?branch=main)](https://github.com/MrTonyIT/falsify-lab/actions/workflows/codeql.yml)

Find the input that breaks a competitive-programming solution. The local app includes
three guided examples in English and Vietnamese. Try your own inputs, follow a
scripted counterexample search, or configure Docker and a model provider for a live run.

Open **LeetCode** in the sidebar to run a pasted JavaScript solution for Two Sum,
Reverse Linked List, LRU Cache or First Bad Version, or a SQLite query for
Combine Two Tables. The browser runs 29 fixed cases across these five problems.
For a first exercise, select **Two Sum → Try a debugging example**, inspect the failed
case and open its hint. Edit the solution and check your fix. **Search small inputs**
can try all 265 valid inputs in a bounded domain. You can also enter a larger array
and target directly. [Measured coverage](docs/PRACTICE_EVALUATION.md) · [Vietnamese user pilot](docs/COMMUNITY_PILOT.md)
You can also check a synchronous JavaScript function against your own JSON arguments
and expected result. These checks run offline and do not submit to LeetCode.

![A Two Sum solution skips zero and returns no indices for the input [0, 5] with target 5. The expected indices are 0 and 1.](docs/images/two-sum-debugging.png)

[Hướng dẫn tiếng Việt](docs/BAT_DAU.md) · [Verification status](docs/PROJECT_STATUS.md) · [Research roadmap](docs/ROADMAP.md)

Repository guidance: [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md).
Project code is distributed under the [MIT license](LICENSE). Third-party
components retain their own licenses, included with the downloadable build.

An interactive adversarial code laboratory around the AI Falsifier engine. Open **http://localhost:4173** for the Playground, streamed execution pipeline, counterexamples, run history, benchmark analytics, Track 2 matrices and system health.

## Open the web application

Use Node.js 22.13+ (22 LTS) or 24 LTS.

**Portable download.** Get the `falsify-lab-*.tar.gz` archive from
[GitHub Releases](https://github.com/MrTonyIT/falsify-lab/releases/latest),
extract it, open a terminal inside the extracted folder, and run
`node server/index.js`. The browser assets and local lessons are included.
See the [verification instructions](docs/RELEASE.md) for checksums, signed
build provenance and the dependency inventory.

**From source**

```sh
npm ci
npm run build
npm start
```

Open [the local app](http://localhost:4173). In **Demo**, choose a signed-sum example
or **The last maximum**. Open **Try your input** to compare the expected output
with the bundled algorithm on a case of your own. The exercise checks the full
input constraints and computes both outputs locally using the example's authored model.
Click **FALSIFY CODE** for a scripted run with per-attempt explanations and saved
history. Both activities work offline after installation and require no API key.

**Live playground** runs your code in Linux Docker using a configured model provider.
Choose a bundled or corpus problem, or supply a Python input validator, three
reference solutions and the output checker for a custom problem. Run details record
who supplied the references. The web server keeps its spending ledger across restarts.
See [web integration](docs/WEB_INTEGRATION.md) for setup and supported problem types.

The top-right language selector offers English, Vietnamese, Spanish, French, German, Portuguese, Japanese, Korean, Simplified Chinese, Arabic, Hindi and Russian. It remembers your choice and preserves active runs and source code. English and Vietnamese have the broadest coverage; the other ten translate core controls and use a visible English fallback for advanced content. This is an extensible catalogue, not a claim to translate every language.

In **Live playground**, choose a source language below the editor: Python, C, C++17, JavaScript, TypeScript, Java, Go, Rust, C# (Mono), Ruby or PHP. These adapters accept single-file console programs using stdin/stdout, without external packages. They do not test arbitrary websites, mobile apps or multi-file projects. Demo fixtures and official benchmarks keep their Python protocol. See [languages and runtimes](docs/LANGUAGES.md) for setup and current verification limits.

For frontend development, run `npm start` and `npm run dev` in separate terminals.
After a production build, `npm run test:e2e`, `npm run test:leetcode` and `npm run test:languages` each
start an isolated local server. They use Playwright Chromium or locally installed
Chrome. See [Contributing](CONTRIBUTING.md) for browser setup.

## Benchmark engine

**Official benchmark: NOT RUN.** This harness measures whether an LLM can generate valid counterexamples for known-wrong Python competitive-programming submissions. It implements the supplied v2.0 protocol; no paid benchmark or real Codeforces corpus was run during development.

The core flow is generator → validator → three references → target → checker. Track 1 permits three DEV-only attempts. Track 2 cross-runs generated tests against DEV submissions, freezes a greedy set-cover suite, then evaluates held-out submissions. Optional black-box generation sees only statement and constraints. Random baselines use 3 and 50 tests with reproducible seeds and the same evaluator.

## Run locally

Core tests use Node's built-in test runner. The web application uses React, Motion, Monaco and Recharts. Dependency versions are pinned in `package-lock.json`.

```sh
npm test
node src/cli.js smoke --out results/smoke
node src/cli.js report --out results/smoke
node src/cli.js help
```

The smoke command exercises the benchmark using deterministic fixtures. It writes JSONL evidence, `report.html` and `report.json`. Choose a fresh output directory for each run.

Real Python execution requires Linux Docker:

```sh
docker build -t ai-falsifier-python:local sandbox
# POSIX shell; PowerShell: $env:FALSIFIER_DOCKER_TEST='1'
FALSIFIER_DOCKER_TEST=1 npm test
```

GitHub CI builds both sandbox images and runs the full test suite on Linux, including Python, the ten additional language adapters, and the maximum lesson against real Python. The sandbox uses disposable non-root containers with network disabled, a read-only root and bounded resources. Manually authored corpus validator plugins run as trusted host code. [Docker runs](https://github.com/MrTonyIT/falsify-lab/actions/workflows/docker-validation.yml)

## Protocol and reproducibility

- [Specification audit](docs/SPEC_CONFORMANCE.md) distinguishes implementation, tests and operational blockers.
- [Decisions](docs/DECISIONS.md) records contradictions, defaults and departures from ambiguous pseudocode.
- [Corpus guide](docs/CORPUS.md) defines manifests, quality filters and private source handling.
- [Official-run procedure](docs/OFFICIAL_RUN.md) covers compatibility, prices, baseline freeze, pilot and preflight.

The six verdict values are `kill`, `survived`, `invalid`, `gen_failed`, `unusable`, `inconclusive`. TLE/MLE is never a kill. Expected outputs and reference/validator source never enter prompts; feedback uses verdict and a bounded summary of the model's own input. Invalid candidates consume attempts.

Reports include Kill@1, Kill@3, gain in percentage points, extended-baseline Kill@50, invalid/unusable/inconclusive rates, byte and semantic size medians, cost per kill, strata, survivors and seeded problem-cluster bootstrap intervals. Unknown values remain N/A. Contamination must remain unverified until the actual snapshot's cutoff is verified. Source code and large generated input files are not committed; scripts, seeds and hashes support regeneration, which is checked before suite evaluation.

Current limits: no curated 30-problem corpus, no real Docker validation on this machine, no provider compatibility/pricing verification, and no official results. The authored fixture has a full constraint validator, but it is not a substitute for 30 reviewed problem-specific validators. The project is related to fuzzing, mutation testing, LLM test generation and competitive-programming evaluation; it makes no unsupported novelty claim.
