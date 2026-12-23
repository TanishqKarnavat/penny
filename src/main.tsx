import React, { useState, useEffect, useMemo, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Utensils,
  ShoppingBag,
  Car,
  House,
  Clapperboard,
  HeartPulse,
  Plane,
  Shapes,
  Coffee,
  GraduationCap,
  Gift,
  Dumbbell,
  Wifi,
  PawPrint,
  BookOpen,
  Music,
  LayoutDashboard,
  ArrowLeftRight,
  ChartNoAxesCombined,
  Repeat2,
  Sprout,
  Download,
  Settings2,
  FlaskConical,
  Cloud as CloudCheck,
  CloudOff,
  Plus,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Wallet,
  Pencil,
  ChartPie,
  TrendingDown,
  TrendingUp,
  Sparkles,
  Search,
  ReceiptText,
  MoreHorizontal,
  Check,
  X,
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
} from "recharts";
import {
  db,
  defaults,
  colors,
  demoData,
  type Data,
  type Expense,
  type Category,
  type Recurring,
} from "./data";
import {
  dayKey,
  moneyToPaise,
  monthRows,
  summarize,
  csvCell,
} from "./domain.mjs";
import "./style.css";
import "./theme.css";
import { ThemeToggle } from "./theme";
import { Login, PasswordSettings } from "./auth";
import { useJournal } from "./useJournal";
import { Heatmap, Storage } from "./Panels";

if ((import.meta as any).env.PROD && "serviceWorker" in navigator) {
  void navigator.serviceWorker
    .register("/sw.js")
    .catch(() => console.warn("Offline app shell unavailable"));
}
const offlineKey = "penny-last-account";
function readOffline() {
  const id = localStorage.getItem(offlineKey);
  return !navigator.onLine && id ? { user: { id }, offline: true } : null;
}
const Icons = {
  Utensils,
  ShoppingBag,
  Car,
  House,
  Clapperboard,
  HeartPulse,
  Plane,
  Shapes,
  Coffee,
  GraduationCap,
  Gift,
  Dumbbell,
  Wifi,
  PawPrint,
  BookOpen,
  Music,
  LayoutDashboard,
  ArrowLeftRight,
  ChartNoAxesCombined,
  Repeat2,
  Sprout,
  Download,
  Settings2,
  FlaskConical,
  CloudCheck,
  CloudOff,
  Plus,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Wallet,
  Pencil,
  ChartPie,
  TrendingDown,
  TrendingUp,
  Sparkles,
  Search,
  ReceiptText,
  MoreHorizontal,
  Check,
  X,
};
const fmt = (v: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(v / 100);
const niceMonth = (m: string) =>
  new Date(m + "-01T12:00:00").toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });
