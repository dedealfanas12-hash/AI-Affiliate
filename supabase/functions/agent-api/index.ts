// Supabase Edge Function: agent-api (Fase 2)
// Aksi: "plan" (Master Agent membuat tugas), "run" (agent menjawab lewat Gemini), "n8n" (tes webhook n8n).
// Kunci (GEMINI_API_KEY, N8N_WEBHOOK_URL) hanya dibaca dari Supabase Secrets.
// Tidak memakai service_role: semua akses data memakai token pengguna, jadi aturan RLS tetap berlaku.
import { createClient } from 'jsr:@supabase/supabase-js@2'

class HttpError extends Error { constructor(public status: number, msg: string) { super(msg) } }
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } })
const UUID = /^[0-9a-f-]{36}$/i
const model = () => Deno.env.get('GEMINI_MODEL') || 'gemini-4-hydrogen'
// deno-lint-ignore no-explicit-any
type Db = any

function needKey() {
  if (!Deno.env.get('GEMINI_API_KEY')) throw new HttpError(503, 'GEMINI_API_KEY belum diisi di Supabase Secrets (NOT CONNECTED).')
}

async function gemini(system: string, prompt: string, asJson = false) {
  needKey()
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model()}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': Deno.env.get('GEMINI_API_KEY')! },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { maxOutputTokens: 2048, ...(asJson ? { responseMimeType: 'application/json' } : {}) },
    }),
    signal: AbortSignal.timeout(60000),
  }).catch(() => null)
  if (!r) throw new HttpError(502, 'Gemini tidak bisa dihubungi.')
  if (!r.ok) throw new HttpError(502, `Gemini menolak permintaan (kode ${r.status}). Periksa kunci dan nama model.`)
  const d = await r.json()
  // deno-lint-ignore no-explicit-any
  const text: string = (d.candidates?.[0]?.content?.parts ?? []).map((p: any) => p.text ?? '').join('')
  return { text, tin: d.usageMetadata?.promptTokenCount ?? 0, tout: d.usageMetadata?.candidatesTokenCount ?? 0 }
}

// Batas anggaran keras: berhenti bila pengeluaran bulan ini >= anggaran bulanan.
async function overBudget(db: Db, uid: string) {
  const { data: s } = await db.from('user_settings').select('monthly_budget_idr').eq('user_id', uid).maybeSingle()
  const start = new Date(); start.setUTCDate(1); start.setUTCHours(0, 0, 0, 0)
  const { data: rows } = await db.from('api_usage').select('cost_idr').gte('created_at', start.toISOString())
  // deno-lint-ignore no-explicit-any
  const spent = (rows ?? []).reduce((a: number, r: any) => a + Number(r.cost_idr), 0)
  return spent >= (s?.monthly_budget_idr ?? 150000)
}
const log = (db: Db, uid: string, agentId: string, level: string, message: string) =>
  db.from('agent_logs').insert({ owner_id: uid, agent_id: agentId, level, message })
const usage = (db: Db, uid: string, g: { tin: number; tout: number }) =>
  db.from('api_usage').insert({ owner_id: uid, service: 'gemini', cost_idr: 0, note: `model ${model()}; token masuk ${g.tin}, keluar ${g.tout}; biaya belum dihitung` })
const RULES = 'Jawab dalam Bahasa Indonesia. Jangan mengarang data produk, harga, komisi, penjualan, atau klaim; jika datanya tidak ada, katakan belum tersedia. Anda hanya memberi analisis atau saran teks: tidak melakukan transaksi, pembelian, iklan berbayar, atau publikasi.'

