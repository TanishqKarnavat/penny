import test from "node:test";
import assert from "node:assert/strict";
import {
  moneyToPaise,
  monthRows,
  summarize,
  csvCell,
  dayKey,
} from "../src/domain.mjs";
test("amounts use exact integer paise and reject unsafe inputs", () => {
  assert.equal(moneyToPaise("12.35"), 1235);
  assert.equal(moneyToPaise("0.01"), 1);
  for (const v of ["0", "-1", "1.234", "NaN", "1e4", "1000000001"])
    assert.throws(() => moneyToPaise(v));
});
test("history isolates a month and year while category sums reconcile", () => {
  const rows = [
    { date: "2025-12-01", amount: 100, category_id: "a" },
    { date: "2026-12-01", amount: 200, category_id: "a" },
    { date: "2026-12-02", amount: 300, category_id: "b" },
  ];
  const current = monthRows(rows, "2026-12");
  const result = summarize(current, [{ id: "a" }, { id: "b" }]);
  assert.equal(current.length, 2);
  assert.equal(result.total, 500);
  assert.equal(result.breakdown[0].id, "b");
  assert.equal(
    result.breakdown.reduce((s, c) => s + c.value, 0),
    result.total,
  );
});
test("CSV quotes embedded text and neutralizes spreadsheet formulas", () => {
  assert.equal(csvCell('a,"b"'), '"a,""b"""');
  assert.equal(csvCell("=SUM(A1)"), '"\'=SUM(A1)"');
});
test("local date keys preserve the calendar day", () => {
  assert.equal(dayKey(new Date(2026, 0, 1, 0, 1)), "2026-01-01");
});
