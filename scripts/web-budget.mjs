import { access } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { WebBudget } from "../server/web-budget.js";

const path = fileURLToPath(
  new URL("../results/web-budget.sqlite", import.meta.url),
);
const [command, id, usd, ...extra] = process.argv.slice(2);
try {
  if (
    !(command === "status" && id === undefined) &&
    !(
      command === "reconcile" &&
      id &&
      usd &&
      /^\d+(\.\d+)?$/.test(usd) &&
      !extra.length
    )
  ) {
    throw new Error(
      "Use npm run budget -- status or npm run budget -- reconcile <id> <confirmed-total-usd>.",
    );
  }
  await access(path).catch(() => {
    throw new Error(
      "Web ledger unavailable. Start the app with FALSIFIER_CONFIG first.",
    );
  });
  const budget = new WebBudget(path, null, { allowCreate: false });
  try {
    if (command === "reconcile") budget.charge(Number(usd), id, "operator");
    console.log(
      JSON.stringify(
        { spentUsd: budget.status().spent, outstanding: budget.pending() },
        null,
        2,
      ),
    );
  } finally {
    budget.close();
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
