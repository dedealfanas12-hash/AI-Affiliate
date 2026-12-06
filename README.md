# Autonomous AI Affiliate Studio — Fase 1 (GitHub Pages + Supabase)

Panduan untuk pemula. Istilah sulit dijelaskan di **Kamus** di bagian bawah.

## Cara kerjanya
- **GitHub**: tempat menyimpan kode.
- **GitHub Pages**: menayangkan tampilan (website) secara gratis.
- **Supabase**: database, login, dan penyimpanan. Proyek Anda sudah ada.
- **Edge Function**: program kecil di Supabase untuk pekerjaan yang butuh kunci rahasia. Sekarang hanya satu, `integrations-status`.

Tidak ada server lain, dan tidak memakai Vercel, Netlify, atau Railway.

## Yang sudah Anda kerjakan
Proyek Supabase sudah dibuat dan SQL Fase 1 sudah dijalankan. **Jangan jalankan SQL itu lagi.** File `supabase/migrations/001_foundation.sql` hanya arsip.

## Aturan keamanan (penting)
- Boleh masuk GitHub dan website: **Project URL** dan **Publishable key**.
- Tidak boleh masuk GitHub, website, atau chat mana pun: **Secret key / service_role**. Aplikasi ini tidak membutuhkannya.
- File `.env` jangan diunggah ke GitHub (sudah dicegah oleh `.gitignore`).

## Sebelum mengunggah ke GitHub: cek rahasia
Jangan pernah menulis kunci asli di file apa pun di folder ini, termasuk file berakhiran `.env.example`. Buka PowerShell di folder proyek lalu jalankan:
```
Get-ChildItem -Recurse -Force -File | Where-Object { $_.FullName -notmatch 'node_modules|\\\.git\\' } | Select-String -Pattern 'sb_secre[t]_|eyJ[A-Za-z0-9_-]{15,}' | Select-Object Path, LineNumber
```
Jika hasilnya kosong, folder aman diunggah. Jika ada baris yang muncul, hapus kunci di file itu dulu. Perintah ini hanya menampilkan nama file dan nomor baris, bukan isi kuncinya.

## Langkah 1 — Ambil dua nilai dari Supabase
Buka proyek Supabase, lalu *Project Settings* > *API* (atau *API Keys*). Salin **Project URL** dan **Publishable key**. Kunci lama bernama *anon* juga bisa dipakai di tempat yang sama.

## Langkah 2 — Buat repository GitHub
1. Di github.com klik *New repository*. Beri nama, misalnya `ai-affiliate-studio`, dan pilih **Public** (akun gratis butuh Public untuk GitHub Pages). Ini aman karena tidak ada rahasia di dalamnya.
2. Ekstrak ZIP. Di halaman repo klik *uploading an existing file*, lalu seret **isi** folder proyek (`web`, `supabase`, `.github`, `README.md`, dan lainnya), bukan folder pembungkusnya. Klik *Commit changes*.
3. Pastikan folder `.github` ikut terunggah.

## Langkah 3 — Aktifkan GitHub Pages
Repo > *Settings* > *Pages* > *Build and deployment* > *Source*: pilih **GitHub Actions**.

## Langkah 4 — Isi Variables
Repo > *Settings* > *Secrets and variables* > *Actions* > tab **Variables** > *New repository variable*. Buat dua:

| Nama | Isi |
|---|---|
| `VITE_SUPABASE_URL` | Project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Publishable key |

Pakai *Variables*, bukan *Secrets*, karena kedua nilai ini memang tampil di website.

## Langkah 5 — Tayangkan
Buka tab *Actions* > **Deploy ke GitHub Pages** > *Run workflow*. Tunggu tanda centang hijau (2–3 menit). Alamat website: `https://NAMA-GITHUB-ANDA.github.io/NAMA-REPO/`.

## Langkah 6 — Beri tahu Supabase alamat websitenya
Di Supabase buka *Authentication* > *URL Configuration*.
- **Site URL**: alamat dari Langkah 5.
- **Redirect URLs**: tambahkan alamat itu dengan `/**` di belakangnya. Jika ingin mencoba di komputer, tambahkan juga `http://localhost:5173/**`.
- Untuk percobaan, Anda boleh mematikan *Confirm email* (*Authentication* > *Sign In / Providers* > *Email*).

## Langkah 7 — (Opsional) Pasang Edge Function
Tanpa langkah ini aplikasi tetap jalan. Hanya kotak "Status integrasi" di Overview yang menampilkan pesan. Nama menu Supabase bisa sedikit berbeda.
1. Di Supabase buka *Edge Functions* > *Deploy a new function* (lewat Editor).
2. Beri nama persis `integrations-status`.
3. Hapus isi contoh, tempel seluruh isi `supabase/functions/integrations-status/index.ts`, lalu klik *Deploy*.

Kunci integrasi (Gemini dan lainnya, mulai Fase 2) disimpan di *Edge Functions* > *Secrets*, bukan di kode.

## Langkah 8 — Periksa
Buka alamat website, daftar, lalu masuk. Overview seharusnya menunjukkan **Agent terdaftar: 14**. AI Agent Center menampilkan 14 kartu. Jika Langkah 7 dikerjakan, 6 integrasi berstatus `NOT CONNECTED`.

