# Contributing

This is an early research prototype. Read [current status](docs/PROJECT_STATUS.md),
[research roadmap](docs/ROADMAP.md) and [protocol decisions](docs/DECISIONS.md) first.

## Local checks

Use Node.js 22 LTS (22.13+) or 24 LTS.

```sh
npm ci
npm test
npm run build
npm start
```

Run `npm run evaluate:two-sum` to reproduce the controlled practice evaluation.
After the build, run `npm run test:e2e`, `npm run test:leetcode` and `npm run test:languages`. Each starts
a local server on a free port with temporary results. They use Playwright Chromium
or an installed Chrome. Use `npx playwright install chromium` to install Chromium
or `CHROME_PATH` to select a browser executable. Setting `LAB_URL` opts into using
a running demo server and its history. Run the suites sequentially for a shared server.

Real Docker checks are opt-in; see [runtime setup](docs/LANGUAGES.md).
CI's unit/API checks do not certify compiler isolation or model performance.

## Change discipline

- Use a focused branch and a pull request with behavior, evidence and limitations.
- Keep secrets in environment variables, configuration under `private/`, and generated
  outputs under ignored folders. Commit only manually reviewed synthetic fixtures.
- Never run submitted or model-generated programs on the host.
- Preserve DEV/held-out separation and keep oracle material out of model prompts.
- Treat translations as UI only; do not translate source, output, routes or API enums.
- Changes to verdicts, checker semantics, prompts or budgets must document their effect
  on comparability. Report all skipped checks explicitly.
- Do not add paid calls to automated CI. Do not silently retry provider calls.

Project contributions are distributed under the [MIT license](LICENSE).
Retain the original license notices for third-party code, icons and fonts.
