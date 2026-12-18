import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
test("database enforces isolation and posts month-end recurrences once", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      `create schema auth; create table auth.users(id uuid primary key); create role authenticated; create role anon; grant usage on schema public,auth to authenticated; create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$; insert into auth.users values ('11111111-1111-4111-8111-111111111111'),('22222222-2222-4222-8222-222222222222');`,
    );
    const sql = (
      await readFile(new URL("../supabase/schema.sql", import.meta.url), "utf8")
    ).replace(/alter publication supabase_realtime[^;]+;/, "");
    await db.exec(sql);
    await db.exec(
      `set role authenticated; set request.jwt.claim.sub='11111111-1111-4111-8111-111111111111'; select public.initialize_tracker(); select public.initialize_tracker();`,
    );
    assert.equal(
      (await db.query("select count(*)::int as n from public.categories"))
        .rows[0].n,
      8,
    );
    const category = (await db.query("select id from categories limit 1"))
      .rows[0].id;
    await db.exec("reset role");
    await db.exec(
      await readFile(
        new URL("../supabase/hybrid.sql", import.meta.url),
        "utf8",
      ),
    );
    await db.exec(
      (await readFile("supabase/trackers.sql", "utf8")).replace(
        /alter publication supabase_realtime[^;]+;/,
        "",
      ),
    );
    await db.exec("set role authenticated");
    const pull = async (cursor = 0) =>
      (await db.query("select penny_changes(auth.uid(), $1) as page", [cursor]))
        .rows[0].page;
    const start = await pull();
    assert.equal(start.changes.length, 8);
    assert.deepEqual((await pull(start.cursor)).changes, []);
    assert.ok(
      (await db.query("select penny_database_bytes() as size")).rows[0].size >
        0,
    );
    const id = crypto.randomUUID();
    const entry = {
      id,
      title: "Offline test",
      category_id: category,
      amount: 2200,
      date: "2026-01-03",
      payment: "UPI",
      note: "",
    };
    const write = async (before, after) =>
      (
        await db.query(
          "select penny_write(auth.uid(),'expenses',$1,$2,$3) as ok",
          [id, before, after],
        )
      ).rows[0].ok;
    assert.equal(await write(null, entry), true);
    const one = await pull(start.cursor);
    assert.equal(one.changes.length, 1);
    assert.equal(one.changes[0].row.amount, 2200);
    assert.equal(await write(null, entry), true);
    assert.deepEqual((await pull(one.cursor)).changes, []);
    const edited = { ...entry, amount: 2300 };
    assert.equal(await write(entry, edited), true);
    assert.equal(await write(entry, { ...edited, amount: 2400 }), false);
    assert.equal(await write(entry, null), false);
    assert.equal(await write(edited, null), true);
    assert.equal(await write(edited, null), true);
    assert.equal(await write(edited, entry), false);
    assert.deepEqual((await pull(one.cursor)).changes, [
      { id, table: "expenses", row: null },
    ]);
    await assert.rejects(db.query("delete from penny_sync.latest"));
    await assert.rejects(
      db.query(
        "select penny_write('22222222-2222-4222-8222-222222222222','expenses',$1,null,null)",
        [id],
      ),
    );
    await db.query(
      `insert into recurring(title,user_id,amount,category_id,next_date,day_of_month) values ('Monthly test',auth.uid(),12345,$1,'2024-01-31',31)`,
      [category],
    );
    await db.exec("select post_due_recurring();");
    const first = (await db.query("select count(*)::int n from expenses"))
      .rows[0].n;
    assert.ok(first > 2);
    await db.exec("select post_due_recurring();");
    assert.equal(
      (await db.query("select count(*)::int n from expenses")).rows[0].n,
      first,
    );
    const dates = (
      await db.query(
        "select date::text from expenses where date between '2024-01-01' and '2024-03-31' order by date",
      )
    ).rows.map((x) => x.date);
    assert.deepEqual(dates, ["2024-01-31", "2024-02-29", "2024-03-31"]);
    const trip = (
      await db.query(
        "insert into trackers(name,user_id) values ('Trip',auth.uid()) returning id",
      )
    ).rows[0].id;
    await db.exec(
      `set request.jwt.claim.sub='22222222-2222-4222-8222-222222222222'; select initialize_tracker();`,
    );
    assert.equal((await db.query("select * from trackers")).rows.length, 0);
    await assert.rejects(
      db.query(
        "insert into expenses(title,user_id,amount,date,category_id,tracker_id) select 'Other',auth.uid(),100,current_date,id,$1 from categories limit 1",
        [trip],
      ),
    );
    assert.equal((await pull()).changes.length, 8);
    assert.equal(
      (await db.query("select count(*)::int n from expenses")).rows[0].n,
      0,
    );
    await assert.rejects(
      db.query(
        `insert into expenses(title,user_id,amount,date,category_id) values ('Cross-account',auth.uid(),100,current_date,$1)`,
        [category],
      ),
    );
    await assert.rejects(
      db.query(
        `insert into expenses(title,user_id,amount,date,category_id) values ('Spoof owner','11111111-1111-4111-8111-111111111111',100,current_date,$1)`,
        [category],
      ),
    );
    await db.exec("reset role; set role anon;");
    await assert.rejects(db.query("select penny_changes(null,0)"));
    await assert.rejects(db.query("select * from expenses"));
  } finally {
    await db.close();
  }
});