## Fase 2 — AI Core (Gemini, Master Agent, n8n)
Fase 2 tidak memakai tabel baru dan tidak perlu menjalankan SQL lagi.
1. **Ambil kunci Gemini (gratis)** di aistudio.google.com (*Get API key*). Jangan menempelkannya di kode, GitHub, atau chat.
2. Di Supabase buka *Edge Functions* > *Secrets*, lalu tambahkan `GEMINI_API_KEY`. Tambahan opsional: `GEMINI_MODEL` (nama model; bawaannya `gemini-4-hydrogen`, cek nama terbaru di AI Studio) dan `N8N_WEBHOOK_URL` (alamat webhook n8n, harus diawali https).
3. Pasang fungsi baru bernama persis `agent-api`: tempel isi `supabase/functions/agent-api/index.ts`, lalu *Deploy* (cara sama seperti Langkah 7).
4. Unggah perubahan ke GitHub (commit). Website diperbarui otomatis.
5. Coba: **AI Agent Center** > tulis tujuan di *Master Agent* > *Buat rencana* > tekan *Jalankan* pada tugas > lihat hasilnya di *Log aktivitas*.

Yang perlu diketahui:
- Master Agent hanya membuat tugas "pending". Tidak ada yang berjalan tanpa Anda menekan *Jalankan*.
- Biaya Gemini dicatat sebagai Rp0 dengan catatan jumlah token, karena biaya sebenarnya belum dihitung. Batas anggaran tetap diperiksa sebelum setiap pekerjaan.
- n8n baru bisa dites (tombol di Overview). Workflow n8n sungguhan dibuat di fase berikutnya.
- Belum diuji: kode ditulis tanpa akses internet.

## Fase 3 — Product Intelligence
1. **Jalankan SQL baru sekali.** Di Supabase buka *SQL Editor* > *New query*, tempel isi `supabase/migrations/002_product_intelligence.sql`, lalu *Run*. File ini hanya membuat tabel `products`. Tabel Fase 1 tidak disentuh, dan aman bila dijalankan dua kali.
2. Unggah perubahan ke GitHub (commit). Website diperbarui otomatis.
3. **Product Hunter**: tambah produk lewat formulir (judul wajib, sisanya opsional) atau impor CSV. Kolom kosong dicatat "tidak tersedia", tidak pernah ditebak. Tandai data sebagai *aktual* (disalin dari halaman atau dashboard resmi) atau *estimasi*.
4. **Product Intelligence**: peringkat skor 0–100 beserta alasan dan tingkat keyakinan, plus perkiraan produk yang sama di marketplace berbeda.
5. **Marketplace**: semua konektor berstatus NOT CONNECTED. Belum ada API resmi yang dipasang atau diuji, dan scraping tidak dipakai.

Aturan CSV: baris pertama berisi nama kolom (`marketplace` dan `title` wajib). Nilai marketplace: `tiktok_shop`, `shopee`, `tokopedia`, `lainnya`. Angka ditulis polos (`150000`, `4.8`), tidak boleh memakai titik ribuan.

Rumus skor: komisi 30 poin, jumlah terjual 25, rating 20, ulasan 15, harga 10. Hanya kolom yang terisi yang dihitung.

Pengujian (opsional, butuh Node.js): di folder `web` jalankan `npm install` lalu `npm test`.

## Fase 4 — Creative Studio
1. **Jalankan SQL baru sekali.** Di Supabase buka *SQL Editor* > *New query*. Buka `supabase/migrations/003_creative_studio.sql` dengan Notepad, tekan Ctrl+A lalu Ctrl+C, dan tempel **isinya** (bukan nama file) di editor, lalu *Run*. Hanya membuat tabel `video_concepts` dan `scripts`, aman dijalankan ulang.
2. **Pasang ulang fungsi `agent-api`.** Fungsi ini bertambah dua aksi. Di Supabase buka *Edge Functions* > `agent-api`, ganti seluruh isinya dengan isi terbaru `supabase/functions/agent-api/index.ts`, lalu *Deploy*. `GEMINI_API_KEY` di Secrets (Fase 2) wajib sudah terisi.
3. Unggah perubahan ke GitHub (commit).
4. **Creative Studio**: pilih produk > *Buat konsep* (3–5 konsep) > **Setujui** atau **Tolak** tiap konsep > pada konsep yang disetujui, *Tulis naskah A/B*.

Aturan: konsep dan naskah hanya memakai data produk yang Anda masukkan. AI dilarang mengarang fitur, spesifikasi, atau hasil penggunaan. Naskah baru bisa dibuat setelah konsep Anda setujui. Frasa berisiko (misalnya "terbaik", "dijamin", klaim kesehatan) diberi peringatan "Periksa sebelum dipakai". Ini hanya penanda, Anda tetap harus memeriksa naskahnya.

## Mencoba di komputer (opsional, Windows 11)
Pasang Node.js LTS dari nodejs.org. Di PowerShell, dari folder proyek:
```
copy web\.env.example web\.env
notepad web\.env
npm run install:all
npm run dev
```
Isi dua nilai di `web\.env`, simpan, lalu buka http://localhost:5173.

## Jika ada masalah
- **Halaman putih di GitHub Pages**: pastikan *Source* = GitHub Actions dan workflow berwarna hijau.
- **Tulisan "Supabase belum diatur"**: Variables di Langkah 4 belum diisi atau salah ketik. Perbaiki, lalu jalankan ulang workflow.
- **Workflow merah**: buka log-nya, lalu salin pesan merahnya ke Claude.
- **Tautan konfirmasi email membuka alamat salah**: periksa Langkah 6.
- **Overview menampilkan "–"**: SQL Fase 1 belum jalan di proyek ini.
- **PowerShell memblokir skrip**: jalankan `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, atau pakai `cmd`.

## Kamus
- **Repository (repo)**: folder proyek di GitHub.
- **Workflow / GitHub Actions**: robot GitHub yang membangun dan menayangkan website otomatis.
- **Variables**: pengaturan repo yang tidak rahasia.
- **Edge Function**: program kecil yang berjalan di Supabase.
- **Publishable key**: kunci publik, aman tampil di website. **Secret key / service_role**: kunci rahasia, jangan dibagikan.
