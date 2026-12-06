# Daftar Perubahan (Fase 1 versi GitHub Pages + Supabase)

## Dihapus
- Folder `server/` (Express) dan seluruh ketergantungan frontend padanya (proxy `/api`).

## Diubah
- `web/vite.config.ts`: `base` dari `VITE_BASE`; proxy dihapus.
- `web/src/App.tsx`:
  - Navigasi memakai hash (`#/agents`), sehingga tidak ada 404 saat refresh. React Router tidak dipakai.
  - Overview memanggil Edge Function `integrations-status`.
  - Pesan error database tampil di Overview.
  - `emailRedirectTo` pada pendaftaran mengikuti alamat website.
  - Pesan "Supabase belum diatur" diperbarui.
- `web/src/lib/supabase.ts` dan `web/.env.example`: `VITE_SUPABASE_ANON_KEY` menjadi `VITE_SUPABASE_PUBLISHABLE_KEY`.
- `package.json` (root), `.gitignore`, dan `README.md`.

- `.gitignore`: ditambah `server/` agar folder server lama tidak pernah ikut ke GitHub. `README.md`: ditambah bagian "cek rahasia" sebelum mengunggah.

## Baru
- `.github/workflows/deploy.yml`: build dan deploy otomatis ke GitHub Pages.
- `supabase/functions/integrations-status/index.ts`: pengganti `/api/integrations`. Memeriksa token, tanpa service_role.
- `PERUBAHAN.md` (file ini).

## Tidak diubah
- `supabase/migrations/001_foundation.sql` (6 tabel, RLS, pembuat 14 agent). Jangan dijalankan ulang.
- Login/daftar, dashboard, mode gelap/terang, AI Agent Center.

## Belum diuji
Kode ditulis tanpa internet. Paket belum dipasang, workflow belum dijalankan, dan Edge Function belum dipasang.

## Fase 2 (AI Core)
- Baru: `supabase/functions/agent-api/index.ts` dengan aksi `plan` (Master Agent membuat tugas), `run` (agent menjawab lewat Gemini), dan `n8n` (tes webhook). Tanpa service_role, dengan batas anggaran dan validasi input.
- `web/src/App.tsx`: AI Agent Center kini punya perencanaan Master Agent, tugas dengan persetujuan manual, instruksi ke agent, jeda/aktifkan agent, dan log aktivitas. Overview punya tombol tes n8n.
- `README.md`: bagian Fase 2.
- Database: tidak ada perubahan.
- Belum diuji: Gemini, n8n, dan Edge Function belum pernah dijalankan.

## Perbaikan layar kosong
- `web/src/lib/supabase.ts`: Variables kosong atau salah ketik tidak lagi membuat aplikasi mogok. Aplikasi menampilkan pesan pengaturan.
- `web/index.html`: bila aplikasi gagal dimuat karena sebab lain, penyebabnya ditampilkan di layar.
- `web/src/App.tsx`: pesan "Supabase belum diatur" kini menyebut tab Variables dan nama variabel yang benar.

## Fase 3 (Product Intelligence)
- Baru: `supabase/migrations/002_product_intelligence.sql` (tabel `products` + RLS, aman dijalankan ulang). Tabel Fase 1 tidak berubah.
- Baru: `web/src/lib/score.ts` (rumus skor dan pencocokan produk mirip), `web/src/lib/csv.ts` (parser dan validasi), `web/src/lib/logic.test.ts` (12 tes).
- Baru: `web/src/pages/Products.tsx` (Product Hunter, Product Intelligence, Marketplace) dan `web/public/contoh-produk.csv`.
- Diubah: `App.tsx` (3 halaman baru), `web/package.json` (skrip `test`), `web/tsconfig.json` (tes tidak ikut build), `.gitignore`, `README.md`.
- Belum ada: Tavily/riset otomatis, riwayat skor tersimpan, konektor API marketplace, analisis kompetitor.

## Fase 4 (Creative Studio)
- Baru: `supabase/migrations/003_creative_studio.sql` (`video_concepts`, `scripts`, dengan RLS; tabel lama tidak berubah).
- Diubah: `supabase/functions/agent-api/index.ts` (aksi `concepts` dan `script`; konsep harus disetujui sebelum naskah dibuat). Perlu dipasang ulang di Supabase.
- Baru: `web/src/pages/Creative.tsx`, `web/src/lib/creative.ts` (saran gaya per kategori, peringatan klaim berisiko), `web/src/lib/api.ts` (callApi dipindah ke sini). Tes bertambah menjadi 14.
- Diubah: `App.tsx` (halaman Creative Studio), `README.md`.
- Belum ada: pembuatan video, suara, riset kompetitor, persetujuan naskah (baru konsep).
