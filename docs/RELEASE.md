# Verify a portable release

Download the archive, its `.spdx.json` file and `SHA256SUMS` from the same
[release](https://github.com/MrTonyIT/falsify-lab/releases). The archive includes
the local server, the compiled web app, the exercises and their original notices.
Extract it and run `node server/index.js` from the extracted directory with Node
22 LTS (22.13+) or 24 LTS. Open [the local app](http://localhost:4173).

## Check integrity and provenance

From the download directory on Linux, run `sha256sum -c SHA256SUMS`. In
PowerShell, run `Get-FileHash .\falsify-lab-0.3.0.tar.gz -Algorithm SHA256`
and compare the result with the archive entry in `SHA256SUMS`.

Use a current GitHub CLI to verify the signed attestations against the repository
and the workflow on its main branch. Substitute the downloaded version as needed.

```sh
gh attestation verify falsify-lab-0.3.0.tar.gz --repo MrTonyIT/falsify-lab --signer-workflow MrTonyIT/falsify-lab/.github/workflows/portable.yml --source-ref refs/heads/main
gh attestation verify SHA256SUMS --repo MrTonyIT/falsify-lab --source-ref refs/heads/main
gh attestation verify falsify-lab-0.3.0.tar.gz --repo MrTonyIT/falsify-lab --predicate-type https://spdx.dev/Document --source-ref refs/heads/main
```

The provenance attestation identifies the build workflow and source revision for
the archive, inventory and checksums. The SPDX attestation binds the inventory to the archive digest. The inventory covers
locked production npm dependencies. Node, Docker and system compilers are
installed separately. Each release includes the project's MIT license, a bundled
third-party license report under `web/dist/`, and additional notices under
`licenses/`. The two HTML import libraries include their original MIT and BSD-2-Clause
notices in their own package directories. [GitHub attestation documentation](https://docs.github.com/en/actions/how-tos/secure-your-work/use-artifact-attestations/use-artifact-attestations)

## Build from the checkout

Run `npm ci` and `npm run package:portable`. The packager extracts the archive
into a fresh directory, starts its local service, checks its JavaScript entry
and exercises a lesson over HTTP. It writes the archive, checksums and inventory
to `artifacts/release/`. GitHub signs the outputs of the trusted main-branch
workflow after the package check succeeds.
