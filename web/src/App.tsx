import { useEffect, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase, configured } from './lib/supabase'

const MENU = [
  { id: 'overview', label: 'Overview', phase: 1 }, { id: 'agents', label: 'AI Agent Center', phase: 1 },
  { id: 'hunter', label: 'Product Hunter', phase: 3 }, { id: 'intel', label: 'Product Intelligence', phase: 3 },
  { id: 'market', label: 'Marketplace', phase: 3 }, { id: 'creative', label: 'Creative Studio', phase: 4 },
  { id: 'video', label: 'Video Production', phase: 5 }, { id: 'library', label: 'Content Library', phase: 5 },
  { id: 'dist', label: 'Distribution Center', phase: 6 }, { id: 'analytics', label: 'Performance Analytics', phase: 7 },
  { id: 'cost', label: 'Cost Management', phase: 2 }, { id: 'integrations', label: 'Integration Settings', phase: 2 },
  { id: 'logs', label: 'System Logs', phase: 2 }, { id: 'settings', label: 'User Settings', phase: 2 },
]
const pageFromHash = () => {
  const id = location.hash.replace(/^#\//, '')
  return MENU.some(m => m.id === id) ? id : 'overview'
}
const card = 'rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800'
const input = 'w-full rounded-md border border-slate-300 bg-white px-3 py-2 dark:border-slate-600 dark:bg-slate-900'
const btn = 'rounded-md bg-teal-700 px-4 py-2 font-medium text-white hover:bg-teal-800 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500'

function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [mode, setMode] = useState<'in' | 'up'>('in')
  const [msg, setMsg] = useState('')
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!/^\S+@\S+\.\S+$/.test(email)) return setMsg('Format email belum benar.')
    if (password.length < 8) return setMsg('Kata sandi minimal 8 karakter.')
    const { error } = mode === 'in'
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + import.meta.env.BASE_URL } })
    setMsg(error ? error.message : mode === 'up' ? 'Pendaftaran berhasil. Jika diminta, konfirmasi lewat email lalu masuk.' : '')
  }
  return (
    <main className="mx-auto mt-16 max-w-sm p-4">
      <h1 className="mb-1 text-2xl font-bold">AI Affiliate Studio</h1>
      <p className="mb-6 text-slate-600 dark:text-slate-400">{mode === 'in' ? 'Masuk ke akun Anda' : 'Buat akun pemilik'}</p>
      <form onSubmit={submit} className="space-y-3">
        <input className={input} type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} />
        <input className={input} type="password" placeholder="Kata sandi (min. 8 karakter)" value={password} onChange={e => setPassword(e.target.value)} />
        <button className={btn + ' w-full'} type="submit">{mode === 'in' ? 'Masuk' : 'Daftar'}</button>
      </form>
      {msg && <p className="mt-3 text-sm text-amber-700 dark:text-amber-400">{msg}</p>}
      <button className="mt-4 text-sm underline" onClick={() => { setMode(mode === 'in' ? 'up' : 'in'); setMsg('') }}>
        {mode === 'in' ? 'Belum punya akun? Daftar' : 'Sudah punya akun? Masuk'}
      </button>
    </main>
  )
}