const FACTS_RULE = 'Gunakan HANYA data produk yang diberikan. Jangan mengarang fitur, spesifikasi, bahan, hasil penggunaan, testimoni, diskon, atau klaim kesehatan. Jika informasi kurang, buat isi yang tidak bergantung pada klaim itu.'
// deno-lint-ignore no-explicit-any
function parseJson(t: string): any {
  try { return JSON.parse(t.replace(/```json|```/g, '').trim()) } catch { throw new HttpError(502, 'Jawaban Gemini bukan JSON yang valid. Coba lagi.') }
}
const str = (v: unknown, min: number, max: number) => { const s = String(v ?? '').trim(); return s.length >= min && s.length <= max ? s : null }
async function productFacts(db: Db, id: string) {
  const { data: p } = await db.from('products').select('id,title,marketplace,category,price_idr').eq('id', id).maybeSingle()
  if (!p) throw new HttpError(404, 'Produk tidak ditemukan.')
  return { id: p.id as string, facts: { judul: p.title, marketplace: p.marketplace, kategori: p.category, harga_rp: p.price_idr } }
}
async function logBy(db: Db, uid: string, code: string, message: string) {
  const { data: a } = await db.from('agents').select('id').eq('code', code).maybeSingle()
  if (a) await log(db, uid, a.id, 'info', message)
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    if (req.method !== 'POST') throw new HttpError(405, 'Gunakan metode POST.')
    const auth = req.headers.get('Authorization') ?? ''
    const token = auth.replace('Bearer ', '')
    if (!token) throw new HttpError(401, 'Belum login.')
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } })
    const { data: u, error: ue } = await db.auth.getUser(token)
    if (ue || !u.user) throw new HttpError(401, 'Token tidak valid.')
    const uid = u.user.id
    const body = await req.json().catch(() => ({}))

    if (body.action === 'n8n') {
      const url = Deno.env.get('N8N_WEBHOOK_URL')
      if (!url) throw new HttpError(503, 'N8N_WEBHOOK_URL belum diisi di Supabase Secrets (NOT CONNECTED).')
      let target: URL
      try { target = new URL(url) } catch { throw new HttpError(500, 'N8N_WEBHOOK_URL tidak valid.') }
      if (target.protocol !== 'https:') throw new HttpError(500, 'N8N_WEBHOOK_URL harus diawali https.')
      const r = await fetch(target, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source: 'ai-affiliate-studio', event: 'test', user_id: uid, at: new Date().toISOString() }),
        signal: AbortSignal.timeout(10000),
      }).catch(() => null)
      if (!r) throw new HttpError(502, 'n8n tidak bisa dihubungi.')
      return json({ ok: r.ok, status: r.status })
    }

    if (body.action === 'run') {
      const instruction = String(body.instruction ?? '').trim()
      if (instruction.length < 2 || instruction.length > 2000) throw new HttpError(400, 'Instruksi harus 2–2000 karakter.')
      if (!UUID.test(String(body.agent_id))) throw new HttpError(400, 'agent_id tidak valid.')
      needKey()
      const { data: ag } = await db.from('agents').select('id,name,role,status').eq('id', body.agent_id).maybeSingle()
      if (!ag) throw new HttpError(404, 'Agent tidak ditemukan.')
      if (ag.status === 'paused') throw new HttpError(409, 'Agent sedang dijeda. Aktifkan dulu.')
      if (await overBudget(db, uid)) throw new HttpError(402, 'Anggaran bulanan habis. Pekerjaan dihentikan.')
      const taskId = typeof body.task_id === 'string' && UUID.test(body.task_id) ? body.task_id : null
      await db.from('agents').update({ status: 'working' }).eq('id', ag.id)
      if (taskId) await db.from('agent_tasks').update({ status: 'running' }).eq('id', taskId)
      try {
        const g = await gemini(`Anda adalah ${ag.name}. Tugas Anda: ${ag.role}. ${RULES}`, instruction)
        await log(db, uid, ag.id, 'info', `Instruksi: ${instruction}\n\nHasil:\n${g.text}`.slice(0, 6000))
        await usage(db, uid, g)
        if (taskId) await db.from('agent_tasks').update({ status: 'done' }).eq('id', taskId)
        return json({ result: g.text })
      } catch (e) {
        await log(db, uid, ag.id, 'error', `Gagal menjalankan: ${e instanceof Error ? e.message : 'kesalahan'}`)
        if (taskId) await db.from('agent_tasks').update({ status: 'failed' }).eq('id', taskId)
        throw e
      } finally {
        await db.from('agents').update({ status: 'idle' }).eq('id', ag.id)
      }
    }

    if (body.action === 'plan') {
      const goal = String(body.goal ?? '').trim()
      if (goal.length < 5 || goal.length > 1000) throw new HttpError(400, 'Tujuan harus 5–1000 karakter.')
      needKey()
      if (await overBudget(db, uid)) throw new HttpError(402, 'Anggaran bulanan habis. Pekerjaan dihentikan.')
      const { data: ags } = await db.from('agents').select('id,code,role')
      const list: { id: string; code: string; role: string }[] = ags ?? []
      const master = list.find((a) => a.code === 'master')
      if (!master) throw new HttpError(404, 'Master Agent tidak ditemukan.')
      const others = list.filter((a) => a.code !== 'master')
      const g = await gemini(
        `Anda Master Agent. Pecah tujuan pemilik menjadi tugas kecil untuk agent lain. ${RULES}`,
        `Tujuan: ${goal}\nAgent yang tersedia: ${others.map((a) => `${a.code} (${a.role})`).join('; ')}\nBalas HANYA JSON: {"tasks":[{"agent_code":"...","title":"..."}]} berisi 2 sampai 5 tugas.`,
        true,
      )
      // deno-lint-ignore no-explicit-any
      let parsed: any
      try { parsed = JSON.parse(g.text.replace(/```json|```/g, '').trim()) } catch { throw new HttpError(502, 'Jawaban Gemini bukan JSON yang valid. Coba lagi.') }
      // deno-lint-ignore no-explicit-any
      const rows = (Array.isArray(parsed?.tasks) ? parsed.tasks : []).slice(0, 5).flatMap((t: any) => {
        const a = others.find((x) => x.code === t?.agent_code)
        const title = String(t?.title ?? '').trim().slice(0, 200)
        return a && title.length >= 3 ? [{ owner_id: uid, agent_id: a.id, title }] : []
      })
      if (!rows.length) throw new HttpError(502, 'Tidak ada tugas yang valid. Coba ubah tujuannya.')
      const { error } = await db.from('agent_tasks').insert(rows)
      if (error) throw new HttpError(500, 'Gagal menyimpan tugas.')
      await log(db, uid, master.id, 'info', `Rencana untuk: ${goal}\n${rows.length} tugas dibuat, menunggu persetujuan pemilik.`)
      await usage(db, uid, g)
      return json({ created: rows.length })
    }
    if (body.action === 'concepts' || body.action === 'script') {
      needKey()
      if (await overBudget(db, uid)) throw new HttpError(402, 'Anggaran bulanan habis. Pekerjaan dihentikan.')
      if (body.action === 'concepts') {
        if (!UUID.test(String(body.product_id))) throw new HttpError(400, 'product_id tidak valid.')
        const count = Math.min(5, Math.max(3, Math.round(Number(body.count)) || 3))
        const p = await productFacts(db, String(body.product_id))
        const hint = String(body.style_hint ?? '').slice(0, 100)
        const g = await gemini(
          `Anda Creative Director untuk affiliate marketing di Indonesia. ${FACTS_RULE} ${RULES}`,
          `Data produk (hanya ini yang diketahui): ${JSON.stringify(p.facts)}\nSaran gaya untuk kategori ini: ${hint}\nBuat ${count} konsep video pendek yang BERBEDA. Balas HANYA JSON: {"concepts":[{"style":"...","hook":"kalimat pembuka 1-2 detik","storyline":"alur singkat","format":"9:16","duration_sec":20}]}`,
          true,
        )
        // deno-lint-ignore no-explicit-any
        const rows = (parseJson(g.text)?.concepts ?? []).slice(0, 5).flatMap((c: any) => {
          const style = str(c?.style, 2, 100), hook = str(c?.hook, 3, 300), storyline = str(c?.storyline, 10, 1200)
          if (!style || !hook || !storyline) return []
          const format = ['9:16', '1:1', '16:9'].includes(c?.format) ? c.format : '9:16'
          const d = Math.round(Number(c?.duration_sec))
          return [{ owner_id: uid, product_id: p.id, style, hook, storyline, format, duration_sec: d >= 8 && d <= 90 ? d : 20, status: 'draft' }]
        })
        if (!rows.length) throw new HttpError(502, 'Tidak ada konsep yang valid. Coba lagi.')
        const { error } = await db.from('video_concepts').insert(rows)
        if (error) throw new HttpError(500, 'Gagal menyimpan konsep.')
        await logBy(db, uid, 'creative', `${rows.length} konsep dibuat untuk "${p.facts.judul}", menunggu persetujuan pemilik.`)
        await usage(db, uid, g)
        return json({ created: rows.length })
      }
      if (!UUID.test(String(body.concept_id))) throw new HttpError(400, 'concept_id tidak valid.')
      const { data: c } = await db.from('video_concepts').select('id,product_id,style,hook,storyline,duration_sec,status').eq('id', body.concept_id).maybeSingle()
      if (!c) throw new HttpError(404, 'Konsep tidak ditemukan.')
      if (c.status !== 'approved') throw new HttpError(409, 'Setujui konsep dulu sebelum membuat naskah.')
      const p = await productFacts(db, c.product_id)
      const g = await gemini(
        `Anda Scriptwriter video pendek affiliate untuk konsumen Indonesia: bahasa santai, jelas, tidak berlebihan. ${FACTS_RULE} ${RULES}`,
        `Produk: ${JSON.stringify(p.facts)}\nKonsep: ${JSON.stringify({ gaya: c.style, hook: c.hook, alur: c.storyline, durasi_detik: c.duration_sec })}\nTulis 2 varian naskah (A dan B) untuk uji A/B. Voice-over maksimal ${Math.round(c.duration_sec * 2.5)} kata. CTA singkat tanpa janji hasil. Balas HANYA JSON: {"variants":[{"variant":"A","voiceover":"...","cta":"..."},{"variant":"B","voiceover":"...","cta":"..."}]}`,
        true,
      )
      // deno-lint-ignore no-explicit-any
      const rows = (parseJson(g.text)?.variants ?? []).slice(0, 2).flatMap((v: any) => {
        const variant = v?.variant === 'A' || v?.variant === 'B' ? v.variant : null
        const voiceover = str(v?.voiceover, 10, 1500), cta = str(v?.cta, 2, 200)
        return variant && voiceover && cta ? [{ owner_id: uid, concept_id: c.id, variant, voiceover, cta, status: 'draft' }] : []
      })
      if (!rows.length) throw new HttpError(502, 'Tidak ada naskah yang valid. Coba lagi.')
      const { error } = await db.from('scripts').insert(rows)
      if (error) throw new HttpError(500, 'Gagal menyimpan naskah.')
      await logBy(db, uid, 'scriptwriter', `${rows.length} varian naskah dibuat untuk konsep "${c.style}".`)
      await usage(db, uid, g)
      return json({ created: rows.length })
    }
    throw new HttpError(400, 'Aksi tidak dikenal.')
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status)
    return json({ error: 'Kesalahan di server.' }, 500)
  }
})
