-- Cat Connoisseur CMS: run this whole file once in Supabase (SQL Editor > New query > paste > Run).
-- Safe to run again: it only adds what is missing.
--
-- BEFORE RUNNING: replace OWNER_EMAIL_HERE (one place, below) with the email the owner will sign in with.
--
-- Roles
--   owner   everything, including team accounts
--   editor  cats, words, photos and publishing

-- 1. Team ---------------------------------------------------------------------------------
create table if not exists cms_users (
  email text primary key,
  name  text,
  role  text not null default 'editor' check (role in ('owner', 'editor')),
  added_at timestamptz default now()
);

insert into cms_users (email, name, role) values (lower('OWNER_EMAIL_HERE'), 'Owner', 'owner')
on conflict (email) do update set role = 'owner';

create or replace function cms_role() returns text
language sql stable security definer set search_path = public as $$
  select role from cms_users where lower(email) = lower(auth.email());
$$;
create or replace function cms_is_editor() returns boolean
language sql stable security definer set search_path = public as $$ select cms_role() is not null; $$;
create or replace function cms_is_owner() returns boolean
language sql stable security definer set search_path = public as $$ select cms_role() = 'owner'; $$;

-- 2. Content --------------------------------------------------------------------------------
-- One row per change. o = the original words (or the original photo path), t = what replaces them,
-- scope = '*' for everywhere they appear, or a page address such as '/about/' for that page only.
create table if not exists cms_edits (
  id bigint generated always as identity primary key,
  kind text not null default 'text' check (kind in ('text', 'image')),
  o text not null,
  t text not null,
  scope text not null default '*',
  page text,                                 -- the page it was changed from (for the activity list)
  updated_at timestamptz default now(),
  updated_by text,
  unique (kind, o, scope)
);

-- every save, so a change can be looked back on and undone
create table if not exists cms_history (
  id bigint generated always as identity primary key,
  kind text not null,
  o text not null,
  scope text not null,
  page text,
  before text,
  after text,                                -- null when the change was undone
  at timestamptz default now(),
  by text
);
create index if not exists cms_history_at on cms_history (at desc);

-- photos uploaded through the admin (the files themselves are in the "media" storage bucket)
create table if not exists cms_media (
  path text primary key,
  url text not null,
  name text,
  created_at timestamptz default now(),
  created_by text
);

-- publish requests and finished publishes
create table if not exists cms_publishes (
  id bigint generated always as identity primary key,
  requested_by text,
  status text not null default 'queued',     -- queued | done | failed
  edits int,
  created_at timestamptz default now()
);

-- 3. Security: only people on the team can read or change anything ----------------------------
alter table cms_users enable row level security;
alter table cms_edits enable row level security;
alter table cms_history enable row level security;
alter table cms_media enable row level security;
alter table cms_publishes enable row level security;

do $$ declare r record; begin
  for r in select policyname, tablename from pg_policies where schemaname = 'public' and tablename like 'cms_%' loop
    execute format('drop policy if exists %I on %I', r.policyname, r.tablename);
  end loop;
end $$;

create policy "team reads team" on cms_users for select to authenticated using (cms_is_editor());
create policy "owner manages team" on cms_users for all to authenticated using (cms_is_owner()) with check (cms_is_owner());
create policy "team edits" on cms_edits for all to authenticated using (cms_is_editor()) with check (cms_is_editor());
create policy "team history" on cms_history for all to authenticated using (cms_is_editor()) with check (cms_is_editor());
create policy "team media" on cms_media for all to authenticated using (cms_is_editor()) with check (cms_is_editor());
create policy "team publishes" on cms_publishes for all to authenticated using (cms_is_editor()) with check (cms_is_editor());

-- 4. Photo storage ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public) values ('media', 'media', true)
on conflict (id) do update set public = true;
drop policy if exists "public read media" on storage.objects;
create policy "public read media" on storage.objects for select using (bucket_id = 'media');
drop policy if exists "editors write media" on storage.objects;
create policy "editors write media" on storage.objects for insert to authenticated with check (bucket_id = 'media' and cms_is_editor());
drop policy if exists "editors update media" on storage.objects;
create policy "editors update media" on storage.objects for update to authenticated using (bucket_id = 'media' and cms_is_editor());
drop policy if exists "editors delete media" on storage.objects;
create policy "editors delete media" on storage.objects for delete to authenticated using (bucket_id = 'media' and cms_is_editor());

