-- Run once after hybrid.sql. A tracker groups expenses across calendar months.
create table public.trackers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check(length(trim(name)) between 1 and 100),
  budget bigint check(budget between 1 and 100000000000),
  unique(id,user_id), unique(user_id,name)
);
alter table public.trackers enable row level security;
create policy owner_trackers on public.trackers for all to authenticated
  using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
revoke all on public.trackers from public,anon;
grant select,insert,update,delete on public.trackers to authenticated;
alter table public.expenses add column tracker_id uuid,
  add constraint expenses_tracker_owner foreign key(tracker_id,user_id) references public.trackers(id,user_id);
create index expenses_tracker_owner_idx on public.expenses(tracker_id,user_id);
create trigger penny_change after insert or update or delete on public.trackers
  for each row execute function penny_sync.stamp();
alter publication supabase_realtime add table public.trackers;

-- The join and cursor share one snapshot. A missing row is a deletion.
create or replace function public.penny_changes(account uuid, since_revision bigint)
returns jsonb language sql stable security invoker set search_path='' as $$
  with batch as materialized (
    select * from penny_sync.latest
    where user_id=(select auth.uid()) and user_id=account and revision>since_revision
    order by revision limit 500
  )
  select jsonb_build_object('account',auth.uid(),'cursor',coalesce(max(b.revision),since_revision),
    'changes',coalesce(jsonb_agg(jsonb_build_object(
      'table',b.kind,'id',b.item_id,'row',coalesce(to_jsonb(e),to_jsonb(c),to_jsonb(r),to_jsonb(m),to_jsonb(t))
    ) order by b.revision),'[]'::jsonb))
  from batch b
  left join public.expenses e on b.kind='expenses' and e.id=b.item_id and e.user_id=b.user_id
  left join public.categories c on b.kind='categories' and c.id=b.item_id and c.user_id=b.user_id
  left join public.recurring r on b.kind='recurring' and r.id=b.item_id and r.user_id=b.user_id
  left join public.trackers t on b.kind='trackers' and t.id=b.item_id and t.user_id=b.user_id
  left join public.budgets m on b.kind='budgets' and m.id=b.item_id and m.user_id=b.user_id
$$;

-- Compare the original editable fields at write time. Retry of a successful
-- request is a no-op. Never overwrite a newer edit or resurrect a deletion.
create or replace function public.penny_write(account uuid, kind text, item uuid, original jsonb, desired jsonb)
returns boolean language plpgsql security invoker set search_path='' as $$
declare current_row jsonb; cols text; saved jsonb;
begin
  if auth.uid() is null or account is distinct from auth.uid() then raise exception 'Account changed'; end if;
  cols:=case kind when 'expenses' then 'title,amount,date,category_id,payment,note,tracker_id'
    when 'trackers' then 'name,budget'
    when 'categories' then 'name,icon,color'
    when 'budgets' then 'month,amount'
    when 'recurring' then 'title,amount,category_id,payment,next_date,day_of_month,active' end;
  if cols is null then raise exception 'Unknown record type'; end if;
  -- The session supplies ownership. Ignore client-provided server metadata.
  desired:=desired - array['user_id','recurring_id','recurrence_date'];
  execute format('select to_jsonb(x) from public.%I x where id=$1 and user_id=$2 for update',kind)
    into current_row using item,account;
  -- Pre-upgrade offline edits omit the new field. Preserve any existing link.
  if kind='expenses' then
    if original is not null and not (original ? 'tracker_id') then
      original:=original || jsonb_build_object('tracker_id',null);
    end if;
    if desired is not null and not (desired ? 'tracker_id') then
      desired:=desired || jsonb_build_object('tracker_id',current_row->'tracker_id');
    end if;
  end if;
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
