/** JSON body from GET /api/task-8-pltv (Bonus Task 8 / submission.ipynb). */
export type Task8Payload =
  | {
      status: "ok";
      user_id: number;
      elapsed_days: number;
      expected_remaining_days: number;
      price_per_cycle: number;
      cycle_days: number;
      actual_ltv_usd: number;
      pltv_future_usd: number;
      total_ltv_usd: number;
    }
  | { status: "no_subscription"; user_id: number }
  | {
      status: "no_payments";
      user_id: number;
      elapsed_days: number;
      cycle_days: number;
      price_per_cycle: number;
      actual_ltv_usd: number;
      pltv_future_usd: number;
      total_ltv_usd: number;
    }
  | { status: "error"; message: string };
