# Falsify Lab web integration

Repository inspection: existing engine is Node ESM, with Python programs executed in a Docker sandbox. There is no Python backend package to preserve or wrap in FastAPI. The product reuses `runPair`, `Evaluator`, `HttpLLM`, `DockerSandbox`, JSONL, metrics and Track 2 readers directly through a local Node HTTP API. React/TypeScript/Vite provides the browser UI; engine logic is not duplicated in TypeScript.

Optional event observers were added to the existing loop/evaluator. Defaults are no-ops; the benchmark remains unchanged. Custom playground prompts say correctness is unknown. Expected/actual outputs may be displayed to the local operator, but are never inserted into LLM feedback.

Demo runs replay authored inputs and outputs through the validator, three-reference agreement, checker and JSONL pipeline. Input practice accepts new input for a selected lesson, validates it with the same problem validator, and computes outputs using a local model of the bundled algorithm. Practice leaves history and official metrics untouched.

Live runs use Linux Docker. Supported tasks have one expected answer under the selected output comparison. For a custom oracle, provide a Python validator, three distinct Python reference sources and an explicit `checkerName`. Use `tokens` for whitespace-separated tokens with case-insensitive YES/NO or `lines` to preserve line boundaries and ignore trailing whitespace. Floating tolerance and multiple valid answers require a different checker. Run history and new JSONL records identify the source as bundled, corpus or user-supplied. Corpus acceptance and authorship come from the manifest. Agreement alone does not establish independent authorship or correctness.

The API binds to loopback, validates Host/Origin, rejects cross-origin mutation, limits bodies and concurrent jobs, and exposes no credential or reference-source endpoints. Credentials/configuration stay in local environment files. This is a local single-user product, not an authenticated public deployment.

## Running

`npm run build` type-checks and builds the frontend. `npm start` runs the API and serves `web/dist` at `http://localhost:4173`. The frontend uses React/TypeScript, Motion, Lucide, locally bundled Monaco/Python workers, Recharts and local Inter/JetBrains Mono fonts. There are no CDN dependencies. Monaco and chart code are lazy-loaded. Reduced-motion preferences, keyboard controls, focus indicators and stacked mobile panels are supported.

Optional server environment:

```powershell
$env:FALSIFIER_CONFIG='private/model.json'
$env:FALSIFIER_API_KEY='your-provider-key'
$env:FALSIFIER_CORPUS='private/corpus.json'
npm start
```

Configure the model using `config/example.json` as the schema, with real endpoint/model/prices. The existing `HttpLLM` adapter and budget guard make live calls; all Python uses the existing `DockerSandbox`. Custom validators read stdin and accept by exiting 0, reject by exiting nonzero. Validator/reference sources are retained only in the server job closure and never enter prompts or API read responses. Supplied references are user-provided oracles, not automatically certified ACCEPTED submissions.

## Endpoints and persistence

| Endpoint | Purpose |
|---|---|
| GET /api/health | API liveness |
| GET /api/system/status | Actual Docker/model/corpus/storage state |
| GET /api/examples | Bundled examples with sources, samples, hints and attempt explanations |
| POST /api/examples/:id/check | Check a UTF-8 input of up to 4096 bytes. Submit `{"input":"..."}` and receive `matches`, `expected` and `actual`. Invalid cases return HTTP 422. |
| GET /api/problems | Public statement/constraints and DEV targets only |
| POST /api/falsify | Validate input, create job, call the existing engine |
| GET /api/runs | Stored web run summaries |
| GET /api/runs/:id | Per-attempt evidence and event trace |
| GET /api/runs/:id/events | SSE with replay and Last-Event-ID support |
| GET /api/metrics or /api/benchmarks | Existing JSONL analysis, separated by run/kind |
| GET /api/test-suites | Existing matrix, frozen selection and held-out records |

Each web run writes existing `attempts.jsonl`, `finals.jsonl` and `events.jsonl`, plus `stream.jsonl` for UI events and an atomic `web.json` snapshot for history. Generated candidate/output previews are capped at 65,536 characters; truncated inputs cannot be copied as if complete. Generator scripts remain copyable. Run failures do not trigger silent provider retries. Server restart marks interrupted jobs as failed. Live playground and interactive DEV runs do not become official benchmark evidence; the official CLI preflight remains required.

## Web spending and reconciliation

All paid web calls share the configured limit in USD across restarts, models and price changes in one results directory. Before sending a request the server commits a reservation to `results/web-budget.sqlite`. After a response with valid usage, it records the cost at the configured prices. A transport error, unknown usage or interruption leaves the charge pending and blocks additional paid web calls. Demo and local input practice remain available.

Run `npm run budget -- status` to see confirmed spending and pending request IDs. Once the run ends, check the time, run ID and model against the provider's billing records. Record the provider's confirmed USD amount with `npm run budget -- reconcile <id> <amount>`. Enter `0` only if you confirmed there was no charge. The active provider call holds a database lock during processing. A settled charge can only be recorded once.

On upgrade, completed legacy web runs contribute their recorded attempt costs once. An unfinished legacy run appears as one pending entry for its entire cost. Back up the SQLite file with the results directory while the app is stopped. The benchmark CLI has its own per-invocation spending guard.

## Verification in this workspace

- Production frontend build and TypeScript check passed.
- Unit and API checks cover custom inputs, run admission, restart recovery and billing reconciliation. The [project status](PROJECT_STATUS.md) records test counts and environmental limits.
- Chromium end-to-end test passed: Monaco loads, payload submitted, streamed stages animate, two-attempt KILL yields input `1 / 1 / -1`, expected `-1`, actual `1`; history and run details persist.
- Three-attempt survivor flow preserves uncertainty; custom input cannot silently execute as a mock; live mode without credentials returns a readable error.
- Benchmarks/Analytics/Test Suites/System/Settings were opened and visually reviewed. Metrics default to NOT RUN, with a separate measured-demo dataset selector. Mobile layout/navigation tested at 390 px without horizontal page overflow.
- No paid provider call or actual Docker execution was performed. Real mode is wired to those backends but remains unavailable until they are configured.

## Language extension

The UI now offers 12 locales with persistent selection, React-rendered translations, English fallback and Arabic RTL support. Live target execution has 11 explicit source-language profiles; validators, generators, references and the official benchmark remain Python. `GET /api/system/status` now includes the public language registry and image availability. `POST /api/falsify` accepts an allowlisted `language` (default `python`); run summaries/attempt logs retain it. Live syntax/compilation preflight runs before model calls; compilation failures produce an error with bounded diagnostics, never a kill. The second Docker image and validation limits are documented in [LANGUAGES.md](LANGUAGES.md). `npm run test:languages` verifies the language selector, input preservation, locale changes during SSE, API language routing and mobile RTL layout.
