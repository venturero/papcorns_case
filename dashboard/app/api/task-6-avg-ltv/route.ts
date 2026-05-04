import { NextResponse } from "next/server";
import { openPapcornsDb } from "@/lib/db";

type Row = {
  country: string;
  avg_ltv_usd: number;
};

export async function GET() {
  const sql = `
    WITH user_revenue AS (
      SELECT
        u.id AS user_id,
        u.country AS country,
        COALESCE(SUM(CASE
          WHEN e.event_name IN ('subscription_started', 'subscription_renewed') THEN e.amount_usd
          ELSE 0
        END), 0) AS user_ltv
      FROM users u
      LEFT JOIN user_events e ON u.id = e.user_id
      GROUP BY u.id, u.country
    )
    SELECT
      country,
      CAST(AVG(user_ltv) AS REAL) AS avg_ltv_usd
    FROM user_revenue
    GROUP BY country
    ORDER BY avg_ltv_usd DESC
  `;

  const db = openPapcornsDb();
  try {
    const rows = db.prepare(sql).all() as Row[];
    return NextResponse.json({ rows });
  } finally {
    db.close();
  }
}
