import "fake-indexeddb/auto";
import { test, expect } from "vitest";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import {
  journal,
  enqueue,
  attachExpenses,
  syncJournal,
  visibleData,
  resolveEdit,
  clearSynced,
  type Remote,
} from "../src/journal";

test("two local journals sync via PostgreSQL, catch up, retry and resolve concurrent edits", async () => {
  const db = new PGlite();
  const user = crypto.randomUUID();
  try {
    await db.exec(`create role authenticated; create role anon;
      create schema auth;create table auth.users(id uuid primary key);
      grant usage on schema auth,public to authenticated;
      create function auth.uid() returns uuid language sql stable as $$ select '${user}'::uuid $$;
      insert into auth.users values (auth.uid());`);
    for (const name of ["schema", "hybrid", "trackers"]) {
      await db.exec(
        (await readFile("supabase/" + name + ".sql", "utf8")).replace(
          /alter publication supabase_realtime[^;]+;/,
          "",
        ),
      );
    }
    await db.exec("set role authenticated;select initialize_tracker()");
    const rpc = async (fn: string, args: unknown[] = []) =>
      (
        await db.query<any>(
          "select " +
            fn +
            "(" +
            args.map((_, i) => "$" + (i + 1)).join(",") +
            ") as value",
          args,
        )
      ).rows[0].value;
    const remote: Remote = {
      changes: (cursor) => rpc("penny_changes", [user, cursor]),
      recurring: () => rpc("post_due_recurring"),
      write: async (e) =>
        (await rpc("penny_write", [user, e.table, e.id, e.original, e.row]))
          ? null
          : "conflict",
    };
    // Distinct IDB keys emulate separate device stores for the same account.
    const device = async (key: string, server = remote) => {
      const page = await syncJournal(
        key,
        {
          ...server,
          changes: async (cursor) => {
            const p = await server.changes(cursor);
            expect(p.account).toBe(user);
            return {
              ...p,
              account: key,
              changes: p.changes.map((c) => ({
                ...c,
                row: c.row && { ...c.row, user_id: key },
              })),
            };
          },
        },
        () => true,
      );
      return page!;
    };
    const phone = await device("phone");
    await device("laptop");
    const entry = {
      id: crypto.randomUUID(),
      title: "Test",
      payment: "Cash",
      date: "2026-12-10",
      category_id: phone.cloud.categories[0].id,
      amount: 4200,
      note: "",
    };
    await enqueue("phone", "expenses", entry, false, null);
    expect(visibleData(await journal("phone")).expenses).toEqual([entry]);
    expect((await journal("laptop")).cloud.expenses).toHaveLength(0);
    await clearSynced("phone");
    expect((await journal("phone")).queue).toHaveLength(1);
    await expect(
      device("phone", {
        ...remote,
        write: async (edit) => {
          await remote.write(edit);
          throw Error("Connection lost");
        },
      }),
    ).rejects.toThrow("Connection lost");
    expect((await journal("phone")).queue).toHaveLength(1);
    const saved = await device("phone");
    expect(saved.queue).toHaveLength(0);
    const other = await device("laptop");
    expect(other.cloud.expenses).toHaveLength(1);
    expect((await remote.changes(other.cursor)).changes).toHaveLength(0);
    const trip = { id: crypto.randomUUID(), name: "Weekend", budget: 500000 };
    await enqueue("phone", "trackers", trip, false, null);
    const tagged = await attachExpenses("phone", saved.cloud.expenses, trip.id);
    expect(visibleData(tagged).expenses).toHaveLength(1);
    await device("phone");
    const mirrored = await device("laptop");
    expect(mirrored.cloud.trackers[0].name).toBe("Weekend");
    expect(mirrored.cloud.expenses).toHaveLength(1);
    expect(mirrored.cloud.expenses[0].tracker_id).toBe(trip.id);
    expect(mirrored.cloud.expenses[0].amount).toBe(4200);
    await expect(
      db.query("delete from trackers where id=$1", [trip.id]),
    ).rejects.toThrow();
    await enqueue(
      "laptop",
      "expenses",
      { ...entry, tracker_id: null },
      false,
      mirrored.cloud.expenses[0],
    );
    await device("laptop");
    await device("phone");
    await enqueue(
      "laptop",
      "expenses",
      { ...entry, amount: 100 },
      false,
      other.cloud.expenses[0],
    );
    await enqueue(
      "phone",
      "expenses",
      { ...entry, amount: 200 },
      false,
      saved.cloud.expenses[0],
    );
    await device("laptop");
    const conflict = await device("phone");
    expect(conflict.queue[0].problem).toBe("conflict");
    expect(conflict.cloud.expenses[0].amount).toBe(100);
    expect(visibleData(conflict).expenses[0].amount).toBe(200);
    await resolveEdit("phone", conflict.queue[0].key, true);
    await device("phone");
    const latest = await device("laptop");
    expect(latest.cloud.expenses[0].amount).toBe(200);
    await enqueue("laptop", "expenses", entry, true, latest.cloud.expenses[0]);
    await device("laptop");
    expect((await device("phone")).cloud.expenses).toHaveLength(0);
    await db.exec(
      "insert into expenses(user_id,category_id,title,date,amount) select auth.uid(),(select id from categories limit 1),'test',current_date,123 from generate_series(1,502)",
    );
    expect((await device("phone")).cloud.expenses).toHaveLength(502);
    await clearSynced("phone");
    expect((await journal("phone")).cloud.expenses).toHaveLength(0);
  } finally {
    await db.close();
  }
}, 30000);

test("refuse wrong-account deltas and prevent stale form overwrites", async () => {
  const remote: Remote = {
    changes: async () => ({ account: "other", cursor: 0, changes: [] }),
    write: async () => null,
    recurring: async () => {},
  };
  await expect(syncJournal("test", remote, () => true)).rejects.toThrow(
    "verify",
  );
  expect((await journal("test")).checked).toBe(0);
  const budget = { id: "id", month: "2026-12", amount: 100 };
  await journal("test", (j) => {
    j.checked = Date.now();
  });
  await enqueue("test", "budgets", budget, false, null);
  await expect(
    enqueue("test", "budgets", { ...budget, amount: 200 }, false, null),
  ).rejects.toThrow("changed");
  expect((await journal("test")).queue).toHaveLength(1);
});
