import { NextResponse } from "next/server";
import { openPapcornsDb } from "@/lib/db";

type Row = {
  country: string;
  median_subscription_duration_months: number;
};

export async function GET() {
  const sql = `
    WITH dataset_end AS (
      SELECT MAX(datetime(created_at)) AS max_event_ts
      FROM user_events
    ),
    sub_start AS (
      SELECT user_id, MIN(datetime(created_at)) AS sub_start_ts
      FROM user_events
      WHERE event_name = 'subscription_started'
      GROUP BY user_id
    ),
    sub_cancel AS (
      SELECT e.user_id, MIN(datetime(e.created_at)) AS cancel_ts
      FROM user_events e
      JOIN sub_start s ON e.user_id = s.user_id
      WHERE e.event_name = 'subscription_cancelled'
        AND datetime(e.created_at) >= s.sub_start_ts
      GROUP BY e.user_id
    ),
    sub_duration AS (
      SELECT
        u.country AS country,
        s.user_id,
        ((julianday(COALESCE(c.cancel_ts, d.max_event_ts)) - julianday(s.sub_start_ts)) / 30.4375) AS duration_months
      FROM sub_start s
      LEFT JOIN sub_cancel c ON s.user_id = c.user_id
      JOIN users u ON s.user_id = u.id
      CROSS JOIN dataset_end d
    ),
    ordered AS (
      SELECT
        country,
        duration_months,
        ROW_NUMBER() OVER (PARTITION BY country ORDER BY duration_months) AS rn,
        COUNT(*) OVER (PARTITION BY country) AS cnt
      FROM sub_duration
    )
    SELECT
      country,
      ROUND(AVG(duration_months), 4) AS median_subscription_duration_months
    FROM ordered
    WHERE rn IN ((cnt + 1) / 2, (cnt + 2) / 2)
    GROUP BY country
    ORDER BY country
  `;

  const db = openPapcornsDb();
  try {
    const rows = db.prepare(sql).all() as Row[];
    return NextResponse.json({ rows });
  } finally {
    db.close();
  }
}
