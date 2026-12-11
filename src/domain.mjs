export const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export function moneyToPaise(value) {
  const s = String(value).trim();
  if (!/^\d+(\.\d{1,2})?$/.test(s))
    throw new Error("Enter a positive amount with up to two decimal places.");
  const n = Math.round(Number(s) * 100);
  if (!Number.isSafeInteger(n) || n <= 0 || n > 100000000000)
    throw new Error("Amount must be between ₹0.01 and ₹1,000,000,000.");
  return n;
}
export function monthRows(rows, month) {
  return rows.filter((r) => r.date.startsWith(month));
}
export function summarize(rows, categories) {
  const total = rows.reduce((s, r) => s + r.amount, 0);
  return {
    total,
    breakdown: categories
      .map((c) => ({
        ...c,
        value: rows
          .filter((r) => r.category_id === c.id)
          .reduce((s, r) => s + r.amount, 0),
      }))
      .filter((c) => c.value > 0)
      .sort((a, b) => b.value - a.value),
  };
}
export function csvCell(v) {
  let s = String(v ?? "");
  if (/^[=+@\-\t\r]/.test(s)) s = "'" + s;
  return '"' + s.replaceAll('"', '""') + '"';
}
