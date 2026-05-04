import { NextResponse } from "next/server";
import { openPapcornsDb } from "@/lib/db";

type Row = {
  country: string;
  total_revenue_usd: number;
};

export async function GET() {
  const sql = `
    SELECT
      u.country AS country,
      ROUND(COALESCE(SUM(CASE
        WHEN e.event_name IN ('subscription_started', 'subscription_renewed')
        THEN CAST(e.amount_usd AS REAL)
        ELSE 0
      END), 0), 2) AS total_revenue_usd
    FROM users u
    LEFT JOIN user_events e ON e.user_id = u.id
    GROUP BY u.country
    ORDER BY total_revenue_usd DESC
  `;

  const db = openPapcornsDb();
  try {
    const rows = db.prepare(sql).all() as Row[];
    return NextResponse.json({ rows });
  } finally {
    db.close();
  }
}
