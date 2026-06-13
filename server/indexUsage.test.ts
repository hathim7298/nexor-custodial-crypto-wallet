// Verifies that the per-user lookup indexes added in the schema are actually
// chosen by the Postgres planner under realistic, multi-user data volumes
// (rather than silently falling back to a sequential scan after a query change).
//
// The test seeds each indexed table with many rows spread across many users so
// a single user's rows are a small, selective fraction, runs ANALYZE so the
// planner has fresh statistics, then runs EXPLAIN (FORMAT JSON) on the same
// query shapes used by `getUserTrades`, `getBalanceTransactions`, and
// `getUserNotifications` and asserts the expected index is used.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Pool } from "pg";
import { eq, desc, sql } from "drizzle-orm";
import { getPgDb, pgTrades, pgBalanceTransactions, pgNotifications } from "./pgDb";

const DATABASE_URL = process.env.DATABASE_URL;

// Dedicated, high user-id range so seed rows never collide with real data and
// can be deleted wholesale afterwards. None of these tables carry a FK to
// `users`, so arbitrary ids are safe.
const USER_ID_BASE = 800_000;
const USER_COUNT = 400;
const ROWS_PER_TABLE = 8_000; // ~20 rows per user
const BROADCAST_COUNT = 20;
const TARGET_USER_ID = USER_ID_BASE + 1;
const SEED_TAG = "idx-usage-seed";

type PlanNode = {
  "Node Type"?: string;
  "Relation Name"?: string;
  "Index Name"?: string;
  Plans?: PlanNode[];
};

function flattenPlan(node: PlanNode): PlanNode[] {
  const out: PlanNode[] = [node];
  for (const child of node.Plans ?? []) out.push(...flattenPlan(child));
  return out;
}

describe.skipIf(!DATABASE_URL)("lookup index usage (EXPLAIN)", () => {
  const pool = new Pool({ connectionString: DATABASE_URL });

  /** Runs EXPLAIN on a drizzle query and returns every node in the plan tree. */
  async function explainNodes(query: {
    toSQL: () => { sql: string; params: unknown[] };
  }): Promise<PlanNode[]> {
    const { sql: text, params } = query.toSQL();
    const res = await pool.query(
      `EXPLAIN (FORMAT JSON) ${text}`,
      params as unknown[]
    );
    const root = (res.rows[0]["QUERY PLAN"] as Array<{ Plan: PlanNode }>)[0]
      .Plan;
    return flattenPlan(root);
  }

  beforeAll(async () => {
    // Idempotent cleanup in case a previous run was interrupted.
    await cleanup(pool);

    await pool.query(
      `INSERT INTO trades (user_id, side, base_coin, quote_coin, amount, price, total, created_at)
       SELECT ${USER_ID_BASE} + (g % ${USER_COUNT}), 'buy', 'BTC', 'USDT', '1', '100', '100',
              now() - (g || ' seconds')::interval
       FROM generate_series(1, ${ROWS_PER_TABLE}) g`
    );

    await pool.query(
      `INSERT INTO balance_transactions (user_id, chain_id, symbol, amount, type, note, created_by, created_at)
       SELECT ${USER_ID_BASE} + (g % ${USER_COUNT}), 'eth', 'ETH', '1', 'credit', '${SEED_TAG}', '${SEED_TAG}',
              now() - (g || ' seconds')::interval
       FROM generate_series(1, ${ROWS_PER_TABLE}) g`
    );

    await pool.query(
      `INSERT INTO notifications (user_id, title, message, type, created_at)
       SELECT ${USER_ID_BASE} + (g % ${USER_COUNT}), '${SEED_TAG}', 'msg', 'info',
              now() - (g || ' seconds')::interval
       FROM generate_series(1, ${ROWS_PER_TABLE}) g`
    );

    // A handful of broadcast rows (user_id = 0) so the notifications OR-branch
    // has real rows to consider.
    await pool.query(
      `INSERT INTO notifications (user_id, title, message, type, created_at)
       SELECT 0, '${SEED_TAG}-bcast', 'msg', 'info', now() - (g || ' seconds')::interval
       FROM generate_series(1, ${BROADCAST_COUNT}) g`
    );

    await pool.query("ANALYZE trades, balance_transactions, notifications");
  }, 60_000);

  afterAll(async () => {
    await cleanup(pool);
    await pool.end();
  });

  it("getUserTrades uses idx_trades_user_created (no seq scan)", async () => {
    const db = getPgDb();
    const query = db
      .select()
      .from(pgTrades)
      .where(eq(pgTrades.userId, TARGET_USER_ID))
      .orderBy(desc(pgTrades.createdAt));

    const nodes = await explainNodes(query);
    const indexNames = nodes.map((n) => n["Index Name"]).filter(Boolean);
    const seqScans = nodes.filter(
      (n) => n["Node Type"] === "Seq Scan" && n["Relation Name"] === "trades"
    );

    expect(indexNames).toContain("idx_trades_user_created");
    expect(seqScans).toHaveLength(0);
  });

  it("getBalanceTransactions uses idx_balance_transactions_user_created (no seq scan)", async () => {
    const db = getPgDb();
    const query = db
      .select()
      .from(pgBalanceTransactions)
      .where(eq(pgBalanceTransactions.userId, TARGET_USER_ID))
      .orderBy(desc(pgBalanceTransactions.createdAt));

    const nodes = await explainNodes(query);
    const indexNames = nodes.map((n) => n["Index Name"]).filter(Boolean);
    const seqScans = nodes.filter(
      (n) =>
        n["Node Type"] === "Seq Scan" &&
        n["Relation Name"] === "balance_transactions"
    );

    expect(indexNames).toContain("idx_balance_transactions_user_created");
    expect(seqScans).toHaveLength(0);
  });

  it("getUserNotifications uses idx_notifications_user_created (no seq scan)", async () => {
    const db = getPgDb();
    const query = db
      .select()
      .from(pgNotifications)
      .where(
        sql`${pgNotifications.userId} = ${TARGET_USER_ID} OR ${pgNotifications.userId} = 0`
      )
      .orderBy(desc(pgNotifications.createdAt))
      .limit(50);

    const nodes = await explainNodes(query);
    const indexNames = nodes.map((n) => n["Index Name"]).filter(Boolean);
    const seqScans = nodes.filter(
      (n) =>
        n["Node Type"] === "Seq Scan" && n["Relation Name"] === "notifications"
    );

    expect(indexNames).toContain("idx_notifications_user_created");
    expect(seqScans).toHaveLength(0);
  });
});

async function cleanup(pool: Pool): Promise<void> {
  await pool.query(
    `DELETE FROM trades WHERE user_id BETWEEN ${USER_ID_BASE} AND ${USER_ID_BASE + USER_COUNT}`
  );
  await pool.query(
    `DELETE FROM balance_transactions WHERE user_id BETWEEN ${USER_ID_BASE} AND ${USER_ID_BASE + USER_COUNT}`
  );
  await pool.query(
    `DELETE FROM notifications WHERE user_id BETWEEN ${USER_ID_BASE} AND ${USER_ID_BASE + USER_COUNT}
       OR (user_id = 0 AND title = '${SEED_TAG}-bcast')`
  );
}
