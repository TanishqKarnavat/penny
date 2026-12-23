// @vitest-environment jsdom
import React from "react";
import { test, expect, vi } from "vitest";
import { fireEvent, render, within } from "@testing-library/react";
import { App } from "../src/main";
import { dayKey } from "../src/domain.mjs";
vi.mock("../src/theme", () => ({ ThemeToggle: () => null }));
vi.mock("../src/data", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  db: null,
}));
vi.mock("recharts", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ResponsiveContainer: () => null,
}));
test("a tracker purchase appears once on Overview, can be edited and has a cancellable delete", () => {
  const entry = {
    id: "a",
    amount: 1200,
    title: "Fruit",
    category_id: "c",
    payment: "Cash",
    date: dayKey(),
    note: "",
  };
  localStorage.setItem(
    "penny-demo-v1",
    JSON.stringify({
      expenses: [entry],
      categories: [{ id: "c", name: "Food", color: "#111", icon: "Coffee" }],
      trackers: [{ id: "t", name: "Holiday", budget: null }],
      budgets: [],
      recurring: [],
    }),
  );
  const app = render(<App />);
  const nav = (name: string) =>
    fireEvent.click(app.getAllByRole("button", { name })[0]);
  const total = () =>
    app.container.querySelector(".stat.total strong")?.textContent;
  const modal = () => within(app.getByRole("dialog"));
  nav("Trackers");
  fireEvent.click(app.getByText("Holiday"));
  nav("Add expense");
  fireEvent.change(modal().getByLabelText("Description"), {
    target: { value: "Lunch" },
  });
  fireEvent.change(modal().getByPlaceholderText("0.00"), {
    target: { value: "50.25" },
  });
  nav("Save expense");
  nav("Overview");
  expect(total()).toBe("₹62.25");
  expect(app.container.querySelector(".tracker-totals")?.textContent).toContain(
    "₹50.25 in trackers",
  );
  fireEvent.click(app.getByText("Lunch"));
  fireEvent.change(modal().getByPlaceholderText("0.00"), {
    target: { value: "60" },
  });
  nav("Save expense");
  expect(total()).toBe("₹72.00");
  fireEvent.click(app.getByRole("button", { name: /Delete Lunch/ }));
  nav("Cancel");
  expect(total()).toBe("₹72.00");
  fireEvent.click(app.getByText("Holiday"));
  fireEvent.click(app.getByRole("button", { name: /Delete Lunch/ }));
  nav("Delete expense");
  nav("Overview");
  expect(total()).toBe("₹12.00");
  expect(app.queryByText("Lunch")).toBeNull();
  app.unmount();
});
