export type ScoreInput = {
  price_idr: number | null; commission_pct: number | null; rating: number | null
  review_count: number | null; sold_count: number | null; data_basis: 'actual' | 'estimate'
}
export type ScoreResult = { score: number | null; confidence: 'rendah' | 'sedang' | 'tinggi' | '-'; reasons: string[] }
const clamp = (x: number) => Math.max(0, Math.min(1, x))

// Rumus sederhana dan transparan (bukan prediksi penjualan). Hanya kolom yang TERSEDIA yang dihitung;
// bobot dinormalkan agar data yang kosong tidak dianggap nol. Bobot: komisi 30, terjual 25, rating 20, ulasan 15, harga 10.
export function scoreProduct(p: ScoreInput): ScoreResult {
  const parts: { w: number; v: number; why: string }[] = []
  const missing: string[] = []
  const add = (ok: boolean, name: string, w: number, v: number, why: string) => (ok ? parts.push({ w, v: clamp(v), why }) : missing.push(name))
  add(p.commission_pct != null, 'komisi', 30, (p.commission_pct ?? 0) / 20, `Komisi ${p.commission_pct}% (penuh di 20%)`)
  add(p.sold_count != null, 'jumlah terjual', 25, Math.log10((p.sold_count ?? 0) + 1) / 4, `${p.sold_count} terjual (penuh di 10.000)`)
  add(p.rating != null, 'rating', 20, ((p.rating ?? 0) - 3) / 2, `Rating ${p.rating} (3.0 = 0 poin, 5.0 = penuh)`)
  add(p.review_count != null, 'jumlah ulasan', 15, Math.log10((p.review_count ?? 0) + 1) / 3, `${p.review_count} ulasan (penuh di 1.000)`)
  add(p.price_idr != null, 'harga', 10, 1 - ((p.price_idr ?? 0) - 150000) / 1350000, `Harga Rp${p.price_idr} (penuh di Rp150.000 atau kurang, 0 di Rp1,5 juta)`)
  if (!parts.length) return { score: null, confidence: '-', reasons: ['Belum ada data angka, skor tidak bisa dihitung.'] }
  const total = parts.reduce((a, x) => a + x.w, 0)
  const got = parts.reduce((a, x) => a + x.w * x.v, 0)
  let level = parts.length >= 4 ? 2 : parts.length >= 2 ? 1 : 0
  if (p.data_basis === 'estimate') level = Math.max(0, level - 1)
  const reasons = parts.map(x => `${x.why}: ${Math.round(x.w * x.v)} dari ${x.w} poin`)
  if (missing.length) reasons.push(`Data tidak tersedia (tidak dihitung): ${missing.join(', ')}`)
  if (p.data_basis === 'estimate') reasons.push('Data berupa estimasi, tingkat keyakinan diturunkan.')
  return { score: Math.round((got / total) * 100), confidence: (['rendah', 'sedang', 'tinggi'] as const)[level], reasons }
}

const tokens = (t: string) => new Set(t.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(w => w.length > 1))
const jaccard = (a: Set<string>, b: Set<string>) => {
  let i = 0
  a.forEach(x => { if (b.has(x)) i++ })
  const u = a.size + b.size - i
  return u ? i / u : 0
}
// Perkiraan produk yang sama di marketplace berbeda (kemiripan judul). Hasilnya perlu diperiksa manual.
export function similarGroups(items: { id: string; marketplace: string; title: string }[], threshold = 0.6): string[][] {
  const seen = new Set<string>()
  const out: string[][] = []
  const tk = items.map(x => tokens(x.title))
  items.forEach((a, i) => {
    if (seen.has(a.id)) return
    const idx = [i]
    items.forEach((b, j) => { if (j !== i && !seen.has(b.id) && jaccard(tk[i], tk[j]) >= threshold) idx.push(j) })
    if (new Set(idx.map(k => items[k].marketplace)).size >= 2) { idx.forEach(k => seen.add(items[k].id)); out.push(idx.map(k => items[k].id)) }
  })
  return out
}
