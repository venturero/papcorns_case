"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Task8Payload } from "@/lib/task8-types";

type Task1Row = {
  country: string;
  total_revenue_usd: number;
};

type Task4Overall = {
  trial_users: number;
  converted_users: number;
  conversion_rate: number;
};

type Task4Channel = {
  acquisition_channel: string;
  trial_users: number;
  converted_users: number;
  conversion_rate: number;
};

type Task5Row = {
  country: string;
  median_subscription_duration_months: number;
};

type Task6Row = {
  country: string;
  avg_ltv_usd: number;
};

type Task8User = { id: number; name: string };

const TASK8_DEFAULT_USER_ID = 1001;

function Task8UserCombobox({
  users,
  value,
  onChange,
}: {
  users: Task8User[];
  value: number;
  onChange: (id: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlight, setHighlight] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selected = users.find((u) => u.id === value);
  const triggerLabel = selected
    ? `${selected.name} (#${selected.id})`
    : `User #${value}`;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.name.toLowerCase().includes(q) || String(u.id).includes(q),
    );
  }, [users, query]);

  useEffect(() => {
    if (!open) return;
    setHighlight(0);
    setQuery("");
    const id = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(id);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onDocMouseDown(e: MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDocMouseDown);
    return () => document.removeEventListener("mousedown", onDocMouseDown);
  }, [open]);

  useEffect(() => {
    setHighlight((h) =>
      filtered.length === 0 ? 0 : Math.min(h, filtered.length - 1),
    );
  }, [filtered]);

  function pick(id: number) {
    onChange(id);
    setOpen(false);
    setQuery("");
  }

  return (
    <div className="task8-combobox" ref={rootRef}>
      <button
        type="button"
        className="task8-combobox-trigger"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label="Select user for pLTV"
        onClick={() => setOpen((o) => !o)}
      >
        {triggerLabel}
      </button>
      {open ? (
        <div className="task8-combobox-panel" role="listbox">
          <input
            ref={inputRef}
            className="task8-combobox-input"
            type="search"
            placeholder="Search by name or ID…"
            value={query}
            aria-label="Filter users"
            onChange={(e) => {
              setQuery(e.target.value);
              setHighlight(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                setOpen(false);
                return;
              }
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setHighlight((h) =>
                  filtered.length === 0
                    ? 0
                    : Math.min(h + 1, filtered.length - 1),
                );
                return;
              }
              if (e.key === "ArrowUp") {
                e.preventDefault();
                setHighlight((h) => Math.max(h - 1, 0));
                return;
              }
              if (e.key === "Enter" && filtered.length > 0) {
                e.preventDefault();
                const row = filtered[highlight];
                if (row) pick(row.id);
              }
            }}
          />
          <ul className="task8-combobox-list">
            {filtered.map((u, i) => (
              <li key={u.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={u.id === value}
                  className={
                    i === highlight
                      ? "task8-combobox-option is-active"
                      : "task8-combobox-option"
                  }
                  onMouseEnter={() => setHighlight(i)}
                  onClick={() => pick(u.id)}
                >
                  {u.name} (#{u.id})
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function Task4Section({
  overall,
  byChannel,
}: {
  overall: Task4Overall | null;
  byChannel: Task4Channel[];
}) {
  if (!overall) return null;

  const pct = Math.min(100, Math.max(0, overall.conversion_rate * 100));
  const deg = (overall.conversion_rate * 360).toFixed(2);

  return (
    <section className="chart-card">
      <h2 className="chart-title">
        Task 4 — Trial → subscription conversion rate
      </h2>
      <div className="task4-split">
        <div className="task4-donut">
          <div
            className="task4-donut-ring"
            style={{
              background: `conic-gradient(#38bdf8 0deg ${deg}deg, rgba(255, 255, 255, 0.1) ${deg}deg 360deg)`,
            }}
          />
          <div className="task4-donut-center">
            <span className="task4-donut-label">Converted</span>
            <strong className="task4-donut-pct">{pct.toFixed(1)}%</strong>
            <span className="task4-donut-count">
              {overall.converted_users} / {overall.trial_users}
            </span>
          </div>
        </div>
        <div className="task4-bars simple-chart">
          {byChannel.map((row) => (
            <div className="bar-row" key={row.acquisition_channel}>
              <span className="bar-label">{row.acquisition_channel}</span>
              <div className="bar-track">
                <div
                  className="bar-fill"
                  style={{
                    width: `${row.conversion_rate * 100}%`,
                  }}
                />
              </div>
              <span className="bar-value">
                {(row.conversion_rate * 100).toFixed(1)}%
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function formatUsdTick(t: number): string {
  if (t <= 0.005) return "$0";
  if (t >= 100) return `$${Math.round(t)}`;
  return `$${t.toFixed(1)}`;
}

function Task1RevenueBars({ rows }: { rows: Task1Row[] }) {
  const maxValue = useMemo(
    () => Math.max(...rows.map((row) => row.total_revenue_usd), 1),
    [rows],
  );

  const sortedRows = useMemo(
    () => [...rows].sort((a, b) => b.total_revenue_usd - a.total_revenue_usd),
    [rows],
  );

  const xTicks = useMemo(() => {
    const n = 5;
    return Array.from({ length: n }, (_, i) => (maxValue * i) / (n - 1));
  }, [maxValue]);

  if (sortedRows.length === 0) return null;

  return (
    <div
      className="task7-hbar-chart"
      aria-label="Total subscription revenue by country in USD"
    >
      <div className="task7-hbar-rows">
        {sortedRows.map((row) => (
          <div className="task7-hbar-row" key={row.country}>
            <span className="task7-hbar-country">{row.country}</span>
            <div className="task7-hbar-track-wrap">
              <div
                className="task7-hbar-track"
                title={`${row.country}: $${row.total_revenue_usd.toFixed(2)} USD`}
              >
                <div
                  className="task7-hbar-fill"
                  style={{
                    width: `${(row.total_revenue_usd / maxValue) * 100}%`,
                  }}
                />
              </div>
            </div>
            <span className="task7-hbar-value">
              ${row.total_revenue_usd.toLocaleString(undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </span>
          </div>
        ))}
      </div>
      <div className="task7-hbar-xaxis-row" aria-hidden>
        <span className="task7-hbar-xaxis-spacer" />
        <div className="task7-hbar-x-axis">
          {xTicks.map((t, i) => (
            <span key={i}>{formatUsdTick(t)}</span>
          ))}
        </div>
        <span className="task7-hbar-xaxis-spacer" />
      </div>
    </div>
  );
}

function Task5BarChart({ rows }: { rows: Task5Row[] }) {
  const maxValue = useMemo(
    () =>
      Math.max(
        ...rows.map((row) => row.median_subscription_duration_months),
        1,
      ),
    [rows],
  );

  const sortedRows = useMemo(
    () =>
      [...rows].sort(
        (a, b) =>
          b.median_subscription_duration_months -
          a.median_subscription_duration_months,
      ),
    [rows],
  );

  const xTicks = useMemo(() => {
    const n = 5;
    return Array.from({ length: n }, (_, i) => (maxValue * i) / (n - 1));
  }, [maxValue]);

  if (sortedRows.length === 0) return null;

  return (
    <div
      className="task7-hbar-chart"
      aria-label="Median subscription duration by country in months"
    >
      <div className="task7-hbar-rows">
        {sortedRows.map((row) => (
          <div className="task7-hbar-row" key={row.country}>
            <span className="task7-hbar-country">{row.country}</span>
            <div className="task7-hbar-track-wrap">
              <div
                className="task7-hbar-track"
                title={`${row.country}: ${row.median_subscription_duration_months.toFixed(1)} months`}
              >
                <div
                  className="task7-hbar-fill"
                  style={{
                    width: `${(row.median_subscription_duration_months / maxValue) * 100}%`,
                  }}
                />
              </div>
            </div>
            <span className="task7-hbar-value">
              {row.median_subscription_duration_months.toFixed(1)} mo
            </span>
          </div>
        ))}
      </div>
      <div className="task7-hbar-xaxis-row" aria-hidden>
        <span className="task7-hbar-xaxis-spacer" />
        <div className="task7-hbar-x-axis">
          {xTicks.map((t, i) => (
            <span key={i}>
              {t <= 0.001 ? "0" : `${t.toFixed(1)}`}
            </span>
          ))}
        </div>
        <span className="task7-hbar-xaxis-spacer" />
      </div>
    </div>
  );
}

function Task6BarChart({ rows }: { rows: Task6Row[] }) {
  const maxValue = useMemo(
    () => Math.max(...rows.map((row) => row.avg_ltv_usd), 1),
    [rows],
  );

  const sortedRows = useMemo(
    () => [...rows].sort((a, b) => b.avg_ltv_usd - a.avg_ltv_usd),
    [rows],
  );

  const xTicks = useMemo(() => {
    const n = 5;
    return Array.from({ length: n }, (_, i) => (maxValue * i) / (n - 1));
  }, [maxValue]);

  if (sortedRows.length === 0) return null;

  return (
    <div
      className="task7-hbar-chart"
      aria-label="Average LTV by country in USD"
    >
      <div className="task7-hbar-rows">
        {sortedRows.map((row) => (
          <div className="task7-hbar-row" key={row.country}>
            <span className="task7-hbar-country">{row.country}</span>
            <div className="task7-hbar-track-wrap">
              <div
                className="task7-hbar-track"
                title={`${row.country}: $${row.avg_ltv_usd.toFixed(2)} USD`}
              >
                <div
                  className="task7-hbar-fill"
                  style={{
                    width: `${(row.avg_ltv_usd / maxValue) * 100}%`,
                  }}
                />
              </div>
            </div>
            <span className="task7-hbar-value">
              ${row.avg_ltv_usd.toFixed(2)}
            </span>
          </div>
        ))}
      </div>
      <div className="task7-hbar-xaxis-row" aria-hidden>
        <span className="task7-hbar-xaxis-spacer" />
        <div className="task7-hbar-x-axis">
          {xTicks.map((t, i) => (
            <span key={i}>{formatUsdTick(t)}</span>
          ))}
        </div>
        <span className="task7-hbar-xaxis-spacer" />
      </div>
    </div>
  );
}

export default function HomePage() {
  const [task1Rows, setTask1Rows] = useState<Task1Row[]>([]);
  const [task2InstagramTrials, setTask2InstagramTrials] = useState<
    number | null
  >(null);
  const [task4Overall, setTask4Overall] = useState<Task4Overall | null>(null);
  const [task4ByChannel, setTask4ByChannel] = useState<Task4Channel[]>([]);
  const [task5Rows, setTask5Rows] = useState<Task5Row[]>([]);
  const [task6Rows, setTask6Rows] = useState<Task6Row[]>([]);
  const [task8UserId, setTask8UserId] = useState(TASK8_DEFAULT_USER_ID);
  const [task8Users, setTask8Users] = useState<Task8User[]>([]);
  /** `undefined` = in-flight; `null` = network/parse failure; else API payload. */
  const [task8Payload, setTask8Payload] = useState<
    Task8Payload | null | undefined
  >(undefined);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const [t1, t2, t4, t5, t6, users] = await Promise.all([
        fetch("/api/task-1-subscription-revenue-by-country").then((r) =>
          r.json(),
        ),
        fetch("/api/task-2-instagram-trials").then((r) => r.json()),
        fetch("/api/task-4-conversion").then((r) => r.json()),
        fetch("/api/task-5-median-duration").then((r) => r.json()),
        fetch("/api/task-6-avg-ltv").then((r) => r.json()),
        fetch("/api/users").then((r) => r.json()),
      ]);

      if (cancelled) return;

      setTask1Rows((t1.rows ?? []) as Task1Row[]);
      setTask2InstagramTrials(
        typeof t2.instagram_trial_count === "number"
          ? t2.instagram_trial_count
          : null,
      );
      setTask4Overall((t4.overall ?? null) as Task4Overall | null);
      setTask4ByChannel((t4.byChannel ?? []) as Task4Channel[]);
      setTask5Rows((t5.rows ?? []) as Task5Row[]);
      setTask6Rows((t6.rows ?? []) as Task6Row[]);
      setTask8Users((users.rows ?? []) as Task8User[]);
    }

    load().catch(() => {
      /* fetch errors surface as empty sections */
    });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setTask8Payload(undefined);
    const q = new URLSearchParams({ userId: String(task8UserId) });

    fetch(`/api/task-8-pltv?${q}`)
      .then((r) => r.json())
      .then((t8: Task8Payload) => {
        if (!cancelled) {
          setTask8Payload(
            t8 && typeof t8 === "object" && "status" in t8 ? t8 : null,
          );
        }
      })
      .catch(() => {
        if (!cancelled) setTask8Payload(null);
      });

    return () => {
      cancelled = true;
    };
  }, [task8UserId]);

  return (
    <main className="dashboard-main">
      <h1>Papcorns Dashboard</h1>
      <p className="subtitle">
        Tasks 1, 2, 4–6, and 8 from the assessment, laid out in a responsive grid.
      </p>

      <div className="dashboard-grid dashboard-grid--desktop">
        <section
          className="chart-card chart-card--fill"
          style={{ gridColumn: 1, gridRow: 1, minWidth: 0 }}
        >
          <h2 className="chart-title">
            Task 1 — Total subscription revenue (USD) by country
          </h2>
          <Task1RevenueBars rows={task1Rows} />
        </section>

        <section
          className="chart-card chart-card--fill"
          style={{ gridColumn: 2, gridRow: 1, minWidth: 0 }}
        >
          <h2 className="chart-title">
            Task 2 — Total number of trials for users acquired via Instagram:
          </h2>
          <p className="task2-kpi" aria-live="polite">
            {task2InstagramTrials === null ? (
              <span className="subtitle" style={{ margin: 0 }}>
                —
              </span>
            ) : (
              <span className="task2-kpi-value">{task2InstagramTrials}</span>
            )}
          </p>
        </section>

        <div
          style={{
            gridColumn: "1 / 3",
            gridRow: 2,
            minWidth: 0,
          }}
        >
          <Task4Section overall={task4Overall} byChannel={task4ByChannel} />
        </div>

        <section
          className="chart-card chart-card--fill"
          style={{ gridColumn: 1, gridRow: 3, minWidth: 0 }}
        >
          <h2 className="chart-title">
            Task 5 — Median subscription duration (months) by country
          </h2>
          <Task5BarChart rows={task5Rows} />
        </section>

        <section
          className="chart-card chart-card--fill"
          style={{ gridColumn: 2, gridRow: 3, minWidth: 0 }}
        >
          <h2 className="chart-title">
            Task 6 — Average LTV (USD) by country
          </h2>
          <Task6BarChart rows={task6Rows} />
        </section>

        <section
          className="chart-card chart-card--sidebar"
          style={{ gridColumn: 3, gridRow: "1 / 4", minWidth: 0 }}
        >
          <h2 className="chart-title">
            Task 8 — pLTV (Cox model + conditioned survival)
          </h2>
          {/*
            Matches submission.ipynb Task 8: CoxPHFitter on subscription tenure
            (days). Cancel on/after first start (Task 5–style); **active** tenure
            censored at **today**, not max event time. avg_price from
            subscription_started + subscription_renewed only. Conditioned survival
            → 45-day cycle × price.
          */}
          <div className="task8-user-row">
            <span className="task8-user-label">Target user</span>
            <Task8UserCombobox
              users={task8Users}
              value={task8UserId}
              onChange={setTask8UserId}
            />
          </div>
          {task8Payload === undefined ? (
            <p className="subtitle" style={{ margin: 0 }}>
              Loading…
            </p>
          ) : task8Payload === null ? (
            <p className="subtitle" style={{ margin: 0 }}>
              Could not load Task 8 (network error or unexpected response).
            </p>
          ) : task8Payload.status === "ok" ? (
            <div className="kpi-grid">
              <div className="kpi-cell">
                <div className="kpi-label">Total LTV est. (USD)</div>
                <div className="kpi-value">
                  ${task8Payload.total_ltv_usd.toFixed(2)}
                </div>
              </div>
              <div className="kpi-cell">
                <div className="kpi-label">Actual to date (USD)</div>
                <div className="kpi-value">
                  ${task8Payload.actual_ltv_usd.toFixed(2)}
                </div>
              </div>
              <div className="kpi-cell">
                <div className="kpi-label">pLTV future (USD)</div>
                <div className="kpi-value">
                  ${task8Payload.pltv_future_usd.toFixed(2)}
                </div>
              </div>
              <div className="kpi-cell">
                <div className="kpi-label">Elapsed days</div>
                <div className="kpi-value">{task8Payload.elapsed_days}</div>
              </div>
              <div className="kpi-cell">
                <div className="kpi-label">E[remaining days]</div>
                <div className="kpi-value">
                  {task8Payload.expected_remaining_days.toFixed(1)}
                </div>
              </div>
              <div className="kpi-cell">
                <div className="kpi-label">Mean payment / cycle</div>
                <div className="kpi-value">
                  ${task8Payload.price_per_cycle.toFixed(2)}
                </div>
              </div>
              <div className="kpi-cell">
                <div className="kpi-label">Cycle length (days)</div>
                <div className="kpi-value">{task8Payload.cycle_days}</div>
              </div>
            </div>
          ) : task8Payload.status === "no_subscription" ? (
            <p className="subtitle" style={{ margin: 0 }}>
              This user has not started a subscription yet (or has no qualifying
              tenure row after filters), so pLTV cannot be estimated.
            </p>
          ) : task8Payload.status === "no_payments" ? (
            <div className="kpi-grid">
              <p
                className="subtitle"
                style={{ margin: 0, gridColumn: "1 / -1" }}
              >
                This user has no recorded payments yet, so pLTV is assumed to be
                $0 (notebook branch).
              </p>
              <div className="kpi-cell">
                <div className="kpi-label">Elapsed days</div>
                <div className="kpi-value">{task8Payload.elapsed_days}</div>
              </div>
              <div className="kpi-cell">
                <div className="kpi-label">Actual (USD)</div>
                <div className="kpi-value">
                  ${task8Payload.actual_ltv_usd.toFixed(2)}
                </div>
              </div>
              <div className="kpi-cell">
                <div className="kpi-label">pLTV future (USD)</div>
                <div className="kpi-value">
                  ${task8Payload.pltv_future_usd.toFixed(2)}
                </div>
              </div>
            </div>
          ) : (
            <p className="subtitle" style={{ margin: 0 }}>
              {task8Payload.message} Set{" "}
              <code style={{ fontSize: "0.9em" }}>PYTHON</code> if{" "}
              <code style={{ fontSize: "0.9em" }}>python</code> is not on PATH,
              and install notebook deps (
              <code style={{ fontSize: "0.9em" }}>pandas</code>,{" "}
              <code style={{ fontSize: "0.9em" }}>numpy</code>,{" "}
              <code style={{ fontSize: "0.9em" }}>lifelines</code>
              ).
            </p>
          )}
        </section>

      </div>
    </main>
  );
}
