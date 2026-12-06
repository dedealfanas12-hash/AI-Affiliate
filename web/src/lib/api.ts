import { supabase } from './supabase'

// Memanggil Edge Function "agent-api". Pesan error dari fungsi ditampilkan apa adanya.
export async function callApi(body: object): Promise<{ ok: boolean; data?: any; msg?: string }> {
  const { data, error } = await supabase.functions.invoke('agent-api', { body })
  if (!error) return { ok: true, data }
  let msg = 'Edge Function “agent-api” belum dipasang atau tidak bisa dihubungi.'
  try { const j = await (error as any).context.json(); if (j?.error) msg = j.error } catch { /* pakai pesan bawaan */ }
  return { ok: false, msg }
}