function Overview() {
  const [agents, setAgents] = useState<number | null>(null)
  const [pending, setPending] = useState<number | null>(null)
  const [integ, setInteg] = useState<{ name: string; status: string }[] | null>(null)
  const [dbErr, setDbErr] = useState('')
  const [fnErr, setFnErr] = useState('')
  const [n8n, setN8n] = useState('')
  useEffect(() => {
    supabase.from('agents').select('*', { count: 'exact', head: true }).then(r => {
      setAgents(r.count)
      if (r.error) setDbErr('Tabel belum bisa dibaca. Pastikan SQL Fase 1 sudah dijalankan.')
    })
    supabase.from('approval_requests').select('*', { count: 'exact', head: true }).eq('status', 'pending').then(r => setPending(r.count))
    supabase.functions.invoke('integrations-status').then(({ data, error }) => {
      if (error || !Array.isArray(data)) setFnErr('Edge Function “integrations-status” belum dipasang atau tidak bisa dihubungi. Bagian lain tetap berfungsi.')
      else setInteg(data)
    })
  }, [])
  return (
    <div className="space-y-4">
      {dbErr && <p className="text-sm text-amber-700 dark:text-amber-400">{dbErr}</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className={card}><p className="text-sm text-slate-500">Agent terdaftar</p><p className="text-3xl font-bold">{agents ?? (dbErr ? '–' : '…')}</p></div>
        <div className={card}><p className="text-sm text-slate-500">Menunggu persetujuan Anda</p><p className="text-3xl font-bold">{pending ?? (dbErr ? '–' : '…')}</p></div>
      </div>
      <section className={card}>
        <h2 className="mb-2 font-bold">Status integrasi</h2>
        {fnErr && <p className="text-sm text-amber-700 dark:text-amber-400">{fnErr}</p>}
        <ul className="divide-y divide-slate-200 dark:divide-slate-700">
          {integ?.map(i => <li key={i.name} className="flex justify-between py-2 text-sm"><span>{i.name}</span><span>{i.status}</span></li>)}
        </ul>
        <button className="mt-3 rounded-md border px-3 py-1 text-sm dark:border-slate-600" onClick={async () => {
          setN8n('Mengirim…')
          const r = await callApi({ action: 'n8n' })
          setN8n(r.ok ? (r.data?.ok ? 'n8n menerima tes.' : `n8n membalas dengan kode ${r.data?.status}.`) : r.msg ?? 'Gagal.')
        }}>Kirim tes ke n8n</button>
        {n8n && <p className="mt-2 text-sm">{n8n}</p>}
      </section>
    </div>
  )
}

type AgentRow = { id: string; code: string; name: string; role: string; status: string }
type TaskRow = { id: string; agent_id: string; title: string; status: string }
type LogRow = { id: string; level: string; message: string; created_at: string }

async function callApi(body: object): Promise<{ ok: boolean; data?: any; msg?: string }> {
  const { data, error } = await supabase.functions.invoke('agent-api', { body })
  if (!error) return { ok: true, data }
  let msg = 'Edge Function “agent-api” belum dipasang atau tidak bisa dihubungi.'
  try { const j = await (error as any).context.json(); if (j?.error) msg = j.error } catch { /* pakai pesan bawaan */ }
  return { ok: false, msg }
}

function Agents() {
  const [agents, setAgents] = useState<AgentRow[]>([])
  const [tasks, setTasks] = useState<TaskRow[]>([])
  const [logs, setLogs] = useState<LogRow[]>([])
  const [goal, setGoal] = useState('')
  const [sel, setSel] = useState('')
  const [instr, setInstr] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  async function load() {
    const [a, t, l] = await Promise.all([
      supabase.from('agents').select('id,code,name,role,status').order('created_at'),
      supabase.from('agent_tasks').select('id,agent_id,title,status').order('created_at', { ascending: false }).limit(20),
      supabase.from('agent_logs').select('id,level,message,created_at').order('created_at', { ascending: false }).limit(15),
    ])
    setAgents(a.data ?? []); setTasks(t.data ?? []); setLogs(l.data ?? [])
    setSel(cur => cur || a.data?.[0]?.id || '')
  }
  useEffect(() => { load() }, [])
  async function act(body: object, okMsg: string) {
    setBusy(true); setNote('')
    const r = await callApi(body)
    setNote(r.ok ? okMsg : r.msg ?? 'Gagal.')
    setBusy(false); load()
  }
  async function toggle(a: AgentRow) {
    await supabase.from('agents').update({ status: a.status === 'paused' ? 'idle' : 'paused' }).eq('id', a.id)
    load()
  }
  const nameOf = (id: string) => agents.find(a => a.id === id)?.name ?? '—'
  if (!agents.length) return <p className={card}>Belum ada agent. Pastikan SQL Fase 1 sudah dijalankan, lalu daftar akun baru.</p>
  const muted = 'text-sm text-slate-600 dark:text-slate-400'
  return (
    <div className="space-y-4">
      {note && <p className="text-sm text-amber-700 dark:text-amber-400">{note}</p>}
      <section className={card}>
        <h2 className="mb-1 font-bold">Master Agent: buat rencana</h2>
        <p className={muted + ' mb-2'}>Hasilnya hanya tugas berstatus “pending”. Tidak ada yang berjalan sebelum Anda menekan Jalankan.</p>
        <textarea className={input} rows={2} maxLength={1000} placeholder="Contoh: cari ide konten untuk produk botol minum" value={goal} onChange={e => setGoal(e.target.value)} />
        <button className={btn + ' mt-2'} disabled={busy || goal.trim().length < 5} onClick={() => act({ action: 'plan', goal }, 'Rencana dibuat. Lihat daftar tugas.')}>Buat rencana</button>
      </section>
      <section className={card}>
        <h2 className="mb-2 font-bold">Tugas menunggu persetujuan Anda</h2>
        {!tasks.length && <p className={muted}>Belum ada tugas.</p>}
        <ul className="divide-y divide-slate-200 dark:divide-slate-700">
          {tasks.map(t => (
            <li key={t.id} className="flex items-center justify-between gap-2 py-2 text-sm">
              <span><b>{nameOf(t.agent_id)}</b>: {t.title} <i className="text-slate-500">({t.status})</i></span>
              {t.status === 'pending' && <button className={btn} disabled={busy} onClick={() => act({ action: 'run', agent_id: t.agent_id, instruction: t.title, task_id: t.id }, 'Tugas selesai. Lihat log.')}>Jalankan</button>}
            </li>
          ))}
        </ul>
      </section>
      <section className={card}>
        <h2 className="mb-2 font-bold">Kirim instruksi ke satu agent</h2>
        <select className={input + ' mb-2'} value={sel} onChange={e => setSel(e.target.value)}>
          {agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
        <textarea className={input} rows={2} maxLength={2000} placeholder="Tulis instruksi…" value={instr} onChange={e => setInstr(e.target.value)} />
        <button className={btn + ' mt-2'} disabled={busy || instr.trim().length < 2} onClick={() => act({ action: 'run', agent_id: sel, instruction: instr }, 'Selesai. Lihat log.')}>Kirim</button>
      </section>
      <ul className="grid gap-3 sm:grid-cols-2">
        {agents.map(a => (
          <li key={a.id} className={card}>
            <p className="font-bold">{a.name}</p>
            <p className={muted}>{a.role}</p>
            <div className="mt-2 flex items-center justify-between text-xs">
              <span>Status: {a.status}</span>
              <button className="rounded-md border px-2 py-1 dark:border-slate-600" onClick={() => toggle(a)}>{a.status === 'paused' ? 'Aktifkan' : 'Jeda'}</button>
            </div>
          </li>
        ))}
      </ul>
      <section className={card}>
        <h2 className="mb-2 font-bold">Log aktivitas</h2>
        {!logs.length && <p className={muted}>Belum ada aktivitas.</p>}
        <ul className="space-y-3">
          {logs.map(l => (
            <li key={l.id}>
              <p className="text-xs text-slate-500">{l.level} · {new Date(l.created_at).toLocaleString('id-ID')}</p>
              <pre className="whitespace-pre-wrap font-sans text-sm">{l.message.slice(0, 1200)}</pre>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [page, setPage] = useState(pageFromHash)
  useEffect(() => { const f = () => setPage(pageFromHash()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  const go = (id: string) => { location.hash = '/' + id }
  const [dark, setDark] = useState(() => localStorage.getItem('theme') ? localStorage.getItem('theme') === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches)
  useEffect(() => { document.documentElement.classList.toggle('dark', dark); localStorage.setItem('theme', dark ? 'dark' : 'light') }, [dark])
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  if (!configured) return <p className="m-6 max-w-md">Supabase belum diatur. Di GitHub Pages: buka Settings → Secrets and variables → Actions → tab <b>Variables</b> (bukan Secrets) dan pastikan ada <code>VITE_SUPABASE_URL</code> (diawali https://) serta <code>VITE_SUPABASE_PUBLISHABLE_KEY</code>, namanya persis, lalu jalankan ulang workflow. Di komputer sendiri: isi <code>web/.env</code>.</p>
  if (!session) return <Login />

  const current = MENU.find(m => m.id === page)!
  const navBtn = (id: string) => `whitespace-nowrap rounded-md px-3 py-2 text-left text-sm ${page === id ? 'bg-teal-700 text-white' : 'hover:bg-slate-100 dark:hover:bg-slate-800'}`
  return (
    <div className="flex min-h-screen">
      <aside className="hidden w-60 shrink-0 flex-col gap-1 border-r border-slate-200 p-3 dark:border-slate-700 md:flex">
        <p className="mb-3 px-3 font-bold">AI Affiliate Studio</p>
        {MENU.map(m => <button key={m.id} className={navBtn(m.id)} onClick={() => go(m.id)}>{m.label}</button>)}
      </aside>
      <div className="min-w-0 flex-1">
        <header className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-700">
          <h1 className="text-lg font-bold">{current.label}</h1>
          <div className="flex gap-2 text-sm">
            <button className="rounded-md border px-3 py-1 dark:border-slate-600" onClick={() => setDark(!dark)}>{dark ? 'Mode terang' : 'Mode gelap'}</button>
            <button className="rounded-md border px-3 py-1 dark:border-slate-600" onClick={() => supabase.auth.signOut()}>Keluar</button>
          </div>
        </header>
        <main className="p-4 pb-24 md:pb-6">
          {page === 'overview' ? <Overview />
            : page === 'agents' ? <Agents />
            : <p className={card}>Halaman ini belum dibangun. Dijadwalkan di Fase {current.phase}.</p>}
        </main>
      </div>
      <nav className="fixed inset-x-0 bottom-0 z-10 flex gap-1 overflow-x-auto border-t border-slate-200 bg-white p-2 dark:border-slate-700 dark:bg-slate-900 md:hidden">
        {MENU.map(m => <button key={m.id} className={navBtn(m.id)} onClick={() => go(m.id)}>{m.label}</button>)}
      </nav>
    </div>
  )
}
