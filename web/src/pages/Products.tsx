import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { scoreProduct, similarGroups } from '../lib/score'
import { parseCsv, rowsToProducts, toProduct, type Product } from '../lib/csv'

type Row = Product & { id: string }
const card = 'rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800'
const input = 'w-full rounded-md border border-slate-300 bg-white px-3 py-2 dark:border-slate-600 dark:bg-slate-900'
const btn = 'rounded-md bg-teal-700 px-4 py-2 font-medium text-white hover:bg-teal-800 disabled:opacity-50'
const muted = 'text-sm text-slate-600 dark:text-slate-400'
const MP: Record<string, string> = { tiktok_shop: 'TikTok Shop', shopee: 'Shopee', tokopedia: 'Tokopedia', lainnya: 'Lainnya' }
const val = (v: number | null, pre = '', suf = '') => (v == null ? 'tidak tersedia' : `${pre}${v.toLocaleString('id-ID')}${suf}`)
const basis = (b: string) => (b === 'estimate' ? 'estimasi' : 'aktual')
const EMPTY: Record<string, string> = { marketplace: 'shopee', title: '', url: '', category: '', price_idr: '', commission_pct: '', rating: '', review_count: '', sold_count: '', data_basis: 'actual' }

function useProducts() {
  const [rows, setRows] = useState<Row[]>([])
  const [err, setErr] = useState('')
  async function load() {
    const r = await supabase.from('products').select('*').order('created_at', { ascending: false }).limit(500)
    if (r.error) setErr('Tabel produk belum bisa dibaca. Jalankan SQL Fase 3 di Supabase (lihat README).')
    else { setErr(''); setRows(r.data as Row[]) }
  }
  useEffect(() => { load() }, [])
  return { rows, err, load }
}