-- 5. Cats -----------------------------------------------------------------------------------
-- One row per cat. The website reads this table directly (anyone may read it), so a cat added in the editor shows on
-- the Home page and the Kittens page straight away. Only people on the team can add, change or remove a cat.
create table if not exists cats (
  id text primary key,                       -- short name used in links, e.g. "koko"
  name text not null,
  breed text not null check (breed in ('British Shorthair', 'British Longhair', 'Ragdoll')),
  colour text default '',
  sex text default '' check (sex in ('', 'Male', 'Female')),
  born text default '',                      -- as it should read on the card, e.g. "1 Nov 2026"
  status text not null default 'available' check (status in ('available', 'reserved', 'homed')),
  quote text default '',                     -- a line or two about its personality
  about text default '',                     -- a longer description for the cat's own page
  photos jsonb default '[]'::jsonb,          -- more photos for the cat's own page
  traits jsonb default '{}'::jsonb,          -- personality bars, 1 to 5: energy, curiosity, social, affection (the Purrfect Match scales)
  img text default '',                       -- photo address
  sort int default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  updated_by text
);
alter table cats enable row level security;
drop policy if exists "anyone reads cats" on cats;
create policy "anyone reads cats" on cats for select using (true);
drop policy if exists "team writes cats" on cats;
create policy "team writes cats" on cats for all to authenticated using (cms_is_editor()) with check (cms_is_editor());

-- the four cats on the website when the editor was set up (only added if the table is still empty)
insert into cats (id, name, breed, colour, status, img, sort)
select * from (values
  ('koko', 'KoKo', 'British Longhair', 'Blue Golden', 'available', 'assets/img/koko.jpg', 10),
  ('ruby', 'Ruby', 'British Longhair', 'Golden Bi-Colour', 'available', 'assets/img/ruby.jpg', 20),
  ('jasper', 'Jasper', 'British Longhair', 'Golden', 'available', 'assets/img/jasper.jpg', 30),
  ('jackson', 'Jackson', 'British Shorthair', '', 'homed', 'assets/img/jackson.jpg', 40)
) as v where not exists (select 1 from cats);

-- If the cats table was created before each cat had its own page, this adds the two new columns.
alter table public.cats add column if not exists about text default '';
alter table public.cats add column if not exists photos jsonb default '[]'::jsonb;
alter table public.cats add column if not exists traits jsonb default '{}'::jsonb;

-- Favourite things and likes for each cat's own page.
alter table public.cats add column if not exists loves text default '';
alter table public.cats add column if not exists likes integer not null default 0;

-- A visitor's like. Visitors cannot edit the cats table, so this one function adds or takes back a single like.
create or replace function public.like_cat(cat_id text, delta integer)
returns integer language sql security definer set search_path = public as $$
  update public.cats set likes = greatest(0, likes + case when delta < 0 then -1 else 1 end) where id = cat_id returning likes;
$$;
grant execute on function public.like_cat(text, integer) to anon, authenticated;

-- Extra photos of the first cats, taken from the client's Dropbox.
update public.cats set photos = '["assets/img/cats/koko-2.jpg","assets/img/cats/koko-3.jpg"]'::jsonb where id = 'koko' and photos = '[]'::jsonb;
update public.cats set photos = '["assets/img/cats/ruby-2.jpg","assets/img/cats/ruby-3.jpg"]'::jsonb where id = 'ruby' and photos = '[]'::jsonb;

-- First write-ups for the four starting cats (edit them in the website editor).
update public.cats set about = E'KoKo is a blue golden British Longhair with a pale, cream-soft ruff, a rosy nose and very round eyes. In most of our photos KoKo is sitting in the wooden wheel, looking straight down the lens.\nUp close it is the coat you notice first: long and plush, warm gold over a lighter undercoat, with white toes to finish.\nBlue golden is one of the softer shades in the golden family.' where id = 'koko' and coalesce(about, '') = '';
update public.cats set about = E'Ruby is a golden bi-colour British Longhair: a deep golden back and a long plume of a tail, set against a bright white chest.\nThe split between the two colours is what makes Ruby easy to spot in a room full of kittens, along with a pink nose and wide, watchful eyes.\nThat tail deserves its own mention. It is nearly as long as the rest of Ruby, and just as fluffy.' where id = 'ruby' and coalesce(about, '') = '';
update public.cats set about = E'Jasper is a golden British Longhair with a striped forehead, tufted ears and a thick white bib.\nWe photographed Jasper in the barrel of the cat tree, one paw already over the edge.\nThe gold is richest across the forehead and back, and fades to white down the chest and front.' where id = 'jasper' and coalesce(about, '') = '';
update public.cats set about = E'Jackson is a British Shorthair with the breed’s classic blue-grey coat: short, dense and plush, with copper eyes and full cheeks.\nJackson has already found a loving home.' where id = 'jackson' and coalesce(about, '') = '';
