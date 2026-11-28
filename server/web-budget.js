import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { assert } from "../src/domain.js";

// One ledger per local web results directory. A NULL charge means the
// provider may have billed this request, including after a process crash.
export class WebBudget {
  constructor(path, limit, { allowCreate = true } = {}) {
    this.limit = limit;
    this.activeReservation = null;
    const exists = existsSync(path);
    assert(exists || allowCreate, "Web billing ledger is missing");
    this.db = new DatabaseSync(path);
    try {
      this.db.exec("PRAGMA busy_timeout = 250");
      if (exists) {
        this.db
          .prepare(
            "SELECT id, run_id, model, created_at, reserved, cost, settled_by FROM charges LIMIT 0",
          )
          .get();
      } else
        this.db.exec(`
      CREATE TABLE IF NOT EXISTS charges (
        id TEXT PRIMARY KEY, run_id TEXT NOT NULL, model TEXT NOT NULL,
        created_at TEXT NOT NULL, reserved REAL, cost REAL, settled_by TEXT
      ) STRICT;
    `);
    } catch (error) {
      this.db.close();
      throw error;
    }
  }

  status() {
    const totals = this.db
      .prepare(
        `
      SELECT coalesce(sum(cost), 0) AS spent, count(*) - count(cost) AS pending
      FROM charges
    `,
      )
      .get();
    return { limit: this.limit, ...totals };
  }

  pending() {
    return this.db
      .prepare(
        `
      SELECT id, run_id, model, created_at, reserved FROM charges
      WHERE cost IS NULL ORDER BY created_at
    `,
      )
      .all();
  }

  costForRun(runId) {
    return this.db
      .prepare(
        `
      SELECT CASE WHEN count(*) = count(cost) THEN coalesce(sum(cost), 0) END AS total
      FROM charges WHERE run_id = ?
    `,
      )
      .get(runId).total;
  }

  reserve(amount, { runId, model }) {
    assert(Number.isFinite(amount) && amount >= 0, "Invalid reservation");
    assert(this.activeReservation === null, "A provider call is in progress");
    const id = randomUUID();
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const { spent, pending } = this.status();
      assert(!pending, "Unsettled web charge. Check npm run budget -- status.");
      assert(
        spent + amount <= this.limit,
        "Cost guard: insufficient remaining budget",
      );
      this.db
        .prepare(
          `
        INSERT INTO charges(id, run_id, model, created_at, reserved)
        VALUES (?, ?, ?, ?, ?)
      `,
        )
        .run(id, runId, model, new Date().toISOString(), amount);
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
    // Commit the hold before dispatch, then keep SQLite's writer lock while
    // the provider is working. Readers can still inspect totals. Process
    // termination releases the lock and leaves the committed hold intact.
    this.db.exec("BEGIN IMMEDIATE");
    this.activeReservation = id;
    try {
      const reservation = this.db
        .prepare("SELECT cost FROM charges WHERE id = ?")
        .get(id);
      assert(
        reservation?.cost === null,
        "Reservation was already settled before dispatch",
      );
      return id;
    } catch (error) {
      this.release(id);
      throw error;
    }
  }

  charge(cost, id, settledBy = "provider_usage") {
    assert(Number.isFinite(cost) && cost >= 0, "Invalid charge in USD");
    assert(
      !this.activeReservation ||
        (this.activeReservation === id && settledBy === "provider_usage"),
      "A provider call is in progress",
    );
    const result = this.db
      .prepare(
        `
      UPDATE charges SET cost = ?, settled_by = ? WHERE id = ? AND cost IS NULL
    `,
      )
      .run(cost, settledBy, id);
    assert(result.changes === 1, "Charge is unknown or already settled");
    if (this.activeReservation === id) {
      this.db.exec("COMMIT");
      this.activeReservation = null;
    }
  }

  release(id) {
    if (this.activeReservation === id) {
      this.db.exec("ROLLBACK");
      this.activeReservation = null;
    }
  }

  importPreviousRun(job) {
    if (job.mode === "demo" || job.budgetVersion === 1) return;
    // Old snapshots did not record outstanding requests. Only completed
    // runs have complete attempt costs. Reconcile any other run as a whole.
    const cost =
      job.status === "finished"
        ? job.attempts.reduce((total, a) => total + a.cost_usd, 0)
        : null;
    assert(
      cost === null || (Number.isFinite(cost) && cost >= 0),
      "Invalid historical run cost",
    );
    this.db
      .prepare(
        `
      INSERT INTO charges(id, run_id, model, created_at, cost, settled_by)
      VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING
    `,
      )
      .run(
        "legacy-" + job.id,
        job.id,
        job.model,
        job.createdAt,
        cost,
        cost === null ? null : "web_history",
      );
  }

  close() {
    this.db.close();
  }
}
