// @vitest-environment jsdom
import React from "react";
import { test, expect, vi } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import { Heatmap, Storage } from "../src/Panels";
import { fresh } from "../src/journal";
import { TrackerPage } from "../src/TrackerPage";
test("trackers span months and accept unassigned purchases once", async () => {
  const data = fresh().cloud;
  const trip = { id: "trip", name: "Weekend", budget: 10000 };
  data.trackers = [trip];
  data.categories = [
    { id: "c", name: "Travel", icon: "Plane", color: "#123456" },
  ];
  data.expenses = ["2026-11-30", "2026-12-01", "2026-12-02"].map((date, i) => ({
    date,
    id: String(i),
    category_id: "c",
    title: "Ride " + i,
    amount: 6000,
    payment: "Cash",
    note: "",
    tracker_id: i < 2 ? trip.id : null,
  }));
  const attach = vi.fn(async () => {});
  const app = render(
    <TrackerPage
      data={data}
      active={trip}
      select={vi.fn()}
      edit={vi.fn()}
      attach={attach}
      busy={false}
    />,
  );
  expect(app.getByText("₹20 over")).toBeTruthy();
  fireEvent.click(app.getByText("Add existing"));
  expect(app.queryByText("Ride 0")).toBeNull();
  fireEvent.click(app.getByText("Ride 2"));
  fireEvent.click(app.getByText("Add 1 selected · ₹60"));
  expect(attach).toHaveBeenCalledWith([data.expenses[2]]);
  await app.findByText("Add existing");
  app.unmount();
});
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
