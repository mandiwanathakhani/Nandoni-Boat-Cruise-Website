-- NANDONI BOAT CRUISE — Supabase schema
-- Run in Supabase SQL editor (or `supabase db push`). Safe to re-run.

create extension if not exists pgcrypto;

-- ───────────── Tables ─────────────
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz default now()
);

create table if not exists public.experiences (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('jetski','cruise','quad')),
  slug text unique not null,
  name text not null,
  tagline text default '',
  description text default '',
  -- [{"minutes":30,"price":650}, ...]  price = per participant, in `currency`
  durations jsonb not null default '[]',
  -- ["09:00","11:00", ...] start times offered each day
  slot_times text[] not null default '{}',
  -- max participants that can be booked on one start time (fleet capacity)
  capacity_per_slot int not null default 8 check (capacity_per_slot > 0),
  max_per_booking int not null default 6 check (max_per_booking > 0),
  min_age int default 16,
  currency text not null default 'ZAR',
  image_url text,
  video_url text,
  active boolean not null default true,
  sort_order int default 0,
  created_at timestamptz default now()
);

-- Upgrade path for databases created before quad bikes were added
alter table public.experiences drop constraint if exists experiences_category_check;
alter table public.experiences add constraint experiences_category_check check (category in ('jetski','cruise','quad'));

create table if not exists public.blocked_dates (
  id uuid primary key default gen_random_uuid(),
  experience_id uuid references public.experiences(id) on delete cascade, -- null = all experiences
  day date not null,
  slot_time text,                                                         -- null = whole day
  reason text default '',
  unique nulls not distinct (experience_id, day, slot_time)
);

create sequence if not exists public.booking_ref_seq start 1001;

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  reference text unique not null,
  experience_id uuid not null references public.experiences(id),
  day date not null,
  slot_time text not null,
  duration_minutes int not null,
  participants int not null check (participants > 0),
  total_price numeric(10,2) not null,
  currency text not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected','cancelled')),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid','pending','paid','refunded')),
  customer_name text not null,
  customer_email text not null,
  customer_phone text not null,
  notes text default '',
  created_at timestamptz default now()
);
create index if not exists bookings_slot_idx on public.bookings (experience_id, day, slot_time);

create table if not exists public.testimonials (
  id uuid primary key default gen_random_uuid(),
  author text not null,
  location text default '',
  rating int not null check (rating between 1 and 5),
  body text not null,
  photo_url text,
  is_sample boolean not null default true,   -- shown with a "sample review" label
  published boolean not null default true,
  created_at timestamptz default now()
);

-- ───────────── Helpers ─────────────
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- ───────────── Row level security ─────────────
alter table public.admins        enable row level security;
alter table public.experiences   enable row level security;
alter table public.blocked_dates enable row level security;
alter table public.bookings      enable row level security;
alter table public.testimonials  enable row level security;

drop policy if exists "admins self read" on public.admins;
create policy "admins self read" on public.admins for select using (user_id = auth.uid());

drop policy if exists "experiences public read" on public.experiences;
create policy "experiences public read" on public.experiences for select using (active or public.is_admin());
drop policy if exists "experiences admin write" on public.experiences;
create policy "experiences admin write" on public.experiences for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "blocked public read" on public.blocked_dates;
create policy "blocked public read" on public.blocked_dates for select using (true);
drop policy if exists "blocked admin write" on public.blocked_dates;
create policy "blocked admin write" on public.blocked_dates for all using (public.is_admin()) with check (public.is_admin());

-- Bookings: nobody reads/writes directly except admins. Customers go through create_booking().
drop policy if exists "bookings admin all" on public.bookings;
create policy "bookings admin all" on public.bookings for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "testimonials public read" on public.testimonials;
create policy "testimonials public read" on public.testimonials for select using (published or public.is_admin());
drop policy if exists "testimonials admin write" on public.testimonials;
create policy "testimonials admin write" on public.testimonials for all using (public.is_admin()) with check (public.is_admin());

-- ───────────── Availability ─────────────
-- Remaining seats per slot for one experience on one day (pending + approved count as taken).
create or replace function public.get_availability(p_experience uuid, p_day date)
returns table (slot_time text, remaining int)
language sql stable security definer set search_path = public as $$
  select s.t as slot_time,
         case
           when p_day < current_date then 0
           when exists (select 1 from blocked_dates b
                        where b.day = p_day
                          and (b.experience_id is null or b.experience_id = e.id)
                          and (b.slot_time is null or b.slot_time = s.t)) then 0
           else greatest(0, e.capacity_per_slot - coalesce((
                  select sum(k.participants) from bookings k
                  where k.experience_id = e.id and k.day = p_day and k.slot_time = s.t
                    and k.status in ('pending','approved')), 0))::int
         end as remaining
  from experiences e, unnest(e.slot_times) as s(t)
  where e.id = p_experience and e.active
  order by s.t;
$$;
grant execute on function public.get_availability(uuid, date) to anon, authenticated;

-- ───────────── Create booking (the ONLY customer write path) ─────────────
-- Price is recomputed on the server; availability is re-checked under an advisory lock,
-- so two people can never take the same last seats.
create or replace function public.create_booking(
  p_experience uuid, p_day date, p_slot text, p_duration int, p_participants int,
  p_name text, p_email text, p_phone text, p_notes text default ''
) returns table (reference text, status text, total_price numeric, currency text)
language plpgsql security definer set search_path = public as $$
declare
  e experiences%rowtype;
  unit numeric;
  remaining int;
  ref text;
  total numeric;
