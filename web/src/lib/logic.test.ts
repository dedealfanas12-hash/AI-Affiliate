import test from 'node:test'
import assert from 'node:assert/strict'
import { scoreProduct, similarGroups } from './score.js'
import { parseCsv, rowsToProducts, toProduct } from './csv.js'
import { claimWarnings, styleHint } from './creative.js'

const none = { price_idr: null, commission_pct: null, rating: null, review_count: null, sold_count: null, data_basis: 'actual' as const }

test('tanpa data angka: skor tidak dihitung', () => {
  const r = scoreProduct(none)
  assert.equal(r.score, null)
  assert.equal(r.confidence, '-')
})
test('semua nilai terbaik = 100, keyakinan tinggi', () => {
  const r = scoreProduct({ price_idr: 150000, commission_pct: 20, rating: 5, review_count: 999, sold_count: 9999, data_basis: 'actual' })
  assert.equal(r.score, 100)
  assert.equal(r.confidence, 'tinggi')
})
test('hanya komisi 10% = 50, keyakinan rendah (data kosong tidak dianggap nol)', () => {
  const r = scoreProduct({ ...none, commission_pct: 10 })
  assert.equal(r.score, 50)
  assert.equal(r.confidence, 'rendah')
})
test('rating 3.0 memberi 0 poin untuk rating', () => {
  assert.equal(scoreProduct({ ...none, commission_pct: 20, rating: 3 }).score, 60)
})
test('data estimasi menurunkan keyakinan satu tingkat', () => {
  const r = scoreProduct({ price_idr: 100000, commission_pct: 10, rating: 4, review_count: 50, sold_count: 500, data_basis: 'estimate' })
  assert.equal(r.confidence, 'sedang')
})
test('skor selalu antara 0 dan 100, termasuk nilai ekstrem', () => {
  const r = scoreProduct({ price_idr: 99999999, commission_pct: 100, rating: 5, review_count: 1e9, sold_count: 1e9, data_basis: 'actual' })
  assert.ok(r.score! >= 0 && r.score! <= 100)
})
test('parseCsv: koma di dalam kutip dan baris CRLF', () => {
  assert.deepEqual(parseCsv('a,"b,c"\r\n1,2\n'), [['a', 'b,c'], ['1', '2']])
})
test('toProduct: menolak titik ribuan, menerima desimal', () => {
  assert.ok(toProduct({ marketplace: 'shopee', title: 'x', price_idr: '150.000' }).error)
  assert.equal(toProduct({ marketplace: 'shopee', title: 'x', rating: '4.8' }).product?.rating, 4.8)
})
test('toProduct: menolak marketplace tak dikenal dan judul kosong', () => {
  assert.ok(toProduct({ marketplace: 'lazada', title: 'x' }).error)
  assert.ok(toProduct({ marketplace: 'shopee', title: '  ' }).error)
})
test('rowsToProducts: baris salah dilaporkan dengan nomor baris', () => {
  const r = rowsToProducts(parseCsv('marketplace,title,rating\nshopee,A,4.5\nshopee,B,9\n'))
  assert.equal(r.products.length, 1)
  assert.match(r.errors[0], /Baris 3/)
})
test('rowsToProducts: kolom wajib hilang', () => {
  assert.ok(rowsToProducts(parseCsv('title\nA\n')).errors[0].includes('marketplace'))
})
test('similarGroups: produk mirip beda marketplace dikelompokkan, satu marketplace tidak', () => {
  const g = similarGroups([
    { id: '1', marketplace: 'shopee', title: 'Botol Minum Stainless 500ml Anti Bocor' },
    { id: '2', marketplace: 'tiktok_shop', title: 'Botol Minum Stainless 500ml Anti Bocor Murah' },
    { id: '3', marketplace: 'shopee', title: 'Kaos Polos Katun' },
  ])
  assert.deepEqual(g, [['1', '2']])
  assert.deepEqual(similarGroups([
    { id: '1', marketplace: 'shopee', title: 'Botol Minum Stainless 500ml' },
    { id: '2', marketplace: 'shopee', title: 'Botol Minum Stainless 500ml' },
  ]), [])
})

test('styleHint: kategori dikenal dan cadangan', () => {
  assert.equal(styleHint('Elektronik'), 'demonstrasi dan review')
  assert.equal(styleHint('Rumah tangga'), 'problem-solution')
  assert.equal(styleHint('Makanan ringan'), 'cinematic')
  assert.ok(styleHint(null).startsWith('bebas'))
  assert.ok(styleHint('Shopee').startsWith('bebas'))
})
test('claimWarnings: mendeteksi klaim berisiko, teks netral lolos', () => {
  assert.ok(claimWarnings('Produk terbaik, dijamin 100% sembuh dalam 3 hari').length >= 4)
  assert.deepEqual(claimWarnings('Botol minum ringan, muat 500 ml, cocok dibawa kerja'), [])
})
