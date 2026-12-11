-- Apply once after schema.sql. Existing tracker rows are never rewritten.
create index expenses_category_owner on public.expenses(category_id,user_id);
create index recurring_category_owner on public.recurring(category_id,user_id);
create schema penny_sync;
revoke all on schema penny_sync from public,anon;
grant usage on schema penny_sync to authenticated;
create sequence penny_sync.revision;
create table penny_sync.latest (
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null, item_id uuid not null, revision bigint not null,
  primary key (user_id,kind,item_id)
);
create index latest_changes on penny_sync.latest(user_id,revision);
alter table penny_sync.latest enable row level security;
create policy read_own on penny_sync.latest for select to authenticated
  using (user_id=(select auth.uid()));
revoke all on penny_sync.latest from public,anon,authenticated;
grant select on penny_sync.latest to authenticated;

-- Only the trigger can stamp the private index. Keep a key after deletion,
-- never a duplicate of the expense. Serialize assignment through commit so
-- a late concurrent writer can't be missed by a device's cursor.
create function penny_sync.stamp() returns trigger language plpgsql
security definer set search_path='' as $$
declare owner_id uuid; item uuid;
begin
  if tg_op='DELETE' then
    owner_id:=old.user_id; item:=old.id;
    if not exists(select 1 from auth.users where id=owner_id) then return null; end if;
  else
    if tg_op='UPDATE' and (new.id<>old.id or new.user_id<>old.user_id)
      then raise exception 'Record identity cannot change'; end if;
    owner_id:=new.user_id; item:=new.id;
  end if;
  perform pg_advisory_xact_lock(hashtextextended(owner_id::text,1));
  insert into penny_sync.latest values(owner_id,tg_table_name,item,nextval('penny_sync.revision'))
  on conflict (user_id,kind,item_id) do update set revision=excluded.revision;
  return null;
end $$;
revoke all on function penny_sync.stamp() from public,anon,authenticated;

-- Install triggers before backfill in the same transaction.
do $$
declare t text;
begin
  foreach t in array array['categories','recurring','expenses','budgets'] loop
    execute format('create trigger penny_change after insert or update or delete on public.%I
      for each row execute function penny_sync.stamp()',t);
    execute format('insert into penny_sync.latest select user_id,%L,id,nextval(''penny_sync.revision'') from public.%I',t,t);
  end loop;
end $$;

-- The join and cursor share one snapshot. A missing row is a deletion.
create function public.penny_changes(account uuid, since_revision bigint)
returns jsonb language sql stable security invoker set search_path='' as $$
  with batch as materialized (
    select * from penny_sync.latest
    where user_id=(select auth.uid()) and user_id=account and revision>since_revision
    order by revision limit 500
  )
  select jsonb_build_object('account',auth.uid(),'cursor',coalesce(max(b.revision),since_revision),
    'changes',coalesce(jsonb_agg(jsonb_build_object(
      'table',b.kind,'id',b.item_id,'row',coalesce(to_jsonb(e),to_jsonb(c),to_jsonb(r),to_jsonb(m))
    ) order by b.revision),'[]'::jsonb))
  from batch b
  left join public.expenses e on b.kind='expenses' and e.id=b.item_id and e.user_id=b.user_id
  left join public.categories c on b.kind='categories' and c.id=b.item_id and c.user_id=b.user_id
  left join public.recurring r on b.kind='recurring' and r.id=b.item_id and r.user_id=b.user_id
  left join public.budgets m on b.kind='budgets' and m.id=b.item_id and m.user_id=b.user_id
$$;

-- Compare the original editable fields at write time. Retry of a successful
-- request is a no-op. Never overwrite a newer edit or resurrect a deletion.
create function public.penny_write(account uuid, kind text, item uuid, original jsonb, desired jsonb)
returns boolean language plpgsql security invoker set search_path='' as $$
declare current_row jsonb; cols text; saved jsonb;
begin
  if auth.uid() is null or account is distinct from auth.uid() then raise exception 'Account changed'; end if;
  cols:=case kind when 'expenses' then 'title,amount,date,category_id,payment,note'
    when 'categories' then 'name,icon,color'
    when 'budgets' then 'month,amount'
    when 'recurring' then 'title,amount,category_id,payment,next_date,day_of_month,active' end;
  if cols is null then raise exception 'Unknown record type'; end if;
  execute format('select to_jsonb(x) from public.%I x where id=$1 and user_id=$2 for update',kind)
    into current_row using item,account;
  saved:=current_row - array['user_id','recurring_id','recurrence_date'];
  if saved is not distinct from (desired - array['user_id','recurring_id','recurrence_date']) then return true; end if;
  if saved is distinct from (original - array['user_id','recurring_id','recurrence_date']) then return false; end if;
  if desired is null then
    execute format('delete from public.%I where id=$1 and user_id=$2',kind) using item,account;
  elsif current_row is null then
    execute format('insert into public.%I(id,user_id,%s)
      select $1,$2,%s from jsonb_populate_record(null::public.%I,$3)',kind,cols,cols,kind)
      using item,account,desired;
  else
    execute format('update public.%I set (%s)=(select %s from jsonb_populate_record(null::public.%I,$3))
      where id=$1 and user_id=$2',kind,cols,cols,kind) using item,account,desired;
  end if;
  return true;
end $$;

create function public.penny_database_bytes() returns bigint language sql
  stable security invoker set search_path='' as $$
  select pg_database_size(current_database()) where auth.uid() is not null
$$;
revoke execute on function public.penny_changes(uuid,bigint),public.penny_write(uuid,text,uuid,jsonb,jsonb),
  public.penny_database_bytes() from public,anon;
grant execute on function public.penny_changes(uuid,bigint),public.penny_write(uuid,text,uuid,jsonb,jsonb),
  public.penny_database_bytes() to authenticated;
