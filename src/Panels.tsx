import { useState, useEffect, useRef } from "react";
import { CalendarDays, Cloud, HardDrive, RefreshCw } from "lucide-react";
import { db, type Data } from "./data";
import { dayKey } from "./domain.mjs";
import type { useJournal } from "./useJournal";
import "./panels.css";

const fmt = (amount: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: amount % 100 ? 2 : 0,
  }).format(amount / 100);
const bytes = (value: number) =>
  value >= 1000000
    ? (value / 1e6).toFixed(2) + " MB"
    : value >= 1000
      ? (value / 1000).toFixed(1) + " KB"
      : value + " B";
const dateLabel = (date: string) =>
  new Date(date + "T12:00:00").toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

export function Heatmap({ data, month }: { data: Data; month: string }) {
  const [yearView, setYear] = useState(false);
  const [picked, choose] = useState("");
  const grid = useRef<HTMLDivElement>(null);
  const year = Number(month.slice(0, 4));
  const m = Number(month.slice(5)) - 1;
  const first = new Date(year, yearView ? 0 : m, 1);
  const offset = (first.getDay() + 6) % 7;
  const days: string[] = [];
  for (
    let d = new Date(first);
    d.getFullYear() === year && (yearView || d.getMonth() === m);
    d.setDate(d.getDate() + 1)
  ) {
    days.push(dayKey(d));
  }
  const totals = new Map<string, number>();
  for (const r of data.expenses)
    totals.set(r.date, (totals.get(r.date) ?? 0) + r.amount);
  const value = (date: string) => totals.get(date) ?? 0;
  const peak = days.reduce((a, b) => (value(b) > value(a) ? b : a), days[0]);
  const selected = days.includes(picked)
    ? picked
    : value(peak)
      ? peak
      : days.includes(dayKey())
        ? dayKey()
        : days[0];
  const amounts = data.expenses.filter((r) => r.date === selected);
  const level = (day: string) =>
    value(day) ? Math.ceil(4 * Math.sqrt(value(day) / value(peak))) : 0;
  const cols = Math.ceil((days.length + offset) / 7);
  useEffect(() => {
    if (yearView && grid.current) {
      const target = grid.current.querySelector<HTMLElement>(
        '[aria-pressed="true"]',
      );
      if (target)
        grid.current.scrollLeft =
          target.offsetLeft - grid.current.clientWidth / 2;
    }
  }, [yearView, month]);
  return (
    <section className="card heat">
      <div className="heat-head">
        <div>
          <h2>Spending heatmap</h2>
          <p>
            {days.filter((d) => value(d)).length} spending days ·{" "}
            {yearView
              ? year
              : first.toLocaleString("en-IN", {
                  month: "long",
                  year: "numeric",
                })}
          </p>
        </div>
        <div className="heat-switch">
          {["Month", "Year"].map((name, i) => (
            <button
              key={name}
              aria-pressed={yearView === !!i}
              onClick={() => {
                setYear(!!i);
                choose("");
              }}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      <div className={yearView ? "year-view" : "month-view"}>
        <div>
          <div className="heat-scroll" ref={grid}>
            {yearView && (
              <div
                className="heat-months"
                style={{ gridTemplateColumns: "repeat(" + cols + ",1fr)" }}
              >
                {Array.from({ length: 12 }, (_, i) => {
                  const start = new Date(year, i, 1);
                  const col =
                    Math.floor((days.indexOf(dayKey(start)) + offset) / 7) + 1;
                  return (
                    <span key={i} style={{ gridColumn: col }}>
                      {start.toLocaleString("en", { month: "short" })}
                    </span>
                  );
                })}
              </div>
            )}
            <div
              className="heat-grid"
              style={
                yearView
                  ? { gridTemplateColumns: "repeat(" + cols + ",1fr)" }
                  : undefined
              }
            >
              {!yearView &&
                ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => (
                  <span key={d}>{d}</span>
                ))}
              {Array.from({ length: offset }, (_, i) => (
                <i key={i} />
              ))}
              {days.map((date) => {
                const label = dateLabel(date) + " · " + fmt(value(date));
                return (
                  <button
                    key={date}
                    data-level={level(date)}
                    title={label}
                    aria-label={label}
                    aria-pressed={selected === date}
                    onClick={() => choose(date)}
                  >
                    {!yearView && Number(date.slice(-2))}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="heat-key">
            <span>Less</span>
            {[0, 1, 2, 3, 4].map((n) => (
              <i data-level={n} key={n} />
            ))}
            <span>More</span>
          </div>
        </div>
        <div className="day-detail" aria-live="polite">
          <div>
            <CalendarDays size={16} />
            {dateLabel(selected)}
            {selected === peak && value(peak) > 0 && <b>Peak day</b>}
          </div>
          <strong>{fmt(value(selected))}</strong>
          {!amounts.length ? (
            <p>No expenses recorded</p>
          ) : (
            <ul>
              {amounts.map((r) => (
                <li key={r.id}>
                  <span>
                    {r.title}
                    <small>
                      {
                        data.categories.find((c) => c.id === r.category_id)
                          ?.name
                      }
                    </small>
                  </span>
                  <b>{fmt(r.amount)}</b>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

type Tracker = ReturnType<typeof useJournal>;
export function Storage({
  tracker,
  data,
  live,
}: {
  tracker: Tracker;
  data: Data;
  live: boolean;
}) {
  const [size, setSize] = useState<number>();
  const [failed, setFailed] = useState(false);
  const [shell, setShell] = useState(false);
  const { state, issue, syncing } = tracker;
  useEffect(() => {
    if (!live || !db) return;
    let closed = false;
    if ("serviceWorker" in navigator)
      void navigator.serviceWorker.ready.then(() => {
        if (!closed) setShell(true);
      });
    if (!navigator.onLine) {
      setFailed(true);
      return;
    }
    void db.rpc("penny_database_bytes").then(({ data, error }) => {
      if (closed) return;
      setFailed(!!error || !data);
      if (data) setSize(Number(data));
    });
    return () => {
      closed = true;
    };
  }, [live, state.checked]);
  const local = new Blob([JSON.stringify(live ? state : data)]).size;
  return (
    <section className="storage-panel">
      <div className="storage-title">
        <h3>Storage & sync</h3>
        {live && (
          <button
            type="button"
            onClick={tracker.sync}
            disabled={syncing || !navigator.onLine}
          >
            <RefreshCw size={14} />
            {syncing ? "Checking…" : "Sync now"}
          </button>
        )}
      </div>
      {live && (
        <>
          <div className="usage">
            <Cloud size={17} />
            Supabase{" "}
            <strong>
              {size
                ? bytes(size) + " / 500 MB"
                : failed
                  ? "Unavailable"
                  : "Checking…"}
            </strong>
          </div>
          {size && (
            <>
              <progress
                max={500000000}
                value={size}
                aria-label="Database space used"
              />
              <small>
                {(size / 5e6).toFixed(1)}% used ·{" "}
                {bytes(Math.max(0, 500000000 - size))} free across this project
              </small>
            </>
          )}
        </>
      )}
      <div className="usage">
        <HardDrive size={17} />
        This device <strong>≈ {bytes(local)}</strong>
      </div>
      <small>
        Estimated record size · {data.expenses.length} expenses ·{" "}
        {data.categories.length} categories
      </small>
      {live ? (
        <>
          <p>
            {state.queue.length} pending ·{" "}
            {state.checked
              ? "Last checked " +
                new Date(state.checked).toLocaleString("en-IN", {
                  dateStyle: "medium",
                  timeStyle: "short",
                })
              : "Waiting for first sync"}
          </p>
          <small>
            {shell && state.checked
              ? "Offline access ready. "
              : "Open online first to prepare offline access. "}
            Keep this device’s site data until pending changes sync.
          </small>
          {issue && <p role="alert">{issue}</p>}
          {state.queue
            .filter((e) => e.problem)
            .map((edit) => {
              const same = state.queue.filter(
                (e) => e.id === edit.id && e.table === edit.table,
              );
              const row = same.at(-1)?.row;
              const other = state.cloud[edit.table].find(
                (r) => r.id === edit.id,
              );
              const describe = (r: typeof row) =>
                r
                  ? [
                      "title" in r ? r.title : "name" in r ? r.name : r.month,
                      "amount" in r ? fmt(r.amount) : "",
                      "budget" in r
                        ? r.budget
                          ? fmt(r.budget)
                          : "No budget"
                        : "",
                      "date" in r
                        ? (data.trackers.find((t) => t.id === r.tracker_id)
                            ?.name ?? "No tracker")
                        : "",
                      "date" in r ? r.date : "",
                      "note" in r ? r.note : "",
                      "category_id" in r
                        ? data.categories.find((c) => c.id === r.category_id)
                            ?.name
                        : "",
                      "payment" in r ? r.payment : "",
                      "next_date" in r ? r.next_date : "",
                    ]
                      .filter(Boolean)
                      .join(" · ")
                  : "No entry";
              return (
                <div className="sync-review" key={edit.key}>
                  <b>{edit.problem}</b>
                  <p>
                    This device · {describe(row)}
                    <br />
                    Cloud · {describe(other)}
                  </p>
                  <button
                    onClick={() => {
                      if (
                        window.confirm(
                          "Send this device’s version to the cloud, replacing the cloud version?",
                        )
                      )
                        void tracker.resolve(edit.key, true);
                    }}
                  >
                    Use this device
                  </button>
                  <button
                    onClick={() => {
                      if (
                        window.confirm(
                          "Discard pending changes for this entry on this device and keep the cloud version?",
                        )
                      )
                        void tracker.resolve(edit.key, false);
                    }}
                  >
                    Use cloud
                  </button>
                </div>
              );
            })}
        </>
      ) : (
        <small>Demo data stays in this browser.</small>
      )}
    </section>
  );
}