export function ProductHunter() {
  const { rows, err, load } = useProducts()
  const [f, setF] = useState<Record<string, string>>(EMPTY)
  const [msg, setMsg] = useState('')
  const set = (k: string) => (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value })
  async function add(e: FormEvent) {
    e.preventDefault()
    const r = toProduct(f)
    if (!r.product) return setMsg(r.error ?? 'Data tidak valid.')
    const { error } = await supabase.from('products').insert({ ...r.product, source: 'manual' })
    setMsg(error ? 'Gagal menyimpan: ' + error.message : 'Produk disimpan.')
    if (!error) { setF(EMPTY); load() }
  }
  async function importCsv(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (file.size > 200_000) return setMsg('File terlalu besar (maksimal 200 KB).')
    const { products, errors } = rowsToProducts(parseCsv(await file.text()))
    if (errors.length) return setMsg('Impor dibatalkan. ' + errors.slice(0, 5).join(' | '))
    const { error } = await supabase.from('products').insert(products.map(p => ({ ...p, source: 'csv' })))
    setMsg(error ? 'Gagal menyimpan: ' + error.message : `${products.length} produk diimpor.`)
    load()
  }
  async function del(id: string) { await supabase.from('products').delete().eq('id', id); load() }
  return (
    <div className="space-y-4">
      {(err || msg) && <p className="text-sm text-amber-700 dark:text-amber-400">{err || msg}</p>}
      <section className={card}>
        <h2 className="mb-1 font-bold">Tambah produk</h2>
        <p className={muted + ' mb-2'}>Isi hanya yang Anda ketahui. Kolom kosong dicatat sebagai “tidak tersedia”, tidak ditebak. Angka tanpa titik ribuan (150000).</p>
        <form onSubmit={add} className="grid gap-2 sm:grid-cols-2">
          <select className={input} value={f.marketplace} onChange={set('marketplace')}>
            {Object.entries(MP).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <select className={input} value={f.data_basis} onChange={set('data_basis')}>
            <option value="actual">Data aktual (disalin dari halaman/dashboard resmi)</option>
            <option value="estimate">Data estimasi (perkiraan sendiri)</option>
          </select>
          <input className={input + ' sm:col-span-2'} placeholder="Judul produk (wajib)" maxLength={200} value={f.title} onChange={set('title')} />
          <input className={input + ' sm:col-span-2'} placeholder="URL produk (opsional, https://…)" maxLength={500} value={f.url} onChange={set('url')} />
          <input className={input} placeholder="Kategori" maxLength={100} value={f.category} onChange={set('category')} />
          <input className={input} inputMode="decimal" placeholder="Harga (Rp)" value={f.price_idr} onChange={set('price_idr')} />
          <input className={input} inputMode="decimal" placeholder="Komisi (%)" value={f.commission_pct} onChange={set('commission_pct')} />
          <input className={input} inputMode="decimal" placeholder="Rating (0–5)" value={f.rating} onChange={set('rating')} />
          <input className={input} inputMode="numeric" placeholder="Jumlah ulasan" value={f.review_count} onChange={set('review_count')} />
          <input className={input} inputMode="numeric" placeholder="Jumlah terjual" value={f.sold_count} onChange={set('sold_count')} />
          <button className={btn + ' sm:col-span-2'} type="submit">Simpan produk</button>
        </form>
      </section>
      <section className={card}>
        <h2 className="mb-1 font-bold">Impor CSV</h2>
        <p className={muted + ' mb-2'}>Maksimal 200 baris. Jika ada satu baris salah, seluruh impor dibatalkan dan nomor barisnya ditampilkan. <a className="underline" href={import.meta.env.BASE_URL + 'contoh-produk.csv'} download>Unduh templat</a> (hapus baris contohnya).</p>
        <input type="file" accept=".csv,text/csv" onChange={importCsv} />
      </section>
      <section className={card}>
        <h2 className="mb-2 font-bold">Produk Anda ({rows.length})</h2>
        {!rows.length && <p className={muted}>Belum ada produk.</p>}
        <ul className="divide-y divide-slate-200 dark:divide-slate-700">
          {rows.map(r => (
            <li key={r.id} className="flex items-start justify-between gap-2 py-2 text-sm">
              <span><b>{r.title}</b> <i className="text-slate-500">({MP[r.marketplace]}, {basis(r.data_basis)})</i><br />
                <span className={muted}>Harga {val(r.price_idr, 'Rp')} · Komisi {val(r.commission_pct, '', '%')} · Rating {val(r.rating)}</span></span>
              <button className="rounded-md border px-2 py-1 dark:border-slate-600" onClick={() => del(r.id)}>Hapus</button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

export function ProductIntel() {
  const { rows, err } = useProducts()
  const scored = rows.map(r => ({ r, s: scoreProduct(r) })).sort((a, b) => (b.s.score ?? -1) - (a.s.score ?? -1))
  const groups = similarGroups(rows).map(ids => rows.filter(r => ids.includes(r.id)))
  return (
    <div className="space-y-4">
      {err && <p className="text-sm text-amber-700 dark:text-amber-400">{err}</p>}
      <p className={card + ' ' + muted}>Skor 0–100 memakai rumus sederhana dari data yang Anda masukkan. Ini bukan prediksi penjualan. Kolom yang kosong tidak dihitung, dan tingkat keyakinan turun bila datanya sedikit atau berupa estimasi.</p>
      <section className={card}>
        <h2 className="mb-2 font-bold">Peringkat peluang</h2>
        {!scored.length && <p className={muted}>Belum ada produk. Tambahkan di Product Hunter.</p>}
        <ul className="divide-y divide-slate-200 dark:divide-slate-700">
          {scored.map(({ r, s }, i) => (
            <li key={r.id} className="py-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm"><b>{i + 1}. {r.title}</b> <i className="text-slate-500">({MP[r.marketplace]}, {basis(r.data_basis)})</i></span>
                <span className="text-right"><span className="text-2xl font-bold">{s.score ?? '–'}</span><br /><span className="text-xs">keyakinan: {s.confidence}</span></span>
              </div>
              <details className="text-sm"><summary className="cursor-pointer">Alasan</summary>
                <ul className={muted + ' list-disc pl-5'}>{s.reasons.map(x => <li key={x}>{x}</li>)}</ul></details>
            </li>
          ))}
        </ul>
      </section>
      <section className={card}>
        <h2 className="mb-1 font-bold">Perkiraan produk yang sama di marketplace berbeda</h2>
        <p className={muted + ' mb-2'}>Dicocokkan dari kemiripan judul, jadi periksa manual. Ketersediaan stok belum dilacak.</p>
        {!groups.length && <p className={muted}>Belum ada pasangan yang cocok.</p>}
        {groups.map((g, i) => (
          <ul key={i} className="mb-3 rounded-md border border-slate-200 p-2 text-sm dark:border-slate-700">
            {g.map(r => <li key={r.id}><b>{MP[r.marketplace]}</b>: {r.title} · Harga {val(r.price_idr, 'Rp')} · Komisi {val(r.commission_pct, '', '%')} · Rating {val(r.rating)}</li>)}
          </ul>
        ))}
      </section>
    </div>
  )
}

export function Marketplace() {
  return (
    <div className="space-y-3">
      {['TikTok Shop Affiliate', 'Shopee Affiliate', 'Tokopedia Affiliate'].map(n => (
        <div key={n} className={card + ' flex items-center justify-between'}><b>{n}</b><span className="text-sm">NOT CONNECTED</span></div>
      ))}
      <p className={card + ' ' + muted}>Belum ada koneksi API resmi yang dipasang atau diuji, jadi data produk tidak diambil otomatis. Scraping yang melanggar ketentuan platform tidak dipakai. Gunakan input manual atau impor CSV di Product Hunter. Setelah API resmi tersedia untuk akun Anda, konektornya ditambahkan per marketplace.</p>
    </div>
  )
}