const icons = [
  "Utensils",
  "ShoppingBag",
  "Car",
  "House",
  "Clapperboard",
  "HeartPulse",
  "Plane",
  "Shapes",
  "Coffee",
  "GraduationCap",
  "Gift",
  "Dumbbell",
  "Wifi",
  "PawPrint",
  "BookOpen",
  "Music",
];
function Icon({
  name,
  size = 20,
  ...rest
}: {
  name: string;
  size?: number;
  [key: string]: any;
}) {
  const C = (Icons as any)[name] || Icons.Shapes;
  return <C size={size} strokeWidth={1.8} {...rest} />;
}
import { TrackerPage, ExpenseLine, TrackerTotals } from "./TrackerPage";
const empty: Data = {
  trackers: [],
  categories: [],
  expenses: [],
  budgets: [],
  recurring: [],
};
export function App() {
  const [session, setSession] = useState<any>(readOffline),
    [authReady, setAuthReady] = useState(!db || !!session),
    [demo, setDemo] = useState(!db),
    [sample, setData] = useState<Data>(empty),
    [selected, setSelected] = useState(""),
    [page, setPage] = useState("Overview"),
    [month, setMonth] = useState(dayKey().slice(0, 7)),
    [modal, setModal] = useState<{ type: string; item?: any } | null>(null),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [sampleLoading, setLoading] = useState(true),
    [online, setOnline] = useState(navigator.onLine),
    [search, setSearch] = useState(""),
    [filter, setFilter] = useState("all"),
    [allTime, setAllTime] = useState(false);
  const uid = session?.user.id;
  const live = !!db && !demo && !!uid;
  const tracker = useJournal(live ? uid : undefined);
  const data = demo ? sample : tracker.data;
  const activeTrip =
    page === "Trackers"
      ? data.trackers.find((t) => t.id === selected)
      : undefined;
  async function attach(items: Expense[]) {
    if (!activeTrip) return;
    setBusy(true);
    try {
      if (live) await tracker.attach(items, activeTrip.id);
      else
        setData((prev) => ({
          ...prev,
          expenses: prev.expenses.map((r) =>
            items.some((i) => i.id === r.id)
              ? { ...r, tracker_id: activeTrip.id }
              : r,
          ),
        }));
      setNotice("Added to " + activeTrip.name);
    } finally {
      setBusy(false);
    }
  }
  const loading = demo ? sampleLoading : !tracker.state.checked;
  const pending = tracker.state.queue.length;
  const review = tracker.state.queue.some((e) => e.problem);
  const syncStatus = review
    ? "Review changes"
    : pending
      ? pending + " pending"
      : !online
        ? "Offline"
        : tracker.issue
          ? "Sync paused"
          : tracker.syncing
            ? "Syncing…"
            : !tracker.state.checked
              ? "Connecting…"
              : "Synced " +
                new Date(tracker.state.checked).toLocaleTimeString("en-IN", {
                  hour: "2-digit",
                  minute: "2-digit",
                });
  useEffect(() => {
    if (!db) return;
    const {
      data: { subscription },
    } = db.auth.onAuthStateChange((event, s) => {
      if (s) localStorage.setItem(offlineKey, s.user.id);
      else if (event === "SIGNED_OUT") localStorage.removeItem(offlineKey);
      setSession(s ?? readOffline());
      setAuthReady(true);
    });
    const reconnect = () => {
      void db!.auth.getSession().then(({ data }) => {
        if (data.session) setSession(data.session);
        else setSession((prev: any) => (prev?.offline ? null : prev));
      });
    };
    window.addEventListener("online", reconnect);
    return () => {
      subscription.unsubscribe();
      window.removeEventListener("online", reconnect);
    };
  }, []);
  useEffect(() => {
    if (!demo) {
      setData(empty);
      setError("");
      setModal(null);
    }
  }, [uid, demo]);
  useEffect(() => {
    const on = () => setOnline(navigator.onLine);
    window.addEventListener("online", on);
    window.addEventListener("offline", on);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", on);
    };
  }, []);
  useEffect(() => {
    if (!demo) return;
    try {
      setData({
        trackers: [],
        ...(JSON.parse(localStorage.getItem("penny-demo-v1") || "null") ||
          demoData()),
      });
    } catch {
      setData(demoData());
    }
    setLoading(false);
  }, [demo]);
  useEffect(() => {
    if (demo && !loading) {
      try {
        localStorage.setItem("penny-demo-v1", JSON.stringify(data));
      } catch {
        setError(
          "Browser storage is full. Export your demo data before closing.",
        );
      }
    }
  }, [data, demo, loading]);
  useEffect(() => {
    if (notice) {
      const t = setTimeout(() => setNotice(""), 4500);
      return () => clearTimeout(t);
    }
  }, [notice]);
  async function save(table: keyof Data, record: any, remove = false) {
    setBusy(true);
    setError("");
    try {
      if (live) {
        const original = modal?.item ?? null;
        await tracker.save(table, record, remove, original);
      } else {
        setData((prev) => ({
          ...prev,
          [table]: remove
            ? prev[table].filter((r: any) => r.id !== record.id)
            : [...prev[table].filter((r: any) => r.id !== record.id), record],
        }));
      }
      if (table === "trackers") setSelected(remove ? "" : record.id);
      setModal(null);
      setNotice(
        remove && table === "expenses"
          ? live && !online
            ? "Deleted offline · sync pending"
            : "Expense deleted"
          : live
            ? online
              ? "Saved on this device"
              : "Saved offline · sync pending"
            : remove
              ? "Deleted successfully"
              : "Saved successfully",
      );
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  const rows = useMemo(
    () => monthRows(data.expenses, month) as Expense[],
    [data.expenses, month],
  );
  const { total, breakdown } = summarize(rows, data.categories);
  const prevMonth = dayKey(
    new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 2, 1),
  ).slice(0, 7);
  const prevTotal = summarize(
    monthRows(data.expenses, prevMonth),
    data.categories,
  ).total;
  const budget = data.budgets.find((b) => b.month === month);
  const top = breakdown[0];
  const days = new Date(
    Number(month.slice(0, 4)),
    Number(month.slice(5, 7)),
    0,
  ).getDate();
  const daily = Array.from({ length: days }, (_, i) => ({
    day: i + 1,
    amount: rows
      .filter((r) => Number(r.date.slice(-2)) === i + 1)
      .reduce((s, r) => s + r.amount / 100, 0),
  }));
  const yearly = Array.from({ length: 12 }, (_, i) => {
    const m = month.slice(0, 4) + "-" + String(i + 1).padStart(2, "0");
    return {
      month: new Date(m + "-01").toLocaleString("en", { month: "short" }),
      amount:
        summarize(monthRows(data.expenses, m), data.categories).total / 100,
    };
  });
  const visible = (allTime && page === "Transactions" ? data.expenses : rows)
    .filter(
      (r) =>
        page !== "Transactions" ||
        ((filter === "all" || r.category_id === filter) &&
          `${r.title} ${r.note} ${r.payment} ${data.trackers.find((t) => t.id === r.tracker_id)?.name ?? ""}`
            .toLowerCase()
            .includes(search.toLowerCase())),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  function exportCSV() {
    const out = [
      [
        "Date",
        "Description",
        "Category",
        "Amount (INR)",
        "Payment",
        "Notes",
        "Tracker",
      ],
      ...data.expenses
        .slice()
        .sort((a, b) => b.date.localeCompare(a.date))
        .map((r) => [
          r.date,
          r.title,
          data.categories.find((c) => c.id === r.category_id)?.name ||
            "Uncategorized",
          (r.amount / 100).toFixed(2),
          r.payment,
          r.note,
          data.trackers.find((t) => t.id === r.tracker_id)?.name || "",
        ]),
    ]
      .map((row) => row.map(csvCell).join(","))
      .join("\r\n");
    const url = URL.createObjectURL(
      new Blob(["\uFEFF" + out], { type: "text/csv;charset=utf-8;" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "penny-all-expenses-" + dayKey() + ".csv";
    a.click();
    URL.revokeObjectURL(url);
  }
  function shiftMonth(n: number) {
    setMonth(
      dayKey(
        new Date(
          Number(month.slice(0, 4)),
          Number(month.slice(5, 7)) - 1 + n,
          1,
        ),
      ).slice(0, 7),
    );
  }
  if (!authReady)
    return (
      <div className="auth">
        <span className="brand">
          penny<span>✳</span>
        </span>
        <p>Opening your spending journal…</p>
      </div>
    );
  if (db && !session && !demo) return <Login onDemo={() => setDemo(true)} />;
  return (
    <div className="shell">
      <aside className="sidebar">
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            setPage("Overview");
          }}
        >
          penny<span>✳</span>
        </a>
        <div className="workspace">
          <span className="avatar">T</span>
          <div>
            Personal space<small>Your money, your clarity</small>
          </div>
        </div>
        <p className="nav-label">YOUR WORKSPACE</p>
        <nav>
          {[
            "Overview",
            "Transactions",
            "Insights",
            "Trackers",
            "Categories",
            "Recurring",
          ].map((p, i) => (
            <button
              className={page === p ? "active" : ""}
              key={p}
              onClick={() => {
                setPage(p);
                setSearch("");
                setFilter("all");
              }}
            >
              <Icon
                name={
                  [
                    "LayoutDashboard",
                    "ArrowLeftRight",
                    "ChartNoAxesCombined",
                    "Plane",
                    "Shapes",
                    "Repeat2",
                  ][i]
                }
              />
              {p}
              {p === "Overview" && <span className="nav-dot" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="calm">
            <Icon name="Sprout" size={28} />
            <h3>
              Small habits.
              <br />A clearer picture.
            </h3>
            <p>A little awareness goes a long way.</p>
          </div>
          <button className="export" onClick={exportCSV}>
            <Icon name="Download" />
            Export all expenses
          </button>
          <button
            className="profile"
            onClick={() => setModal({ type: "account" })}
          >
            <span className="avatar">
              {demo ? "D" : (session?.user.email?.[0] || "P").toUpperCase()}
            </span>
            <div>
              {demo ? "Demo workspace" : "My account"}
              <small>
                {demo ? "Explore at your own pace" : "Storage & sync"}
              </small>
            </div>
            <Icon name="Settings2" size={18} />
          </button>
        </div>
      </aside>
      <main>
        <header className="topbar">
          <span>
            <span className="breadcrumb">My workspace</span>
            <span className="slash">/</span>
            {page}
          </span>
          <div className="topbar-actions">
            <button
              className="sync"
              aria-label="Account and sync status"
              onClick={() => setModal({ type: "account" })}
            >
              <Icon
                name={
                  demo ? "FlaskConical" : online ? "CloudCheck" : "CloudOff"
                }
                size={17}
              />
              <span>{demo ? "Demo · this browser only" : syncStatus}</span>
            </button>
            <ThemeToggle />
          </div>
        </header>
        <div className="content">
          {demo && (
            <div className="demo-banner">
              <span>
                <strong>Sample workspace.</strong> Explore with example
                expenses. These are not your real finances.
              </span>
              {db ? (
                <button
                  onClick={() => {
                    setDemo(false);
                    setData(empty);
                  }}
                >
                  Sign in to sync
                </button>
              ) : (
                <span>Cloud connection pending</span>
              )}
            </div>
          )}
          <section
            className={
              ["Insights", "Trackers"].includes(page)
                ? "heading insights-heading"
                : "heading"
            }
          >
            <div>
              <p className="eyebrow">MAKE ROOM FOR WHAT MATTERS</p>
              <h1>
                {page === "Trackers"
                  ? (activeTrip?.name ?? "Trackers")
                  : page === "Overview"
                    ? "Your spending, understood."
                    : page === "Insights"
                      ? "A little perspective."
                      : page === "Transactions"
                        ? "Every little expense."
                        : page === "Categories"
                          ? "Everything in its place."
                          : "The regular things."}
              </h1>
              <p className="subtitle">
                {page === "Trackers"
                  ? "Group expenses for a trip or project. Each purchase still counts once in your monthly spending."
                  : page === "Overview"
                    ? "A clear picture of where your money goes."
                    : page === "Insights"
                      ? "Spot patterns. Find balance. Make intentional choices."
                      : page === "Categories"
                        ? "Make your categories feel like you."
                        : page === "Recurring"
                          ? "Monthly payments, remembered for you."
                          : "Your spending story, one entry at a time."}
              </p>
            </div>
            <button
              className="primary"
              disabled={loading}
              onClick={() =>
                setModal({
                  type:
                    page === "Trackers" && !activeTrip ? "tracker" : "expense",
                })
              }
            >
              <Icon name="Plus" size={19} />
              {page === "Trackers" && !activeTrip
                ? "New tracker"
                : "Add expense"}
            </button>
          </section>
          {error && (
            <div className="error" role="alert">
              {error}
              <button aria-label="Dismiss error" onClick={() => setError("")}>
                ×
              </button>
            </div>
          )}
          {live && (review || tracker.issue || (!online && loading)) && (
            <div className="sync-warning" role="status">
              {review
                ? "A change needs review. Both versions are saved separately."
                : tracker.issue ||
                  "Reconnect to download your history for the first time."}
              <button onClick={() => setModal({ type: "account" })}>
                Storage & sync
              </button>
            </div>
          )}
          {notice && (
            <div className="toast" role="status">
              <Icon name="Check" size={18} />
              {notice}
            </div>
          )}
          {["Overview", "Insights", "Transactions"].includes(page) && (
            <div className="period">
              <div className="month-switch">
                <button
                  aria-label="Previous month"
                  onClick={() => shiftMonth(-1)}
                >
                  <Icon name="ChevronLeft" size={18} />
                </button>
                <label>
                  <Icon name="CalendarDays" size={17} />
                  <input
                    aria-label="Selected month"
                    type="month"
                    value={month}
                    onChange={(e) => e.target.value && setMonth(e.target.value)}
                  />
                </label>
                <button aria-label="Next month" onClick={() => shiftMonth(1)}>
                  <Icon name="ChevronRight" size={18} />
                </button>
              </div>
              <span className="period-note">{niceMonth(month)} overview</span>
            </div>
          )}
          {loading ? (
            <div className="empty">Loading your spending…</div>
          ) : (
            <>
              {page === "Trackers" && (
                <TrackerPage
                  key={activeTrip?.id ?? "list"}
                  data={data}
                  active={activeTrip}
                  select={setSelected}
                  edit={(type, item) => setModal({ type, item })}
                  attach={attach}
                  busy={busy}
                />
              )}
              {page === "Insights" && <Heatmap month={month} data={data} />}
              {["Overview", "Insights"].includes(page) && (
                <>
                  <section className="stats">
                    <article className="stat total">
                      <div className="stat-label">
                        Total spent <Icon name="Wallet" />
                      </div>
                      <strong>{fmt(total)}</strong>
                      <span>
                        {prevTotal
                          ? `${Math.abs(((total - prevTotal) / prevTotal) * 100).toFixed(1)}% ${total <= prevTotal ? "less" : "more"} than last month`
                          : "Your spending this month"}
                        <Icon
                          name={
                            total <= prevTotal ? "TrendingDown" : "TrendingUp"
                          }
                          size={16}
                        />
                      </span>
                      <div className="stat-decoration" />
                    </article>
                    <article className="stat">
                      <div className="stat-label">
                        Monthly budget
                        <button
                          aria-label="Edit monthly budget"
                          onClick={() =>
                            setModal({ type: "budget", item: budget })
                          }
                        >
                          <Icon name="Pencil" size={17} />
                        </button>
                      </div>
                      <strong>
                        {budget
                          ? fmt(Math.max(0, budget.amount - total))
                          : "Set a budget"}
                      </strong>
                      <span>
                        {budget
                          ? total > budget.amount
                            ? `${fmt(total - budget.amount)} over budget`
                            : `left of ${fmt(budget.amount)}`
                          : "A little structure for your spending"}
                      </span>
                      <div className="progress">
                        <i
                          style={{
                            width: budget
                              ? Math.min((total / budget.amount) * 100, 100) +
                                "%"
                              : "0%",
                            background:
                              budget && total > budget.amount
                                ? "#c36e59"
                                : undefined,
                          }}
                        />
                      </div>
                    </article>
                    <article className="stat">
                      <div className="stat-label">
                        Top category
                        <Icon name="ChartPie" />
                      </div>
                      <strong className="category-stat">
                        {top?.name || "No spending yet"}
                      </strong>
                      <span>
                        {top
                          ? `${fmt(top.value)} · ${Math.round((top.value / total) * 100)}% of spending`
                          : "Add your first expense to get started"}
                      </span>
                      {top && (
                        <div className="top-tag" style={{ color: top.color }}>
                          <Icon name={top.icon} size={17} />
                          Your biggest slice this month
                        </div>
                      )}
                    </article>
                  </section>
                  {page === "Overview" && (
                    <TrackerTotals
                      rows={rows}
                      trackers={data.trackers}
                      month={niceMonth(month)}
                      open={(id) => {
                        setSelected(id);
                        setPage("Trackers");
                      }}
                    />
                  )}
                  <section className="chart-grid">
                    <article className="card trend">
                      <div className="card-head">
                        <div>
                          <h2>Spending rhythm</h2>
                          <p>Your daily expenses this month</p>
                        </div>
                        <span className="legend">
                          <i />
                          Daily spend
                        </span>
                      </div>
                      <div className="chart">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart
                            data={daily}
                            margin={{ top: 15, right: 15, left: 0, bottom: 0 }}
                          >
                            <defs>
                              <linearGradient
                                id="green"
                                x1="0"
                                y1="0"
                                x2="0"
                                y2="1"
                              >
                                <stop
                                  offset="0%"
                                  stopColor="#568e77"
                                  stopOpacity={0.25}
                                />
                                <stop
                                  offset="100%"
                                  stopColor="#568e77"
                                  stopOpacity={0}
                                />
                              </linearGradient>
                            </defs>
                            <CartesianGrid
                              vertical={false}
                              stroke="var(--grid)"
                            />
                            <XAxis
                              dataKey="day"
                              axisLine={false}
                              tickLine={false}
                              minTickGap={26}
                              tick={{ fill: "#88928d", fontSize: 12 }}
                              tickFormatter={(v) => String(v).padStart(2, "0")}
                            />
                            <YAxis
                              axisLine={false}
                              tickLine={false}
                              width={55}
                              tick={{ fill: "#88928d", fontSize: 12 }}
                              tickFormatter={(v) =>
                                v >= 1000 ? `₹${v / 1000}k` : `₹${v}`
                              }
                            />
                            <Tooltip
                              formatter={(v: any) => fmt(Number(v) * 100)}
                              labelFormatter={(v) => `${v} ${niceMonth(month)}`}
                              contentStyle={{
                                borderRadius: 12,
                                border: "1px solid #e5e9e5",
                              }}
                            />
                            <Area
                              type="monotone"
                              dataKey="amount"
                              name="Spent"
                              stroke="var(--curve)"
                              strokeWidth={2.5}
                              fill="url(#green)"
                            />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="chart-foot">
                        <Icon name="Sparkles" size={16} />
                        {rows.length
                          ? `${rows.length} expenses recorded. A clearer picture with every entry.`
                          : "Your spending pattern will appear as you add expenses."}
                      </div>
                    </article>
                    <article className="card categories-chart">
                      <div className="card-head">
                        <div>
                          <h2>Where it went</h2>
                          <p>A breakdown by category</p>
                        </div>
                        <Icon name="ChartPie" size={19} />
                      </div>
                      <div className="donut">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={
                                breakdown.length
                                  ? breakdown
                                  : [
                                      {
                                        name: "No expenses",
                                        value: 1,
                                        color: "var(--grid)",
                                      },
                                    ]
                              }
                              innerRadius={65}
                              outerRadius={88}
                              paddingAngle={3}
                              dataKey="value"
                              stroke="none"
                            >
                              {(breakdown.length
                                ? breakdown
                                : [{ color: "var(--grid)" }]
                              ).map((c: any, i: number) => (
                                <Cell key={i} fill={c.color} />
                              ))}
                            </Pie>
                            {breakdown.length > 0 && (
                              <Tooltip formatter={(v: any) => fmt(Number(v))} />
                            )}
                          </PieChart>
                        </ResponsiveContainer>
                        <div className="donut-center">
                          <small>{breakdown.length} categories</small>
                          <strong>{fmt(total)}</strong>
                        </div>
                      </div>
                      <div className="breakdown">
                        {breakdown.slice(0, 4).map((c: any) => (
                          <div key={c.id}>
                            <span>
                              <i style={{ background: c.color }} />
                              {c.name}
                            </span>
                            <strong>
                              {Math.round((c.value / total) * 100)}%
                            </strong>
                          </div>
                        ))}
                      </div>
                      <button
                        className="text-button"
                        onClick={() =>
                          setPage(
                            page === "Insights" ? "Categories" : "Insights",
                          )
                        }
                      >
                        Explore{" "}
                        {page === "Insights" ? "categories" : "all insights"}
                      </button>
                    </article>
                  </section>
                </>
              )}
              {page === "Insights" && (
                <section className="card">
                  <div className="card-head">
                    <div>
                      <h2>Your year at a glance</h2>
                      <p>Monthly spending in {month.slice(0, 4)}</p>
                    </div>
                  </div>
                  <div className="chart">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={yearly}>
                        <CartesianGrid vertical={false} stroke="var(--grid)" />
                        <XAxis
                          dataKey="month"
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          width={60}
                          tickFormatter={(v) => `₹${v / 1000}k`}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          cursor={{ fill: "var(--grid)" }}
                          formatter={(v: any) => fmt(Number(v) * 100)}
                        />
                        <Bar
                          dataKey="amount"
                          name="Spent"
                          fill="#6c9781"
                          radius={[5, 5, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="category-details">
                    {breakdown.map((c: any) => (
                      <div key={c.id}>
                        <span>
                          <Icon name={c.icon} />
                          {c.name}
                        </span>
                        <div className="progress">
                          <i
                            style={{
                              width: (c.value / total) * 100 + "%",
                              background: c.color,
                            }}
                          />
                        </div>
                        <strong>{fmt(c.value)}</strong>
                      </div>
                    ))}
                  </div>
                </section>
              )}
              {["Overview", "Transactions"].includes(page) && (
                <section className="card transactions">
                  <div className="card-head">
                    <div>
                      <h2>
                        {page === "Overview"
                          ? "Recent expenses"
                          : "Expense history"}
                      </h2>
                      <p>
                        {page === "Overview"
                          ? "The little things, all in one place."
                          : `${visible.length} matching expenses · ${fmt(visible.reduce((s, r) => s + r.amount, 0))}`}
                      </p>
                    </div>
                    {page === "Overview" ? (
                      <button
                        className="text-button"
                        onClick={() => {
                          setFilter("all");
                          setSearch("");
                          setAllTime(false);
                          setPage("Transactions");
                        }}
                      >
                        View all expenses
                      </button>
                    ) : (
                      <button className="secondary" onClick={exportCSV}>
                        <Icon name="Download" size={16} />
                        Export all
                      </button>
                    )}
                  </div>
                  {page === "Transactions" && (
                    <div className="filters">
                      <label className="search">
                        <Icon name="Search" size={18} />
                        <input
                          placeholder="Search expenses or notes"
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                        />
                      </label>
                      <select
                        aria-label="Filter by category"
                        value={filter}
                        onChange={(e) => setFilter(e.target.value)}
                      >
                        <option value="all">All categories</option>
                        {data.categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                      <label className="check">
                        <input
                          type="checkbox"
                          checked={allTime}
                          onChange={(e) => setAllTime(e.target.checked)}
                        />
                        All history
                      </label>
                    </div>
                  )}
                  <div className="table-head">
                    <span>EXPENSE</span>
                    <span>CATEGORY</span>
                    <span>DATE</span>
                    <span>AMOUNT</span>
                    <span />
                  </div>
                  {(page === "Overview" ? visible.slice(0, 5) : visible).map(
                    (r) => {
                      const c = data.categories.find(
                        (c) => c.id === r.category_id,
                      );
                      return (
                        <ExpenseLine
                          key={r.id}
                          expense={r}
                          remove={() =>
                            setModal({ type: "deleteExpense", item: r })
                          }
                        >
                          <button
                            className="expense-row"
                            aria-label={
                              "Edit " + r.title + " · " + fmt(r.amount)
                            }
                            onClick={() =>
                              setModal({ type: "expense", item: r })
                            }
                          >
                            <span className="expense-title">
                              <span
                                className="category-icon"
                                style={{
                                  background: c?.color + "18",
                                  color: c?.color,
                                }}
                              >
                                <Icon name={c?.icon || "Shapes"} />
                              </span>
                              <span>
                                <strong>{r.title}</strong>
                                <small>
                                  {r.payment}
                                  {r.tracker_id &&
                                  data.trackers.some(
                                    (t) => t.id === r.tracker_id,
                                  )
                                    ? " · " +
                                      data.trackers.find(
                                        (t) => t.id === r.tracker_id,
                                      )?.name
                                    : ""}
                                  {r.note ? " · " + r.note : ""}
                                </small>
                              </span>
                            </span>
                            <span className="category-pill">
                              {c?.name || "Other"}
                            </span>
                            <span className="date">
                              {new Date(
                                r.date + "T12:00:00",
                              ).toLocaleDateString("en-IN", {
                                day: "numeric",
                                month: "short",
                                year: allTime ? "numeric" : undefined,
                              })}
                            </span>
                            <strong className="amount">{fmt(r.amount)}</strong>
                            <Icon name="Pencil" size={16} />
                          </button>
                        </ExpenseLine>
                      );
                    },
                  )}
                  {!visible.length && (
                    <div className="empty">
                      <Icon name="ReceiptText" size={32} />
                      <h3>A fresh page.</h3>
                      <p>
                        {search || filter !== "all"
                          ? "No expenses match these filters."
                          : "Add an expense to start telling your spending story."}
                      </p>
                    </div>
                  )}
                </section>
              )}
              {page === "Categories" && (
                <>
                  <div className="section-actions">
                    <p>Choose your own names, icons, and colors.</p>
                    <button
                      className="secondary"
                      onClick={() => setModal({ type: "category" })}
                    >
                      <Icon name="Plus" size={17} />
                      New category
                    </button>
                  </div>
                  <div className="category-grid">
                    {data.categories.map((c) => (
                      <button
                        className="card category-card"
                        key={c.id}
                        onClick={() => setModal({ type: "category", item: c })}
                      >
                        <span
                          className="category-icon"
                          style={{ color: c.color, background: c.color + "18" }}
                        >
                          <Icon name={c.icon} size={25} />
                        </span>
                        <h3>{c.name}</h3>
                        <p>
                          {
                            data.expenses.filter((e) => e.category_id === c.id)
                              .length
                          }{" "}
                          expenses · all time
                        </p>
                        <Icon name="Pencil" size={16} />
                      </button>
                    ))}
                  </div>
                </>
              )}
              {page === "Recurring" && (
                <section className="card">
                  <div className="card-head">
                    <div>
                      <h2>Your monthly regulars</h2>
                      <p>
                        Due expenses are added when you sign in. Paused items
                        don’t accrue.
                      </p>
                    </div>
                    <button
                      className="secondary"
                      onClick={() => setModal({ type: "recurring" })}
                    >
                      <Icon name="Plus" size={17} />
                      Add recurring
                    </button>
                  </div>
                  {demo && (
                    <p className="inline-note">
                      Automatic posting is available with a connected cloud
                      account.
                    </p>
                  )}
                  {data.recurring.map((r) => (
                    <button
                      className="recurring-row"
                      key={r.id}
                      onClick={() => setModal({ type: "recurring", item: r })}
                    >
                      <Icon name="Repeat2" />
                      <span>
                        <strong>{r.title}</strong>
                        <small>
                          {r.active ? "Next: " + r.next_date : "Paused"} ·
                          Monthly
                        </small>
                      </span>
                      <strong>{fmt(r.amount)}</strong>
                    </button>
                  ))}
                  {!data.recurring.length && (
                    <div className="empty">
                      <Icon name="Repeat2" size={32} />
                      <h3>Never forget the regulars.</h3>
                      <p>Add rent, subscriptions, or other monthly payments.</p>
                    </div>
                  )}
                </section>
              )}
            </>
          )}
          <footer>
            <span className="mini-brand">penny ✳</span>
            <span>A little clarity. Every day.</span>
            <span>Made for your peace of mind.</span>
          </footer>
        </div>
      </main>
      <nav className="mobile-nav">
        {[
          "Overview",
          "Transactions",
          "Insights",
          "Trackers",
          "Categories",
          "Recurring",
        ].map((p, i) => (
          <button
            key={p}
            className={page === p ? "active" : ""}
            onClick={() => setPage(p)}
          >
            <Icon
              name={
                [
                  "LayoutDashboard",
                  "ArrowLeftRight",
                  "ChartNoAxesCombined",
                  "Plane",
                  "Shapes",
                  "Repeat2",
                ][i]
              }
            />
            <span>{p === "Transactions" ? "Expenses" : p}</span>
          </button>
        ))}
      </nav>
      {modal && (
        <Modal
          defaultTracker={activeTrip?.id}
          modal={modal}
          data={data}
          month={month}
          busy={busy}
          error={error}
          onClose={() => {
            setModal(null);
            setError("");
          }}
          onSave={save}
          onError={setError}
          live={live}
          email={session?.user.email}
          tracker={tracker}
          onExport={exportCSV}
          onSignout={async () => {
            try {
              await tracker.signout();
              localStorage.removeItem(offlineKey);
              setSession(null);
              setDemo(false);
            } catch (e: any) {
              setError(e.message);
            }
          }}
        />
      )}
    </div>
  );
}
function Modal({
  defaultTracker,
  modal,
  data,
  month,
  busy,
  error,
  onClose,
  onSave,
  onError,
  live,
  email,
  onExport,
  onSignout,
  tracker,
}: any) {
  const item = modal.item;
  const type = modal.type;
  const [trip, setTrip] = useState(
    item ? (item.tracker_id ?? "") : (defaultTracker ?? ""),
  );
  const [title, setTitle] = useState(item?.title || item?.name || ""),
    [amount, setAmount] = useState(
      type === "tracker"
        ? item?.budget
          ? String(item.budget / 100)
          : ""
        : item?.amount
          ? String(item.amount / 100)
          : type === "budget"
            ? String(
                (data.budgets.find((b: any) => b.month === month)?.amount ||
                  0) / 100 || "",
              )
            : "",
    ),
    [category, setCategory] = useState(
      item?.category_id || data.categories[0]?.id || "",
    ),
    [date, setDate] = useState(item?.date || item?.next_date || dayKey()),
    [payment, setPayment] = useState(item?.payment || "UPI"),
    [note, setNote] = useState(item?.note || ""),
    [icon, setIcon] = useState(item?.icon || "Shapes"),
    [color, setColor] = useState(item?.color || colors[0]),
    [active, setActive] = useState(item?.active ?? true),
    [confirm, setConfirm] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement;
    ref.current?.querySelector<HTMLElement>("input,button")?.focus();
    const fn = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onClose();
      if (e.key === "Tab") {
        const els = Array.from(
          ref.current?.querySelectorAll<HTMLElement>(
            'button:not(:disabled),input,select,textarea,[tabindex="0"]',
          ) || [],
        );
        const first = els[0],
          last = els[els.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", fn);
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", fn);
      document.body.style.overflow = old;
      prev?.focus();
    };
  }, [busy]);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      const id = item?.id || crypto.randomUUID();
      if (type === "tracker") {
        if (!title.trim()) throw Error("Give your tracker a name.");
        if (
          data.trackers.some(
            (t: any) =>
              t.id !== id &&
              t.name.toLowerCase() === title.trim().toLowerCase(),
          )
        )
          throw Error("You already have a tracker with this name.");
        await onSave("trackers", {
          id,
          name: title.trim(),
          budget: amount.trim() ? moneyToPaise(amount) : null,
        });
      } else if (type === "category") {
        if (!title.trim()) throw new Error("Give your category a name.");
        if (
          data.categories.some(
            (c: any) =>
              c.id !== id &&
              c.name.toLowerCase() === title.trim().toLowerCase(),
          )
        )
          throw new Error("That category name already exists.");
        await onSave("categories", { id, name: title.trim(), icon, color });
      } else if (type === "budget") {
        await onSave("budgets", {
          id,
          month,
          amount: moneyToPaise(amount),
        });
      } else {
        if (!title.trim() || !category || !date)
          throw new Error("Add a description, category, and date.");
        const base = {
          id,
          title: title.trim(),
          amount: moneyToPaise(amount),
          category_id: category,
          payment,
        };
        await onSave(
          type === "recurring" ? "recurring" : "expenses",
          type === "recurring"
            ? {
                ...base,
                next_date: date,
                day_of_month: Number(date.slice(-2)),
                active,
              }
            : { ...base, date, note: note.trim(), tracker_id: trip || null },
        );
      }
    } catch (e: any) {
      onError(e.message);
    }
  }
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        ref={ref}
      >
        <div className="modal-header">
          <h2 id="dialog-title">
            {type === "deleteExpense" || (type === "expense" && confirm)
              ? "Delete expense?"
              : type === "account"
                ? "My account"
                : type === "budget"
                  ? "Monthly budget"
                  : `${item ? "Edit" : "New"} ${type === "expense" ? "expense" : type === "tracker" ? "tracker" : type === "category" ? "category" : "recurring expense"}`}
          </h2>
          <button aria-label="Close dialog" disabled={busy} onClick={onClose}>
            <Icon name="X" />
          </button>
        </div>
        {type === "deleteExpense" || (type === "expense" && confirm) ? (
          <div className="delete-confirm">
            <strong>
              {item.title} · {fmt(item.amount)}
            </strong>
            <p>
              {new Date(item.date + "T12:00:00").toLocaleDateString("en-IN", {
                dateStyle: "medium",
              })}
            </p>
            <p>
              This removes the expense from your history, monthly total
              {item.tracker_id ? " and tracker" : ""} on all synced devices. You
              can’t undo this.
            </p>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <div className="modal-actions">
              <button
                className="secondary"
                disabled={busy}
                onClick={() =>
                  type === "expense" ? setConfirm(false) : onClose()
                }
              >
                Cancel
              </button>
              <button
                className="primary delete-final"
                disabled={busy}
                onClick={() => onSave("expenses", item, true)}
              >
                {busy ? "Deleting…" : "Delete expense"}
              </button>
            </div>
          </div>
        ) : type === "account" ? (
          <div className="account">
            <p className="account-email">
              {live
                ? email || "Offline account"
                : "Cloud sync is not active. This demo is stored only in this browser."}
            </p>
            {error && (
              <div role="alert" className="error">
                {error}
              </div>
            )}
            <Storage tracker={tracker} data={data} live={live} />
            {live && email && <PasswordSettings email={email} />}
            <details className="iphone-install">
              <summary>Add Penny to your iPhone</summary>
              <p>
                Open Penny in Safari, tap Share, then Add to Home Screen. Turn
                on Open as Web App if shown and tap Add. Open Penny from its
                icon and sign in there.
              </p>
            </details>
            <button className="secondary" onClick={onExport}>
              <Icon name="Download" size={17} />
              Export all expenses
            </button>
            {live && (
              <button
                className="text-button"
                disabled={!navigator.onLine}
                onClick={onSignout}
              >
                Sign out on this device
              </button>
            )}
          </div>
        ) : (
          <form onSubmit={submit}>
            {type !== "budget" && (
              <label>
                {type === "tracker"
                  ? "Tracker name"
                  : type === "category"
                    ? "Category name"
                    : "Description"}
                <input
                  autoFocus
                  maxLength={100}
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    type === "tracker"
                      ? "e.g. Weekend getaway"
                      : type === "category"
                        ? "e.g. Coffee runs"
                        : "e.g. Lunch with friends"
                  }
                />
              </label>
            )}
            {type === "category" ? (
              <>
                <label>Pick an icon</label>
                <div className="icon-picker">
                  {icons.map((i) => (
                    <button
                      type="button"
                      aria-label={i}
                      aria-pressed={icon === i}
                      className={icon === i ? "selected" : ""}
                      key={i}
                      onClick={() => setIcon(i)}
                    >
                      <Icon name={i} />
                    </button>
                  ))}
                </div>
                <label>Choose a color</label>
                <div className="color-picker">
                  {colors.map((c) => (
                    <button
                      type="button"
                      aria-label={"Color " + c}
                      aria-pressed={color === c}
                      className={color === c ? "selected" : ""}
                      key={c}
                      style={{ background: c }}
                      onClick={() => setColor(c)}
                    >
                      {color === c && <Icon name="Check" size={18} />}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <>
                <label>
                  {type === "tracker"
                    ? "Total budget (₹) · optional"
                    : "Amount (₹)"}
                  <input
                    required={type !== "tracker"}
                    inputMode="decimal"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.00"
                  />
                </label>
                {type === "tracker" ? (
                  <p className="inline-note">
                    This budget covers the whole tracker, even across months.
                    Your monthly budget stays the same.
                  </p>
                ) : type === "budget" ? (
                  <p className="inline-note">
                    Your spending limit for {niceMonth(month)}. Change it any
                    time.
                  </p>
                ) : (
                  <>
                    <div className="form-grid">
                      <label>
                        Category
                        <select
                          value={category}
                          onChange={(e) => setCategory(e.target.value)}
                          required
                        >
                          {data.categories.map((c: Category) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        {type === "recurring" ? "Next due date" : "Date"}
                        <input
                          type="date"
                          required
                          value={date}
                          onChange={(e) => setDate(e.target.value)}
                        />
                      </label>
                    </div>
                    <label>
                      Payment method
                      <select
                        value={payment}
                        onChange={(e) => setPayment(e.target.value)}
                      >
                        {["UPI", "Card", "Cash", "Bank transfer", "Other"].map(
                          (p) => (
                            <option key={p}>{p}</option>
                          ),
                        )}
                      </select>
                    </label>
                    {type === "expense" && data.trackers.length > 0 && (
                      <label>
                        Tracker
                        <select
                          value={trip}
                          onChange={(e) => setTrip(e.target.value)}
                        >
                          <option value="">No tracker</option>
                          {data.trackers.map((t: any) => (
                            <option key={t.id} value={t.id}>
                              {t.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    {type === "recurring" ? (
                      <>
                        <label className="check">
                          <input
                            type="checkbox"
                            checked={active}
                            onChange={(e) => setActive(e.target.checked)}
                          />
                          Active monthly payment
                        </label>
                        <p className="inline-note">
                          Repeats on day {Number(date.slice(-2))}, or the last
                          day of shorter months. Resuming posts any unpaid dates
                          since the next due date; change that date to skip
                          them.
                        </p>
                      </>
                    ) : (
                      <label>
                        Notes <span className="muted">(optional)</span>
                        <textarea
                          maxLength={1000}
                          value={note}
                          onChange={(e) => setNote(e.target.value)}
                          placeholder="Anything you’d like to remember"
                        />
                      </label>
                    )}
                  </>
                )}
              </>
            )}
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <div className="modal-actions">
              {item && (
                <button
                  type="button"
                  className="danger"
                  disabled={busy}
                  onClick={() => {
                    if (
                      type === "category" &&
                      (data.expenses.some(
                        (r: Expense) => r.category_id === item.id,
                      ) ||
                        data.recurring.some(
                          (r: Recurring) => r.category_id === item.id,
                        ))
                    ) {
                      onError(
                        "Move expenses and recurring payments out of this category before deleting it.",
                      );
                      return;
                    }
                    if (
                      type === "tracker" &&
                      data.expenses.some(
                        (e: Expense) => e.tracker_id === item.id,
                      )
                    ) {
                      onError(
                        "Remove the expenses from this tracker first. Edit each expense and choose No tracker.",
                      );
                      return;
                    }
                    if (!confirm) {
                      setConfirm(true);
                      return;
                    }
                    onSave(
                      type === "tracker"
                        ? "trackers"
                        : type === "category"
                          ? "categories"
                          : type === "recurring"
                            ? "recurring"
                            : "expenses",
                      item,
                      true,
                    );
                  }}
                >
                  {type === "expense"
                    ? "Delete expense"
                    : confirm
                      ? "Confirm deletion"
                      : "Delete"}
                </button>
              )}
              <button
                type="button"
                className="secondary"
                disabled={busy}
                onClick={onClose}
              >
                Cancel
              </button>
              <button className="primary" disabled={busy}>
                {busy
                  ? "Saving…"
                  : "Save " + (type === "recurring" ? "recurring" : type)}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
const root = document.getElementById("root");
if (root) createRoot(root).render(<App />);
