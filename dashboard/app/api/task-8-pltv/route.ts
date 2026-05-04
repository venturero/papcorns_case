import { NextResponse } from "next/server";
import { openPapcornsDb } from "@/lib/db";

type Row = {
  user_id: number;
  target_country: string;
  target_attribution_source: string;
  peer_user_count: number;
  predicted_ltv_usd: number | null;
};

const DEFAULT_USER_ID = 1001;

function parseUserId(raw: string | null): number {
  if (raw === null || raw === "") return DEFAULT_USER_ID;
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n) || n < 1) return DEFAULT_USER_ID;
  return n;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const userId = parseUserId(searchParams.get("userId"));

  const sql = `
    WITH target_user AS (
      SELECT id, country, attribution_source
      FROM users
      WHERE id = ?
    ),
    peer_ltv AS (
      SELECT
        e.user_id,
        SUM(e.amount_usd) AS total_ltv
      FROM user_events e
      JOIN users u ON u.id = e.user_id
      JOIN target_user t
        ON u.country = t.country
       AND u.attribution_source = t.attribution_source
      WHERE e.event_name IN ('subscription_started', 'subscription_renewed')
        AND e.user_id != t.id
      GROUP BY e.user_id
    )
    SELECT
      t.id AS user_id,
      t.country AS target_country,
      t.attribution_source AS target_attribution_source,
      COUNT(DISTINCT p.user_id) AS peer_user_count,
      ROUND(AVG(p.total_ltv), 2) AS predicted_ltv_usd
    FROM target_user t
    LEFT JOIN peer_ltv p ON 1 = 1
    GROUP BY t.id, t.country, t.attribution_source
  `;

  const db = openPapcornsDb();
  try {
    const raw = db.prepare(sql).get(userId) as Row | undefined;
    const row =
      raw && raw.peer_user_count > 0 && raw.predicted_ltv_usd != null
        ? raw
        : null;
    return NextResponse.json({ row });
  } finally {
    db.close();
  }
}
