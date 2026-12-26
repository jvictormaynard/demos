-- An invented booking app, the way AI builders often leave it. Seven things are wrong.

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text,
  phone text,
  role text not null default 'customer',
  credits int not null default 0
);
alter table public.profiles enable row level security;
create policy "Users can view own profile" on public.profiles for select using (auth.uid() = id);
create policy "Users can update own profile" on public.profiles for update using (auth.uid() = id);

create table public.services (
  id bigint primary key generated always as identity,
  name text not null,
  price_cents int not null
);
alter table public.services enable row level security;
create policy "Services are public" on public.services for select using (true);

create table public.bookings (
  id bigint primary key generated always as identity,
  user_id uuid not null references auth.users,
  service_id bigint not null references public.services,
  starts_at timestamptz not null,
  notes text
);
alter table public.bookings enable row level security;
create policy "Own bookings" on public.bookings for select to authenticated using ((select auth.uid()) = user_id);
create policy "Book for myself" on public.bookings for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Change my booking" on public.bookings for update to authenticated using ((select auth.uid()) = user_id) with check (true);
create policy "Staff can manage" on public.bookings for all to authenticated
  using ((auth.jwt() -> 'user_metadata' ->> 'role') = 'staff');

create table public.messages (
  id bigint primary key generated always as identity,
  booking_id bigint references public.bookings,
  body text not null
);
create policy "Only the people in the booking" on public.messages for select
  using (exists (select 1 from public.bookings b where b.id = booking_id));

create table public.invoices (
  id bigint primary key generated always as identity,
  user_id uuid not null references auth.users,
  total_cents int not null,
  paid boolean not null default false
);
alter table public.invoices enable row level security;
create policy "Logged in users" on public.invoices for all to authenticated using (auth.uid() is not null);

create view public.customer_totals as
  select p.full_name, p.phone, sum(i.total_cents) as spent
  from public.profiles p join public.invoices i on i.user_id = p.id
  group by p.id;

create function public.add_credits(person uuid, amount int) returns void language sql security definer as $$
  update public.profiles set credits = credits + amount where id = person;
$$;