begin
  if length(trim(coalesce(p_name,''))) < 2 then raise exception 'Please enter your full name' using errcode='P0001'; end if;
  if p_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Please enter a valid email address' using errcode='P0001'; end if;
  if p_phone !~ '^[0-9 +()\-]{7,20}$' then raise exception 'Please enter a valid contact number' using errcode='P0001'; end if;

  select * into e from experiences where id = p_experience and active;
  if not found then raise exception 'This experience is not available' using errcode='P0001'; end if;
  if not (p_slot = any(e.slot_times)) then raise exception 'Invalid time slot' using errcode='P0001'; end if;
  if p_day < current_date then raise exception 'Date is in the past' using errcode='P0001'; end if;
  if p_participants < 1 or p_participants > e.max_per_booking then
    raise exception 'Participants must be between 1 and %', e.max_per_booking using errcode='P0001';
  end if;

  select (d->>'price')::numeric into unit
  from jsonb_array_elements(e.durations) d where (d->>'minutes')::int = p_duration;
  if unit is null then raise exception 'Invalid duration' using errcode='P0001'; end if;

  perform pg_advisory_xact_lock(hashtext(e.id::text || p_day::text || p_slot));

  select a.remaining into remaining from get_availability(e.id, p_day) a where a.slot_time = p_slot;
  if remaining is null or remaining < p_participants then
    raise exception 'Sorry, that time slot no longer has enough space. Please choose another.' using errcode='P0001';
  end if;

  total := unit * p_participants;
  ref := 'NBC-' || nextval('booking_ref_seq') || '-' || upper(substr(encode(gen_random_bytes(3),'hex'),1,4));

  insert into bookings (reference, experience_id, day, slot_time, duration_minutes, participants, total_price, currency,
                        customer_name, customer_email, customer_phone, notes)
  values (ref, e.id, p_day, p_slot, p_duration, p_participants, total, e.currency,
          trim(p_name), lower(trim(p_email)), trim(p_phone), left(coalesce(p_notes,''), 500));

  return query select ref, 'pending'::text, total, e.currency;
end $$;
grant execute on function public.create_booking(uuid,date,text,int,int,text,text,text,text) to anon, authenticated;

-- ───────────── Admin statistics ─────────────
create or replace function public.admin_stats() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  select jsonb_build_object(
    'total',      count(*),
    'pending',    count(*) filter (where status='pending'),
    'approved',   count(*) filter (where status='approved'),
    'rejected',   count(*) filter (where status='rejected'),
    'revenue',    coalesce(sum(total_price) filter (where status='approved'),0),
    'participants', coalesce(sum(participants) filter (where status='approved'),0),
    'by_day', (select coalesce(jsonb_agg(x order by x->>'day'),'[]') from (
                 select jsonb_build_object('day', created_at::date, 'bookings', count(*)) x
                 from bookings where created_at > now() - interval '14 days' group by created_at::date) q),
    'by_experience', (select coalesce(jsonb_agg(jsonb_build_object('name', e.name, 'bookings', c)),'[]') from (
                 select experience_id, count(*) c from bookings group by experience_id) b join experiences e on e.id=b.experience_id)
  ) into r from bookings;
  return r;
end $$;
grant execute on function public.admin_stats() to authenticated;

-- ───────────── Seed data (placeholder prices — edit in the admin dashboard) ─────────────
insert into public.experiences (category, slug, name, tagline, description, durations, slot_times, capacity_per_slot, max_per_booking, min_age, image_url, video_url, sort_order) values
('jetski','dam-runner','Jet Skis','Your first taste of speed',
 'A guided introduction on our fleet of premium jet skis. Learn the controls, carve wide turns and feel the open water.',
 '[{"minutes":30,"price":800}]','{08:30,10:30,13:00,15:30}',6,4,0,'assets/img/jetski-lineup.jpg','assets/video/jetski-hover.mp4',1),
('cruise','sunset-sail','Boat Cruise','Drink in the light',
 'Relax on a boat cruise across the water with friends and family.',
 '[{"minutes":30,"price":350}]','{16:00,17:00}',24,12,0,'assets/img/cruise-golden.jpg','',3),
on conflict (slug) do nothing;

insert into public.experiences (category, slug, name, tagline, description, durations, slot_times, capacity_per_slot, max_per_booking, min_age, image_url, sort_order) values
('quad','trail-explorer','Trail Explorer','Dust, dirt and open views',
 'A guided quad bike ride along the shoreline trails with plenty of stops for photos. Suitable for first-timers.',
 '[{"minutes":30,"price":400}]','{08:00,10:00,14:00,16:00}',8,4,0,'assets/img/quad-trail.jpg',5)
on conflict (slug) do nothing;

insert into public.testimonials (author, location, rating, body, is_sample) values
('Sample Reviewer A','Johannesburg',5,'Sample review — the jet ski circuit was the highlight of our trip. Replace with a real customer review.',true),
('Sample Reviewer B','Polokwane',5,'Sample review — golden hour on the water was unforgettable. Replace with a real customer review.',true),
('Sample Reviewer C','Thohoyandou',4,'Sample review — friendly crew and a very smooth booking. Replace with a real customer review.',true)
on conflict do nothing;

-- ───────────── Make yourself admin ─────────────
-- 1) Create a user in Supabase → Authentication → Users.
-- 2) Then run:  insert into public.admins (user_id) select id from auth.users where email = 'you@example.com';
