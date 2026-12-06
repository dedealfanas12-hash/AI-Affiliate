-- FASE 3: tabel produk. Aman dijalankan ulang; tidak menyentuh tabel Fase 1.
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  marketplace text not null check (marketplace in ('tiktok_shop','shopee','tokopedia','lainnya')),
  title text not null check (char_length(title) between 1 and 200),
  url text check (url is null or char_length(url) <= 500),
  category text check (category is null or char_length(category) <= 100),
  price_idr numeric(14,2) check (price_idr is null or price_idr >= 0),
  commission_pct numeric(5,2) check (commission_pct is null or commission_pct between 0 and 100),
  rating numeric(3,2) check (rating is null or rating between 0 and 5),
  review_count integer check (review_count is null or review_count >= 0),
  sold_count integer check (sold_count is null or sold_count >= 0),
  data_basis text not null default 'actual' check (data_basis in ('actual','estimate')),
  source text not null default 'manual' check (source in ('manual','csv')),
  created_at timestamptz not null default now()
);
create index if not exists products_owner_idx on public.products (owner_id, created_at desc);
alter table public.products enable row level security;
drop policy if exists owner_all on public.products;
create policy owner_all on public.products for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
