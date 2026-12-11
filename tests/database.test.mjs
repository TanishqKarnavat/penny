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
    await db.exec(
      `set request.jwt.claim.sub='22222222-2222-4222-8222-222222222222'; select initialize_tracker();`,
    );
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
    await assert.rejects(db.query("select * from expenses"));
  } finally {
    await db.close();
  }
});
