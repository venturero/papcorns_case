import { spawnSync } from "child_process";
import path from "path";
import { NextResponse } from "next/server";
import type { Task8Payload } from "@/lib/task8-types";

/**
 * Task 8 — pLTV (Bonus / submission.ipynb)
 *
 * Tenure: cancel on/after first `subscription_started` (Task 5–style); active rows
 * censored at **today** (`pd.Timestamp.today()`), not dataset max time. `avg_price`
 * from `subscription_started` / `subscription_renewed` amounts only.
 *
 * Re-implementing lifelines (Efron ties + internal normalization) in TypeScript
 * would be brittle; instead we call a tiny bundled Python script that copies
 * the notebook cell line-for-line. If Python or lifelines is missing, the
 * handler returns a structured error the UI can surface.
 */

const DEFAULT_USER_ID = 1001;

function parseUserId(raw: string | null): number {
  if (raw === null || raw === "") return DEFAULT_USER_ID;
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n) || n < 1) return DEFAULT_USER_ID;
  return n;
}

function resolvePythonBin(): string {
  return process.env.PYTHON?.trim() || "python";
}

function runTask8Script(userId: number): Task8Payload {
  const script = path.join(process.cwd(), "scripts", "task8_pltv_cox.py");
  const db = path.join(process.cwd(), "..", "papcorns.sqlite");
  const py = resolvePythonBin();

  const result = spawnSync(
    py,
    [script, "--db", db, "--user-id", String(userId)],
    {
      encoding: "utf-8",
      maxBuffer: 10 * 1024 * 1024,
      timeout: 120_000,
      windowsHide: true,
    },
  );

  if (result.error) {
    return {
      status: "error",
      message: `Failed to start Python (${py}): ${result.error.message}`,
    };
  }

  if (result.status !== 0) {
    const tail = [result.stderr, result.stdout].filter(Boolean).join("\n").trim();
    return {
      status: "error",
      message: `Python exited with code ${result.status}.${tail ? ` ${tail}` : ""}`,
    };
  }

  const raw = result.stdout.trim();
  try {
    return JSON.parse(raw) as Task8Payload;
  } catch {
    return {
      status: "error",
      message: `Invalid JSON from task8 script: ${raw.slice(0, 200)}`,
    };
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const userId = parseUserId(searchParams.get("userId"));
  const payload = runTask8Script(userId);
  return NextResponse.json(payload);
}
