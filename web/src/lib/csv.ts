export const MARKETPLACES = ['tiktok_shop', 'shopee', 'tokopedia', 'lainnya'] as const
export type Product = {
  marketplace: string; title: string; url: string | null; category: string | null
  price_idr: number | null; commission_pct: number | null; rating: number | null
  review_count: number | null; sold_count: number | null; data_basis: 'actual' | 'estimate'
}

// Parser CSV sederhana: mendukung kutip ganda, koma di dalam kutip, dan baris CRLF.
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = [], cell = '', q = false
  const src = text.replace(/^\uFEFF/, '')
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (q) {
      if (c === '"') { if (src[i + 1] === '"') { cell += '"'; i++ } else q = false } else cell += c
    } else if (c === '"') q = true
    else if (c === ',') { row.push(cell); cell = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++
      row.push(cell); cell = ''; rows.push(row); row = []
    } else cell += c
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row) }
  return rows.filter(r => r.some(x => x.trim() !== ''))
}

type Num = { v: number | null; err?: string }
// Angka harus polos (titik = desimal). "150.000" ditolak agar tidak terbaca 150 secara diam-diam.
function num(raw: string | undefined, name: string, max: number, int = false): Num {
  const s = (raw ?? '').trim()
  if (s === '') return { v: null }
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) return { v: null, err: `${name}: tulis angka tanpa titik ribuan (contoh 150000)` }
  if (!/^\d+(\.\d+)?$/.test(s)) return { v: null, err: `${name} harus angka biasa (contoh 150000 atau 4.8)` }
  const n = Number(s)
  if (n > max) return { v: null, err: `${name} maksimal ${max}` }
  if (int && !Number.isInteger(n)) return { v: null, err: `${name} harus bilangan bulat` }
  return { v: n }
}

export function toProduct(rec: Record<string, string>): { product?: Product; error?: string } {
  const mp = (rec.marketplace ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_')
  if (!(MARKETPLACES as readonly string[]).includes(mp)) return { error: 'marketplace harus tiktok_shop, shopee, tokopedia, atau lainnya' }
  const title = (rec.title ?? '').trim()
  if (!title || title.length > 200) return { error: 'judul wajib diisi (maksimal 200 karakter)' }
  const url = (rec.url ?? '').trim()
  if (url && (!/^https?:\/\//i.test(url) || url.length > 500)) return { error: 'url harus diawali http:// atau https:// (maksimal 500 karakter)' }
  const basis = (rec.data_basis ?? '').trim().toLowerCase() || 'actual'
  if (basis !== 'actual' && basis !== 'estimate') return { error: 'data_basis harus actual atau estimate' }
  const f = [
    num(rec.price_idr, 'price_idr', 1e10), num(rec.commission_pct, 'commission_pct', 100), num(rec.rating, 'rating', 5),
    num(rec.review_count, 'review_count', 1e9, true), num(rec.sold_count, 'sold_count', 1e9, true),
  ]
  const bad = f.find(x => x.err)
  if (bad) return { error: bad.err }
  return {
    product: {
      marketplace: mp, title, url: url || null, category: (rec.category ?? '').trim().slice(0, 100) || null,
      price_idr: f[0].v, commission_pct: f[1].v, rating: f[2].v, review_count: f[3].v, sold_count: f[4].v,
      data_basis: basis as Product['data_basis'],
    },
  }
}

export function rowsToProducts(rows: string[][]) {
  const products: Product[] = []
  const errors: string[] = []
  if (!rows.length) return { products, errors: ['File kosong.'] }
  const head = rows[0].map(h => h.trim().toLowerCase())
  for (const need of ['marketplace', 'title']) {
    if (!head.includes(need)) return { products, errors: [`Kolom wajib "${need}" tidak ada di baris pertama.`] }
  }
  if (rows.length - 1 > 200) return { products, errors: ['Maksimal 200 baris per file.'] }
  rows.slice(1).forEach((r, i) => {
    const rec: Record<string, string> = {}
    head.forEach((h, j) => { rec[h] = r[j] ?? '' })
    const res = toProduct(rec)
    if (res.product) products.push(res.product); else errors.push(`Baris ${i + 2}: ${res.error}`)
  })
  return { products, errors }
}
