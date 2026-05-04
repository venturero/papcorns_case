import { NextResponse } from "next/server";
import { openPapcornsDb } from "@/lib/db";

type Row = {
  instagram_trial_count: number;
};

export async function GET() {
  const sql = `
    SELECT COUNT(*) AS instagram_trial_count
    FROM user_events e
    JOIN users u ON u.id = e.user_id
    WHERE LOWER(TRIM(e.event_name)) = 'trial_started'
      AND LOWER(TRIM(u.attribution_source)) = 'instagram'
  `;

  const db = openPapcornsDb();
  try {
    const row = db.prepare(sql).get() as Row;
    return NextResponse.json({
      instagram_trial_count: row?.instagram_trial_count ?? 0,
    });
  } finally {
    db.close();
  }
}
