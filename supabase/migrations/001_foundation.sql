-- FASE 1: tabel dasar. Jalankan di Supabase > SQL Editor.
create extension if not exists pgcrypto;

create table public.user_settings (
  user_id uuid primary key references auth.users on delete cascade,
  monthly_budget_idr integer not null default 150000 check (monthly_budget_idr >= 0),
  autonomous_mode boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.agents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users on delete cascade,
  code text not null,
  name text not null,
  role text not null,
  status text not null default 'idle' check (status in ('idle','working','paused','error')),
  created_at timestamptz not null default now(),
  unique (owner_id, code)
);

create table public.agent_tasks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users on delete cascade,
  agent_id uuid not null references public.agents on delete cascade,
  title text not null,
  status text not null default 'pending' check (status in ('pending','running','done','failed')),
  created_at timestamptz not null default now()
);

create table public.agent_logs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users on delete cascade,
  agent_id uuid references public.agents on delete set null,
  level text not null default 'info' check (level in ('info','warn','error')),
  message text not null,
  created_at timestamptz not null default now()
);

create table public.approval_requests (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users on delete cascade,
  kind text not null,
  summary text not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);

create table public.api_usage (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users on delete cascade,
  service text not null,
  cost_idr numeric(12,2) not null default 0 check (cost_idr >= 0),
  note text,
  created_at timestamptz not null default now()
);

-- Row Level Security: setiap pengguna hanya melihat data miliknya sendiri.
alter table public.user_settings enable row level security;
create policy owner_all on public.user_settings for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

do $$
declare t text;
begin
  foreach t in array array['agents','agent_tasks','agent_logs','approval_requests','api_usage'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy owner_all on public.%I for all using (owner_id = auth.uid()) with check (owner_id = auth.uid())', t);
  end loop;
end $$;

-- Saat pengguna mendaftar: buat pengaturan awal + 14 agent.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.user_settings (user_id) values (new.id);
  insert into public.agents (owner_id, code, name, role) values
    (new.id,'master','Master Agent','Mengatur semua agent dan prioritas kerja'),
    (new.id,'research','Product Research Agent','Mencari produk dan tren'),
    (new.id,'analyst','Product Analyst Agent','Menilai peluang produk (skor 0-100)'),
    (new.id,'competitor','Competitor Analyst Agent','Mempelajari konten pesaing'),
    (new.id,'creative','Creative Director Agent','Menentukan gaya dan konsep video'),
    (new.id,'scriptwriter','Scriptwriter Agent','Menulis naskah dan voice-over'),
    (new.id,'visual','Visual Generator Agent','Menyiapkan visual video'),
    (new.id,'voice','Voice Agent','Membuat suara voice-over'),
    (new.id,'editor','Video Editor Agent','Menyusun video akhir'),
    (new.id,'qc','Quality Control Agent','Memeriksa hasil sebelum tayang'),
    (new.id,'publisher','Publisher Agent','Menyiapkan caption dan jadwal tayang'),
    (new.id,'performance','Performance Analyst Agent','Membaca performa konten'),
    (new.id,'learning','Learning Agent','Memberi saran strategi berikutnya'),
    (new.id,'cost','Cost Controller Agent','Menjaga biaya di bawah anggaran');
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
