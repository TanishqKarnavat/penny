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
  loadData,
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
const empty: Data = {
  categories: [],
  expenses: [],
  budgets: [],
  recurring: [],
};
function App() {
  const [session, setSession] = useState<any>(null),
    [authReady, setAuthReady] = useState(!db),
    [demo, setDemo] = useState(!db),
    [data, setData] = useState<Data>(empty),
    [page, setPage] = useState("Overview"),
    [month, setMonth] = useState(dayKey().slice(0, 7)),
    [modal, setModal] = useState<{ type: string; item?: any } | null>(null),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true),
    [online, setOnline] = useState(navigator.onLine),
    [lastSync, setLastSync] = useState(""),
    [search, setSearch] = useState(""),
    [filter, setFilter] = useState("all"),
    [allTime, setAllTime] = useState(false);
  const request = useRef(0);
  const uid = session?.user.id;
  const live = !!db && !demo && !!uid;
  useEffect(() => {
    if (!db) return;
    db.auth.getSession().then(({ data, error }) => {
      if (error) setError(error.message);
      setSession(data.session);
      setAuthReady(true);
    });
    const {
      data: { subscription },
    } = db.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      setAuthReady(true);
    });
    return () => subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!demo) {
      setData(empty);
      setLastSync("");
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
  async function refresh() {
    if (!live) return;
    const n = ++request.current;
    try {
      const { error: recError } = await db!.rpc("post_due_recurring");
      if (recError) throw recError;
      const next = await loadData();
      if (n === request.current) {
        setData(next);
        setLastSync(
          new Date().toLocaleTimeString("en-IN", {
            hour: "2-digit",
            minute: "2-digit",
          }),
        );
        setError("");
      }
    } catch (e: any) {
      if (n === request.current) setError(e.message);
    } finally {
      if (n === request.current) setLoading(false);
    }
  }
  useEffect(() => {
    request.current++;
    setLoading(true);
    if (demo) {
      try {
        setData(
          JSON.parse(localStorage.getItem("penny-demo-v1") || "null") ||
            demoData(),
        );
      } catch {
        setData(demoData());
      }
      setLoading(false);
      return;
    }
    if (!live) {
      setLoading(false);
      return;
    }
    let stopped = false;
    (async () => {
      try {
        const { error } = await db!.rpc("initialize_tracker");
        if (error) throw error;
        if (!stopped) await refresh();
      } catch (e: any) {
        if (!stopped) {
          setError(e.message);
          setLoading(false);
        }
      }
    })();
    // Realtime delivers changes immediately. Only poll frequently while disconnected.
    let realtimeReady = false;
    let lastCheck = Date.now();
    const focus = () => {
      if (
        stopped ||
        document.visibilityState !== "visible" ||
        !navigator.onLine
      )
        return;
      lastCheck = Date.now();
      void refresh();
    };
    const timer = setInterval(() => {
      if (!realtimeReady || Date.now() - lastCheck >= 300000) focus();
    }, 15000);
    window.addEventListener("focus", focus);
    window.addEventListener("online", focus);
    document.addEventListener("visibilitychange", focus);
    const channel = db!
      .channel("tracker-" + uid)
      .on("postgres_changes", { event: "*", schema: "public" }, focus)
      .subscribe((status) => {
        realtimeReady = status === "SUBSCRIBED";
        if (realtimeReady) focus();
      });
    return () => {
      stopped = true;
      request.current++;
      clearInterval(timer);
      window.removeEventListener("focus", focus);
      window.removeEventListener("online", focus);
      document.removeEventListener("visibilitychange", focus);
      db!.removeChannel(channel);
    };
  }, [uid, demo]);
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
        if (!navigator.onLine)
          throw new Error(
            "You’re offline. Reconnect before saving so your devices stay in sync.",
          );
        const q = remove
          ? db!.from(table).delete().eq("id", record.id)
          : db!.from(table).upsert({ ...record, user_id: uid });
        const { error } = await q;
        if (error) throw error;
        await refresh();
      } else {
        setData((prev) => ({
          ...prev,
          [table]: remove
            ? prev[table].filter((r: any) => r.id !== record.id)
            : [...prev[table].filter((r: any) => r.id !== record.id), record],
        }));
      }
      setModal(null);
      setNotice(remove ? "Deleted successfully" : "Saved successfully");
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
        (filter === "all" || r.category_id === filter) &&
        `${r.title} ${r.note} ${r.payment}`
          .toLowerCase()
          .includes(search.toLowerCase()),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  function exportCSV() {
    const out = [
      ["Date", "Description", "Category", "Amount (INR)", "Payment", "Notes"],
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
                {demo ? "Explore at your own pace" : "Account & sync"}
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
              <span>
                {demo
                  ? "Demo · this browser only"
                  : online
                    ? lastSync
                      ? "Synced " + lastSync
                      : "Connecting…"
                    : "Offline · viewing only"}
              </span>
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
          <section className="heading">
            <div>
              <p className="eyebrow">MAKE ROOM FOR WHAT MATTERS</p>
              <h1>
                {page === "Overview"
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
                {page === "Overview"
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
              onClick={() => setModal({ type: "expense" })}
            >
              <Icon name="Plus" size={19} />
              Add expense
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
                          onClick={() => setModal({ type: "budget" })}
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
                        onClick={() => setPage("Transactions")}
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
                        <button
                          className="expense-row"
                          key={r.id}
                          onClick={() => setModal({ type: "expense", item: r })}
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
                                {r.note ? " · " + r.note : ""}
                              </small>
                            </span>
                          </span>
                          <span className="category-pill">
                            {c?.name || "Other"}
                          </span>
                          <span className="date">
                            {new Date(r.date + "T12:00:00").toLocaleDateString(
                              "en-IN",
                              {
                                day: "numeric",
                                month: "short",
                                year: allTime ? "numeric" : undefined,
                              },
                            )}
                          </span>
                          <strong className="amount">{fmt(r.amount)}</strong>
                          <Icon name="MoreHorizontal" size={17} />
                        </button>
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
          onExport={exportCSV}
          onSignout={async () => {
            if (db) {
              const { error } = await db.auth.signOut({ scope: "local" });
              if (error) {
                setError(error.message);
                return;
              }
              setData(empty);
              setDemo(false);
            }
          }}
        />
      )}
    </div>
  );
}
function Modal({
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
}: any) {
  const item = modal.item;
  const type = modal.type;
  const [title, setTitle] = useState(item?.title || item?.name || ""),
    [amount, setAmount] = useState(
      item?.amount
        ? String(item.amount / 100)
        : type === "budget"
          ? String(
              (data.budgets.find((b: any) => b.month === month)?.amount || 0) /
                100 || "",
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
      if (type === "category") {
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
          id: data.budgets.find((b: any) => b.month === month)?.id || id,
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
            : { ...base, date, note: note.trim() },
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
            {type === "account"
              ? "My account"
              : type === "budget"
                ? "Monthly budget"
                : `${item ? "Edit" : "New"} ${type === "expense" ? "expense" : type === "category" ? "category" : "recurring expense"}`}
          </h2>
          <button aria-label="Close dialog" disabled={busy} onClick={onClose}>
            <Icon name="X" />
          </button>
        </div>
        {type === "account" ? (
          <div className="account">
            <p className="account-email">
              {live
                ? email
                : "Cloud sync is not active. This demo is stored only in this browser."}
            </p>
            {live && <PasswordSettings email={email} />}
            {live && (
              <p className="storage-info">
                Your expenses, budgets, categories and recurring payments are
                saved in Supabase. Export your expenses for a separate backup.
              </p>
            )}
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
              <button className="text-button" onClick={onSignout}>
                Sign out on this device
              </button>
            )}
          </div>
        ) : (
          <form onSubmit={submit}>
            {type !== "budget" && (
              <label>
                {type === "category" ? "Category name" : "Description"}
                <input
                  autoFocus
                  maxLength={100}
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    type === "category"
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
                  Amount (₹)
                  <input
                    required
                    inputMode="decimal"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.00"
                  />
                </label>
                {type === "budget" ? (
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
                    if (!confirm) {
                      setConfirm(true);
                      return;
                    }
                    onSave(
                      type === "category"
                        ? "categories"
                        : type === "recurring"
                          ? "recurring"
                          : "expenses",
                      item,
                      true,
                    );
                  }}
                >
                  {confirm ? "Confirm deletion" : "Delete"}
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
createRoot(document.getElementById("root")!).render(<App />);
