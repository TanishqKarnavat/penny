import { createClient } from "@supabase/supabase-js";
import { dayKey } from "./domain.mjs";
export type Category = {
  id: string;
  name: string;
  icon: string;
  color: string;
  user_id?: string;
};
export type Expense = {
  id: string;
  title: string;
  amount: number;
  date: string;
  category_id: string;
  payment: string;
  note: string;
  user_id?: string;
};
export type Budget = {
  id: string;
  month: string;
  amount: number;
  user_id?: string;
};
export type Recurring = {
  id: string;
  title: string;
  amount: number;
  category_id: string;
  payment: string;
  next_date: string;
  day_of_month: number;
  active: boolean;
  user_id?: string;
};
export type Data = {
  categories: Category[];
  expenses: Expense[];
  budgets: Budget[];
  recurring: Recurring[];
};
const env = (import.meta as any).env;
export const db =
  env.VITE_SUPABASE_URL && env.VITE_SUPABASE_ANON_KEY
    ? createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY)
    : null;
export const colors = [
  "#467c68",
  "#e5aa59",
  "#8b83c4",
  "#df8878",
  "#72a9b3",
  "#8fa45e",
  "#7990bf",
  "#b082a3",
];
export const defaults = [
  ["Food & drinks", "Utensils"],
  ["Shopping", "ShoppingBag"],
  ["Transport", "Car"],
  ["Home & bills", "House"],
  ["Entertainment", "Clapperboard"],
  ["Health", "HeartPulse"],
  ["Travel", "Plane"],
  ["Other", "Shapes"],
].map(([name, icon], i) => ({
  id: crypto.randomUUID(),
  name,
  icon,
  color: colors[i],
}));
export function demoData(): Data {
  const now = new Date();
  const month = dayKey(now).slice(0, 7);
  const cats = defaults;
  const titles = [
    "Morning coffee",
    "Weekly groceries",
    "Metro recharge",
    "Dinner with friends",
    "Internet bill",
    "New sneakers",
    "Movie night",
    "Pharmacy",
  ];
  return {
    categories: cats,
    expenses: Array.from({ length: 40 }, (_, i) => {
      const d = new Date(
        now.getFullYear(),
        now.getMonth() - (i > 25 ? 1 : 0),
        Math.max(1, Math.min(now.getDate(), ((i * 7) % 28) + 1)),
      );
      return {
        id: crypto.randomUUID(),
        title: titles[i % 8],
        amount: [24000, 184000, 50000, 125000, 89900, 249900, 65000, 42000][
          i % 8
        ],
        date: dayKey(d),
        category_id: cats[[0, 0, 2, 0, 3, 1, 4, 5][i % 8]].id,
        payment: ["UPI", "Card", "Cash"][i % 3],
        note: "",
      };
    }),
    budgets: [{ id: crypto.randomUUID(), month, amount: 4000000 }],
    recurring: [],
  };
}
export async function allRows(table: string) {
  if (!db) return [];
  const rows: any[] = [];
  for (let page = 0; ; page++) {
    const { data, error } = await db
      .from(table)
      .select("*")
      .order("id")
      .range(page * 1000, page * 1000 + 999);
    if (error) throw error;
    rows.push(...data);
    if (data.length < 1000) return rows;
  }
}
export async function loadData(): Promise<Data> {
  const [categories, expenses, budgets, recurring] = await Promise.all(
    ["categories", "expenses", "budgets", "recurring"].map(allRows),
  );
  return { categories, expenses, budgets, recurring };
}
