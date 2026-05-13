#!/usr/bin/env python3
"""
Bonus Task 8 (submission.ipynb) — pLTV via Cox PH + conditioned survival.

Cancel timing matches Core Task 5 `sub_cancel` on the same `user_events` extract:
  1) sub_start = earliest subscription_started per user.
  2) cancel_ts = earliest subscription_cancelled on or after that sub_start.
  3) If no qualifying cancel, censor at **wall-clock today** (`pd.Timestamp.today()`), so
     **duration = today - sub_start** (not Task 5’s `MAX(created_at)` snapshot end).
  4) avg_price = mean amount_usd on subscription_started + subscription_renewed only (matches Task 6 revenue events).
  5) duration > 0 rows enter CoxPHFitter(penalizer=2.0).
  6) Target user: conditioned survival tail → expected remaining days → 45-day cycle × avg_price.

Stdout is a single JSON object for the Next.js API route.
"""

from __future__ import annotations

import argparse
import json
import sqlite3
import sys
from typing import Any

import pandas as pd
from lifelines import CoxPHFitter


def build_frame(db_path: str) -> pd.DataFrame:
    """Build the notebook's `df` for Cox fitting (after duration > 0)."""
    conn = sqlite3.connect(db_path)
    events = pd.read_sql_query("SELECT * FROM user_events", conn)
    conn.close()

    events["created_at"] = pd.to_datetime(events["created_at"])
    events["amount_usd"] = pd.to_numeric(events["amount_usd"], errors="coerce")

    today = pd.Timestamp.today()

    # Mean subscription payment size (Task 6 / Task 1 revenue event types only).
    sub_pay = events[
        events["event_name"].isin(["subscription_started", "subscription_renewed"])
    ]
    sub_pay = sub_pay[sub_pay["amount_usd"].notna()]
    rev = sub_pay.groupby("user_id")["amount_usd"].mean().rename("avg_price")

    subs_df = (
        events[events["event_name"] == "subscription_started"]
        .groupby("user_id", as_index=False)["created_at"]
        .min()
        .rename(columns={"created_at": "sub_start"})
    )

    cancel_raw = events[events["event_name"] == "subscription_cancelled"][
        ["user_id", "created_at"]
    ].rename(columns={"created_at": "cancel_ts"})
    cancel_merged = cancel_raw.merge(subs_df, on="user_id", how="inner")
    cancel_merged = cancel_merged[cancel_merged["cancel_ts"] >= cancel_merged["sub_start"]]
    cancels_df = (
        cancel_merged.groupby("user_id", as_index=False)["cancel_ts"].min()
    )

    df = subs_df.merge(cancels_df, on="user_id", how="left")
    df["duration"] = (df["cancel_ts"].fillna(today) - df["sub_start"]).dt.days
    df["churn"] = df["cancel_ts"].notna().astype(int)
    df = df.merge(rev.reset_index(), on="user_id", how="left")
    df["avg_price"] = df["avg_price"].fillna(0)
    df = df[df["duration"] > 0]
    return df


def compute_payload(df: pd.DataFrame, user_id: int) -> dict[str, Any]:
    """
    Same branching as notebook `compute_user_metrics`:
      - not in fitted frame  -> no_subscription
      - avg_price == 0       -> no_payments
      - else                 -> Cox + conditioned remaining + LTV split
    """
    cycle_days = 45

    if df.empty:
        return {"status": "error", "message": "No subscription rows after filters."}

    X = df[["duration", "churn", "avg_price"]].copy()
    cph = CoxPHFitter(penalizer=2.0)
    cph.fit(X, duration_col="duration", event_col="churn")

    user_row = df[df["user_id"] == user_id]
    if len(user_row) == 0:
        return {"status": "no_subscription", "user_id": user_id}

    elapsed_days = int(user_row["duration"].values[0])
    price = float(user_row["avg_price"].values[0])

    if price == 0.0:
        return {
            "status": "no_payments",
            "user_id": user_id,
            "elapsed_days": elapsed_days,
            "cycle_days": cycle_days,
            "price_per_cycle": 0.0,
            "actual_ltv_usd": 0.0,
            "pltv_future_usd": 0.0,
            "total_ltv_usd": 0.0,
        }

    X_pred = user_row[["duration", "churn", "avg_price"]]
    sf = cph.predict_survival_function(X_pred)

    S_t = float(sf.loc[elapsed_days].values[0])
    future_sf = sf.loc[sf.index >= elapsed_days].copy()
    conditioned_sf = future_sf / S_t
    remaining_days = float(conditioned_sf.sum().values[0])

    actual_ltv = (elapsed_days / cycle_days) * price
    pltv = (remaining_days / cycle_days) * price
    total_ltv = actual_ltv + pltv

    return {
        "status": "ok",
        "user_id": user_id,
        "elapsed_days": elapsed_days,
        "expected_remaining_days": remaining_days,
        "price_per_cycle": round(price, 4),
        "cycle_days": cycle_days,
        "actual_ltv_usd": round(actual_ltv, 4),
        "pltv_future_usd": round(pltv, 4),
        "total_ltv_usd": round(total_ltv, 4),
    }


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--db", required=True, help="Path to papcorns.sqlite")
    p.add_argument("--user-id", type=int, required=True)
    args = p.parse_args()

    try:
        df = build_frame(args.db)
        out = compute_payload(df, args.user_id)
    except Exception as e:  # noqa: BLE001 — surface any failure to the API as JSON
        out = {"status": "error", "message": str(e)}

    sys.stdout.write(json.dumps(out))


if __name__ == "__main__":
    main()
