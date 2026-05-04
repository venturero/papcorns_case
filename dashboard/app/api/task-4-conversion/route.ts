import { NextResponse } from "next/server";
import { openPapcornsDb } from "@/lib/db";

type ChannelRow = {
  acquisition_channel: string;
  trial_users: number;
  converted_users: number;
  conversion_rate: number;
};

type OverallRow = {
  trial_users: number;
  converted_users: number;
  conversion_rate: number;
};

export async function GET() {
  const sqlOverall = `
    WITH user_ids_with_trial AS (
      SELECT DISTINCT user_id
      FROM user_events
      WHERE LOWER(TRIM(event_name)) = 'trial_started'
    ),
    user_ids_with_subscription AS (
      SELECT DISTINCT user_id
      FROM user_events
      WHERE LOWER(TRIM(event_name)) = 'subscription_started'
    )
    SELECT
      COUNT(*) AS trial_users,
      SUM(CASE WHEN s.user_id IS NOT NULL THEN 1 ELSE 0 END) AS converted_users,
      ROUND(1.0 * SUM(CASE WHEN s.user_id IS NOT NULL THEN 1 ELSE 0 END) / COUNT(*), 4) AS conversion_rate
    FROM user_ids_with_trial t
    LEFT JOIN user_ids_with_subscription s ON t.user_id = s.user_id
  `;

  const sqlByChannel = `
    WITH user_ids_with_trial AS (
      SELECT DISTINCT
        e.user_id,
        CASE
          WHEN u.attribution_source IN ('instagram', 'tiktok') THEN 'paid'
          WHEN u.attribution_source = 'organic' THEN 'organic'
          ELSE 'other'
        END AS acquisition_channel
      FROM user_events e
      JOIN users u ON e.user_id = u.id
      WHERE e.event_name = 'trial_started'
    ),
    user_ids_with_subscription AS (
      SELECT DISTINCT user_id
      FROM user_events
      WHERE event_name = 'subscription_started'
    )
    SELECT
      t.acquisition_channel,
      COUNT(*) AS trial_users,
      SUM(CASE WHEN s.user_id IS NOT NULL THEN 1 ELSE 0 END) AS converted_users,
      ROUND(
        1.0 * SUM(CASE WHEN s.user_id IS NOT NULL THEN 1 ELSE 0 END) / COUNT(*),
        4
      ) AS conversion_rate
    FROM user_ids_with_trial t
    LEFT JOIN user_ids_with_subscription s ON t.user_id = s.user_id
    GROUP BY t.acquisition_channel
    ORDER BY conversion_rate DESC
  `;

  const db = openPapcornsDb();
  try {
    const overall = db.prepare(sqlOverall).get() as OverallRow;
    const byChannel = db.prepare(sqlByChannel).all() as ChannelRow[];
    return NextResponse.json({ overall, byChannel });
  } finally {
    db.close();
  }
}
