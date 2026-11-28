import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const manifest = JSON.parse(await readFile(join(root, "package.json"), "utf8"));
const name = "falsify-lab-" + manifest.version;
const tempRoot = resolve(tmpdir());
const temp = await mkdtemp(join(tempRoot, "falsify-release-"));
const app = join(temp, name);
const archive = name + ".tar.gz";
const sbom = name + ".spdx.json";

async function verifyArchive() {
  const extracted = join(temp, "verify");
  await mkdir(extracted);
  execFileSync("tar", ["-xzf", join(temp, archive), "-C", extracted]);
  const base = join(extracted, name);
  const { extractSource } = await import(pathToFileURL(join(base, "src/acquisition.js")));
  assert.equal(extractSource('<pre id="program-source-text">a &lt; b</pre>'), "a < b");
  const { createLabServer } = await import(
    pathToFileURL(join(base, "server/index.js"))
  );
  const { LabService } = await import(
    pathToFileURL(join(base, "server/service.js"))
  );
  const { server } = await createLabServer({
    service: new LabService({ root: join(base, "results") }),
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const url = "http://127.0.0.1:" + server.address().port;
    const page = await fetch(url);
    assert.equal(page.status, 200);
    const html = await page.text();
    const entry = html.match(/<script\b[^>]*src="([^"]+\.js)"/)?.[1];
    assert(entry, "Compiled application entry missing");
    const asset = await fetch(new URL(entry, url));
    assert.match(asset.headers.get("content-type") ?? "", /javascript/);
    await asset.arrayBuffer();
    const practice = await fetch(url + "/api/examples/last-maximum/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ input: "3\n2 2 9\n" }),
    });
    assert.equal(practice.status, 200);
    assert.deepEqual(await practice.json(), {
      matches: false,
      expected: "9\n",
      actual: "2\n",
    });
    assert.match(
      await readFile(join(base, "web/dist/THIRD-PARTY-LICENSES.md"), "utf8"),
      /react/i,
    );
  } finally {
    server.closeAllConnections();
    await new Promise((done) => server.close(done));
  }
}

try {
  const tracked = execFileSync(
    "git",
    ["ls-files", "-z", "--", "src", "server", "fixtures", "sandbox", "docs"],
    { cwd: root, encoding: "utf8" },
  );
  const files = new Set([
    ...tracked.split("\0").filter(Boolean),
    "LICENSE",
    "README.md",
    "CONTRIBUTING.md",
    "SECURITY.md",
    "docs/RELEASE.md",
    "config/example.json",
    "scripts/web-budget.mjs",
  ]);
  for (const file of files) await cp(join(root, file), join(app, file));
  await cp(join(root, "web/dist"), join(app, "web/dist"), { recursive: true });
  for (const pkg of ["parse5", "entities"]) {
    for (const entry of ["package.json", "LICENSE", "dist"]) {
      const path = join("node_modules", pkg, entry);
      await cp(join(root, path), join(app, path), { recursive: entry === "dist" });
    }
  }
  for (const [source, destination] of [
    ["@fontsource/inter/LICENSE", "Inter.txt"],
    ["@fontsource/jetbrains-mono/LICENSE", "JetBrains-Mono.txt"],
    ["monaco-editor/ThirdPartyNotices.txt", "Monaco-ThirdPartyNotices.txt"],
    ["@jitl/quickjs-singlefile-browser-release-sync/LICENSE", "QuickJS.txt"],
    ["sql.js/LICENSE", "sql.js.txt"],
  ]) {
    await cp(
      join(root, "node_modules", source),
      join(app, "licenses", destination),
    );
  }
  const { version, license, engines, type } = manifest;
  await writeFile(
    join(app, "package.json"),
    JSON.stringify(
      {
        name: manifest.name,
        version,
        license,
        engines,
        type,
        private: true,
        scripts: {
          start: "node server/index.js",
          budget: "node scripts/web-budget.mjs",
        },
      },
      null,
      2,
    ) + "\n",
  );
  execFileSync("tar", ["-czf", join(temp, archive), "-C", temp, name]);
  await verifyArchive();

  // The SBOM describes the locked production dependency tree used for the build.
  assert(process.env.npm_execpath, "Use npm run package:portable");
  const inventory = execFileSync(
    process.execPath,
    [
      process.env.npm_execpath,
      "sbom",
      "--sbom-format=spdx",
      "--omit=dev",
      "--package-lock-only",
    ],
    { cwd: root, encoding: "utf8" },
  );
  const document = JSON.parse(inventory);
  assert.equal(document.spdxVersion, "SPDX-2.3");
  assert(document.packages.some((pkg) => pkg.name === "react"));
  await writeFile(join(temp, sbom), inventory);
  const sums = [];
  for (const file of [archive, sbom]) {
    const digest = createHash("sha256")
      .update(await readFile(join(temp, file)))
      .digest("hex");
    sums.push(digest + "  " + file);
  }
  await writeFile(join(temp, "SHA256SUMS"), sums.join("\n") + "\n");
  const output = join(root, "artifacts", "release");
  await mkdir(output, { recursive: true });
  for (const file of [archive, sbom, "SHA256SUMS"])
    await cp(join(temp, file), join(output, file));
  console.log(
    "Verified extracted application, bundled notices and inventory. " + output,
  );
} finally {
  assert.equal(dirname(resolve(temp)), tempRoot);
  await rm(temp, { recursive: true, force: true });
}
