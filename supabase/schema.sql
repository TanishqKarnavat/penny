-- Run once in the Supabase SQL editor. No service-role key is used in the app.
create table public.categories (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 name text not null check(length(trim(name)) between 1 and 100), icon text not null default 'Shapes', color text not null default '#467c68',
 unique(id,user_id), unique(user_id,name)
);
create table public.recurring (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 title text not null check(length(trim(title)) between 1 and 100), amount bigint not null check(amount>0 and amount<=100000000000),
 category_id uuid not null, payment text not null default 'UPI', next_date date not null,
 day_of_month integer not null check(day_of_month between 1 and 31), active boolean not null default true,
 unique(id,user_id), foreign key(category_id,user_id) references public.categories(id,user_id)
);
create table public.expenses (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 title text not null check(length(trim(title)) between 1 and 100), amount bigint not null check(amount>0 and amount<=100000000000),
 date date not null, category_id uuid not null, payment text not null default 'UPI', note text not null default '' check(length(note)<=1000),
 recurring_id uuid, recurrence_date date,
 foreign key(category_id,user_id) references public.categories(id,user_id),
 unique(recurring_id,recurrence_date)
);
-- Recurrence ID intentionally remains as historical metadata if a schedule is deleted.
create table public.budgets (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 month text not null check(month ~ '^\d{4}-(0[1-9]|1[0-2])$'), amount bigint not null check(amount>0 and amount<=100000000000), unique(user_id,month)
);
create index expenses_user_date on public.expenses(user_id,date);
create index recurring_user_date on public.recurring(user_id,next_date);
alter table public.categories enable row level security;
alter table public.expenses enable row level security;
alter table public.budgets enable row level security;
alter table public.recurring enable row level security;
create policy owner_categories on public.categories for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create policy owner_expenses on public.expenses for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create policy owner_budgets on public.budgets for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create policy owner_recurring on public.recurring for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
grant select,insert,update,delete on public.categories,public.expenses,public.budgets,public.recurring to authenticated;
revoke all on public.categories,public.expenses,public.budgets,public.recurring from anon;
create or replace function public.initialize_tracker() returns void language plpgsql security invoker set search_path=public as $$
begin
 if auth.uid() is null then raise exception 'Sign in first'; end if;
 -- Serialize initialization across devices, without re-adding deliberately removed categories.
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
 if not exists(select 1 from public.categories where user_id=auth.uid()) then
 insert into public.categories(user_id,name,icon,color) values
 (auth.uid(),'Food & drinks','Utensils','#467c68'),(auth.uid(),'Shopping','ShoppingBag','#e5aa59'),
 (auth.uid(),'Transport','Car','#8b83c4'),(auth.uid(),'Home & bills','House','#df8878'),
 (auth.uid(),'Entertainment','Clapperboard','#72a9b3'),(auth.uid(),'Health','HeartPulse','#8fa45e'),
 (auth.uid(),'Travel','Plane','#7990bf'),(auth.uid(),'Other','Shapes','#b082a3');
 end if;
end $$;
create or replace function public.post_due_recurring() returns void language plpgsql security invoker set search_path=public as $$
declare r public.recurring%rowtype; due date; first_next date; last_next date; today date := (now() at time zone 'Asia/Kolkata')::date; iterations integer;
begin
 if auth.uid() is null then raise exception 'Sign in first'; end if;
 for r in select * from public.recurring where user_id=auth.uid() and active and next_date<=today for update loop
  due:=r.next_date; iterations:=0;
  while due<=today loop
   if iterations>=1200 then raise exception 'Recurring start date is more than 100 years ago'; end if;
   insert into public.expenses(user_id,title,amount,date,category_id,payment,note,recurring_id,recurrence_date)
   values(auth.uid(),r.title,r.amount,due,r.category_id,r.payment,'Recurring monthly expense',r.id,due) on conflict(recurring_id,recurrence_date) do nothing;
   first_next:=(date_trunc('month',due)+interval '1 month')::date;
   last_next:=(first_next+interval '1 month'-interval '1 day')::date;
   due:=first_next+(least(r.day_of_month,extract(day from last_next)::integer)-1);
   iterations:=iterations+1;
  end loop;
  update public.recurring set next_date=due where id=r.id;
 end loop;
end $$;
revoke execute on function public.initialize_tracker() from public,anon;
revoke execute on function public.post_due_recurring() from public,anon;
grant execute on function public.initialize_tracker() to authenticated;
grant execute on function public.post_due_recurring() to authenticated;
-- Polling and focus refresh work even if Realtime is unavailable.
alter publication supabase_realtime add table public.categories,public.expenses,public.budgets,public.recurring;
