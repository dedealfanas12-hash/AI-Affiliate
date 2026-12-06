-- FASE 4: konsep video dan naskah. Aman dijalankan ulang; tidak menyentuh tabel lama.
create table if not exists public.video_concepts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  product_id uuid not null references public.products on delete cascade,
  style text not null check (char_length(style) between 2 and 100),
  hook text not null check (char_length(hook) between 3 and 300),
  storyline text not null check (char_length(storyline) between 10 and 1200),
  format text not null default '9:16' check (format in ('9:16','1:1','16:9')),
  duration_sec integer not null default 20 check (duration_sec between 5 and 180),
  status text not null default 'draft' check (status in ('draft','approved','rejected')),
  created_at timestamptz not null default now()
);
create table if not exists public.scripts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  concept_id uuid not null references public.video_concepts on delete cascade,
  variant text not null check (variant in ('A','B')),
  voiceover text not null check (char_length(voiceover) between 10 and 1500),
  cta text not null check (char_length(cta) between 2 and 200),
  status text not null default 'draft' check (status in ('draft','approved')),
  created_at timestamptz not null default now()
);
create index if not exists video_concepts_product_idx on public.video_concepts (product_id, created_at desc);
create index if not exists scripts_concept_idx on public.scripts (concept_id);

do $$
declare t text;
begin
  foreach t in array array['video_concepts','scripts'] loop
    execute format('alter table public.%I enable row level security', t);
    if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = t and policyname = 'owner_all') then
      execute format('create policy owner_all on public.%I for all using (owner_id = auth.uid()) with check (owner_id = auth.uid())', t);
    end if;
  end loop;
end $$;
