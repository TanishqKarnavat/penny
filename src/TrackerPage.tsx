import { useState } from "react";
import { Plane, ChevronRight, ArrowLeft, Pencil, ListPlus } from "lucide-react";
import type { Tracker, Expense, Data } from "./data";
import { summarize } from "./domain.mjs";
import "./trackers.css";

const money = (value: number) =>
  "₹" + (value / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const date = (d: string) =>
  new Date(d + "T12:00:00").toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const newest = (a: Expense, b: Expense) => b.date.localeCompare(a.date);

function Spending({ trip, total }: { trip: Tracker; total: number }) {
  const cap = trip.budget;
  return (
    <div className="trip-spend">
      <small>Total spent</small>
      <strong>{money(total)}</strong>
      {cap ? (
        <>
          <progress
            aria-label="Tracker budget used"
            className={total > cap ? "over" : ""}
            max={cap}
            value={Math.min(total, cap)}
          />
          <div>
            <b>
              {money(Math.abs(cap - total))} {total > cap ? "over" : "left"}
            </b>
            <span>Budget {money(cap)}</span>
          </div>
        </>
      ) : (
        <small>No budget set</small>
      )}
    </div>
  );
}

export function TrackerPage({
  data,
  active,
  select,
  edit,
  attach,
  busy,
}: {
  data: Data;
  active?: Tracker;
  select: (id: string) => void;
  edit: (type: string, item?: Expense | Tracker) => void;
  attach: (rows: Expense[]) => Promise<void>;
  busy: boolean;
}) {
  const [pick, setPick] = useState(false);
  const [query, search] = useState("");
  const [chosen, setChosen] = useState<string[]>([]);
  const [error, fail] = useState("");
  if (!active)
    return (
      <div className="trip-grid">
        {data.trackers.map((t) => {
          const items = data.expenses.filter((e) => e.tracker_id === t.id);
          return (
            <button
              className="card trip-card"
              key={t.id}
              onClick={() => select(t.id)}
            >
              <div className="trip-title">
                <Plane size={20} />
                <b>{t.name}</b>
                <ChevronRight size={18} />
              </div>
              <Spending
                trip={t}
                total={items.reduce((n, r) => n + r.amount, 0)}
              />
              <small>
                {items.length} {items.length === 1 ? "expense" : "expenses"} ·
                All dates
              </small>
            </button>
          );
        })}
        {!data.trackers.length && (
          <section className="card trip-start">
            <Plane size={32} />
            <h2>Plan your first tracker</h2>
            <p>
              Start with a name like “Weekend getaway”. You can add
              purchases from your history or record new ones here.
            </p>
            <button className="secondary" onClick={() => edit("tracker")}>
              Create your first tracker
            </button>
          </section>
        )}
      </div>
    );
  const rows = data.expenses
    .filter((e) => e.tracker_id === active.id)
    .sort(newest);
  const { total, breakdown } = summarize(rows, data.categories);
  const available = data.expenses.filter((e) => !e.tracker_id).sort(newest);
  const selected = available.filter((e) => chosen.includes(e.id));
  const list = pick
    ? available.filter((e) =>
        [e.title, e.date, date(e.date), e.note, e.payment]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase()),
      )
    : rows;
  function toggle() {
    setPick(!pick);
    search("");
    setChosen([]);
    fail("");
  }
  return (
    <div className="trip-detail">
      <div className="trip-actions">
        <button onClick={() => select("")}>
          <ArrowLeft size={16} />
          All trackers
        </button>
        <button onClick={() => edit("tracker", active)}>
          <Pencil size={15} />
          Edit tracker
        </button>
      </div>
      <section className="card trip-summary">
        <div>
          <Spending trip={active} total={total} />
          <small>
            {rows.length === 0
              ? "No expenses yet"
              : date(rows[rows.length - 1].date) +
                (rows[0].date !== rows[rows.length - 1].date
                  ? " – " + date(rows[0].date)
                  : "")}
          </small>
        </div>
        <div>
          <h3>By category</h3>
          {breakdown.length === 0 && (
            <p>Category totals appear here as you add expenses.</p>
          )}
          {breakdown.map((c: any) => (
            <div className="trip-share" key={c.id}>
              <span>{c.name}</span>
              <div className="progress">
                <i
                  style={{
                    width: (c.value / total) * 100 + "%",
                    background: c.color,
                  }}
                />
              </div>
              <b>{money(c.value)}</b>
            </div>
          ))}
        </div>
      </section>
      <section className="card">
        <div className="trip-actions">
          <h2>{pick ? "Choose expenses" : "Expenses (" + rows.length + ")"}</h2>
          <button className="secondary" disabled={busy} onClick={toggle}>
            {pick ? (
              "Cancel"
            ) : (
              <>
                <ListPlus size={18} />
                Add existing
              </>
            )}
          </button>
        </div>
        {pick && (
          <div className="trip-picker">
            <p>
              Choose purchases without a tracker. Their dates and monthly totals
              will stay the same.
            </p>
            <input
              type="search"
              placeholder="Search by name, date or note"
              aria-label="Find existing purchases"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            <button
              className="primary"
              disabled={!selected.length || busy}
              onClick={async () => {
                try {
                  await attach(selected);
                  toggle();
                } catch (e: any) {
                  fail(e.message);
                }
              }}
            >
              Add {selected.length} selected ·{" "}
              {money(selected.reduce((n, r) => n + r.amount, 0))}
            </button>
            {error && <p role="alert">{error}</p>}
          </div>
        )}
        <div className={pick ? "pick-list" : ""}>
          {list.map((e) => (
            <button
              disabled={busy}
              key={e.id}
              className="trip-row"
              aria-pressed={pick ? chosen.includes(e.id) : undefined}
              onClick={() =>
                pick
                  ? setChosen((ids) =>
                      ids.includes(e.id)
                        ? ids.filter((id) => id !== e.id)
                        : [...ids, e.id],
                    )
                  : edit("expense", e)
              }
            >
              {pick && (
                <span className="trip-check">
                  {chosen.includes(e.id) ? "✓" : ""}
                </span>
              )}
              <span>
                {e.title}
                <small>
                  {date(e.date)} ·{" "}
                  {data.categories.find((c) => c.id === e.category_id)?.name}
                </small>
              </span>
              <b>{money(e.amount)}</b>
              {!pick && <ChevronRight size={16} />}
            </button>
          ))}
        </div>
        {!list.length && (
          <div className="empty">
            {pick
              ? "No matching unassigned expenses."
              : "Use Add existing for past purchases or Add expense for a new one."}
          </div>
        )}
      </section>
    </div>
  );
}
