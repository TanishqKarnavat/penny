// @vitest-environment jsdom
import React from "react";
import { test, expect, vi } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import { Heatmap, Storage } from "../src/Panels";
import { fresh } from "../src/journal";
vi.mock("../src/data", () => ({
  db: { rpc: async () => ({ data: 12200000, error: null }) },
}));
test("heatmap totals multiple purchases, distinguishes zero days and includes leap day", () => {
  const data = fresh().cloud;
  data.expenses = [100, 400].map((amount, i) => ({
    id: String(i),
    date: "2024-02-29",
    title: "Test " + i,
    payment: "Cash",
    category_id: "id",
    note: "",
    amount,
  }));
  const app = render(<Heatmap data={data} month="2024-02" />);
  expect(app.container.querySelectorAll(".heat-grid button")).toHaveLength(29);
  expect(app.container.querySelector(".day-detail strong")?.textContent).toBe(
    "₹5",
  );
  fireEvent.click(app.getByText("12"));
  expect(app.getByText("No expenses recorded")).toBeTruthy();
  fireEvent.click(app.getByText("Year"));
  expect(app.container.querySelectorAll(".heat-grid button")).toHaveLength(366);
  app.unmount();
});
test("dashboard displays measured database size separately from device estimate", async () => {
  const state = fresh();
  const app = render(
    <Storage live data={state.cloud} tracker={{ state } as any} />,
  );
  expect(await app.findByText("12.20 MB / 500 MB")).toBeTruthy();
  expect(app.getByText(/2.4% used/)).toBeTruthy();
  expect(app.getByText(/Estimated record size/)).toBeTruthy();
  app.unmount();
});
