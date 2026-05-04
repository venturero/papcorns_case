import { NextResponse } from "next/server";
import { openPapcornsDb } from "@/lib/db";

type Row = { id: number; name: string };

export async function GET() {
  const db = openPapcornsDb();
  try {
    const rows = db
      .prepare("SELECT id, name FROM users ORDER BY id ASC")
      .all() as Row[];
    return NextResponse.json({ rows });
  } finally {
    db.close();
  }
}
