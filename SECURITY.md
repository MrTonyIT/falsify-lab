# Security and private data

This prototype is intended for local, single-user use. It is not ready to be exposed
as a public multi-tenant execution service.

Report suspected vulnerabilities privately to the repository owner. Do not include
credentials, private source code or exploitable infrastructure details in public issues.

## Boundaries

- Keep the API bound to loopback until authentication, authorization, queueing and
  resource isolation have been independently reviewed.
- Live and benchmark submissions run in disposable Docker containers. The offline
  LeetCode page runs JavaScript in QuickJS or a query in a fresh in-memory SQLite
  database inside a disposable browser worker. Practice code stays in the browser.
- Real sandbox integration was not executed on the original development machine.
  A successful build or mocked test is not a sandbox security audit.
- Never commit `.env*`, private provider settings, corpus submissions or result logs.
- Model calls transmit the target source and problem text to the configured provider;
  evaluate whether that is appropriate before submitting confidential code.
- Web calls reserve their maximum configured cost in `results/web-budget.sqlite` before dispatch.
  Keep this database with your run history when backing up or moving the workspace.
  CLI research commands have a separate per-invocation guard. Set an account-level
  limit with your provider for spending across applications.

See [the roadmap](docs/ROADMAP.md) for known reliability and operational work.
