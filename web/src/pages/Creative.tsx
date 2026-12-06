import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { callApi } from '../lib/api'
import { claimWarnings, styleHint } from '../lib/creative'

type Prod = { id: string; title: string; marketplace: string; category: string | null }
type Concept = { id: string; style: string; hook: string; storyline: string; format: string; duration_sec: number; status: string }
type Script = { id: string; concept_id: string; variant: string; voiceover: string; cta: string }
const card = 'rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800'
const input = 'w-full rounded-md border border-slate-300 bg-white px-3 py-2 dark:border-slate-600 dark:bg-slate-900'
const btn = 'rounded-md bg-teal-700 px-4 py-2 font-medium text-white hover:bg-teal-800 disabled:opacity-50'
const ghost = 'rounded-md border px-3 py-1 text-sm dark:border-slate-600'
const muted = 'text-sm text-slate-600 dark:text-slate-400'
const ST: Record<string, string> = { draft: 'menunggu keputusan Anda', approved: 'disetujui', rejected: 'ditolak' }

export function CreativeStudio() {
  const [prods, setProds] = useState<Prod[]>([])
  const [pid, setPid] = useState('')
  const [count, setCount] = useState(3)
  const [concepts, setConcepts] = useState<Concept[]>([])
  const [scripts, setScripts] = useState<Script[]>([])
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  useEffect(() => {
    supabase.from('products').select('id,title,marketplace,category').order('created_at', { ascending: false }).limit(200)
      .then(r => { setProds(r.data ?? []); setPid(c => c || r.data?.[0]?.id || '') })
  }, [])
  async function load(id: string) {
    if (!id) return
    const c = await supabase.from('video_concepts').select('id,style,hook,storyline,format,duration_sec,status').eq('product_id', id).order('created_at', { ascending: false })
    if (c.error) return setNote('Tabel konsep belum bisa dibaca. Jalankan SQL Fase 4 di Supabase (lihat README).')
    setConcepts(c.data ?? [])
    const ids = (c.data ?? []).map(x => x.id)
    const s = ids.length ? await supabase.from('scripts').select('id,concept_id,variant,voiceover,cta').in('concept_id', ids).order('variant') : { data: [] }
    setScripts((s.data ?? []) as Script[])
  }
  useEffect(() => { load(pid) }, [pid])
  async function act(body: object, ok: string) {
    setBusy(true); setNote('')
    const r = await callApi(body)
    setNote(r.ok ? ok : r.msg ?? 'Gagal.')
    setBusy(false); load(pid)
  }
  async function decide(id: string, status: string) { await supabase.from('video_concepts').update({ status }).eq('id', id); load(pid) }
  const prod = prods.find(p => p.id === pid)
  if (!prods.length) return <p className={card}>Belum ada produk. Tambahkan dulu di Product Hunter.</p>
  return (
    <div className="space-y-4">
      {note && <p className="text-sm text-amber-700 dark:text-amber-400">{note}</p>}
      <section className={card}>
        <h2 className="mb-1 font-bold">Creative Director: buat konsep video</h2>
        <p className={muted + ' mb-2'}>Konsep dibuat hanya dari data produk yang Anda masukkan. AI dilarang mengarang fitur, spesifikasi, atau hasil penggunaan. Tidak ada yang dipakai sebelum Anda menyetujuinya.</p>
        <select className={input + ' mb-2'} value={pid} onChange={e => setPid(e.target.value)}>
          {prods.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}
        </select>
        <div className="flex items-center gap-2">
          <select className={input + ' w-auto'} value={count} onChange={e => setCount(Number(e.target.value))}>
            {[3, 4, 5].map(n => <option key={n} value={n}>{n} konsep</option>)}
          </select>
          <button className={btn} disabled={busy || !pid} onClick={() => act({ action: 'concepts', product_id: pid, count, style_hint: styleHint(prod?.category ?? null) }, 'Konsep dibuat. Tentukan keputusan Anda di bawah.')}>Buat konsep</button>
        </div>
      </section>
      <section className="space-y-3">
        {!concepts.length && <p className={card + ' ' + muted}>Belum ada konsep untuk produk ini.</p>}
        {concepts.map(c => {
          const sc = scripts.filter(s => s.concept_id === c.id)
          return (
            <div key={c.id} className={card}>
              <p className="font-bold">{c.style} <span className="text-xs font-normal text-slate-500">· {c.format} · {c.duration_sec} detik · {ST[c.status]}</span></p>
              <p className="mt-1 text-sm"><b>Hook:</b> {c.hook}</p>
              <p className={muted}>{c.storyline}</p>
              {c.status === 'draft' && (
                <div className="mt-2 flex gap-2">
                  <button className={ghost} onClick={() => decide(c.id, 'approved')}>Setujui</button>
                  <button className={ghost} onClick={() => decide(c.id, 'rejected')}>Tolak</button>
                </div>
              )}
              {c.status === 'approved' && !sc.length && (
                <button className={btn + ' mt-2'} disabled={busy} onClick={() => act({ action: 'script', concept_id: c.id }, 'Naskah A/B dibuat.')}>Tulis naskah A/B</button>
              )}
              {sc.map(s => {
                const w = claimWarnings(s.voiceover + ' ' + s.cta)
                return (
                  <div key={s.id} className="mt-3 rounded-md border border-slate-200 p-2 text-sm dark:border-slate-700">
                    <p className="font-bold">Varian {s.variant}</p>
                    <p className="whitespace-pre-wrap">{s.voiceover}</p>
                    <p className="mt-1"><b>CTA:</b> {s.cta}</p>
                    {w.length > 0 && <p className="mt-1 text-amber-700 dark:text-amber-400">Periksa sebelum dipakai: {w.join('; ')}.</p>}
                  </div>
                )
              })}
            </div>
          )
        })}
      </section>
    </div>
  )
}
