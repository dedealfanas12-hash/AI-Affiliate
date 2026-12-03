// Supabase Edge Function: integrations-status
// Melaporkan apakah kunci integrasi sudah diisi di Supabase Secrets. Tidak menguji koneksi.
// Hanya pengguna yang sudah login yang bisa memanggilnya. Tidak memakai Secret key/service_role.
import { createClient } from 'jsr:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

const INTEGRATIONS: [string, string][] = [
  ['Google Gemini', 'GEMINI_API_KEY'], ['n8n', 'N8N_WEBHOOK_URL'], ['Creatomate', 'CREATOMATE_API_KEY'],
  ['Tavily', 'TAVILY_API_KEY'], ['OpenAI (opsional)', 'OPENAI_API_KEY'], ['ElevenLabs (opsional)', 'ELEVENLABS_API_KEY'],
]

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const token = (req.headers.get('Authorization') ?? '').replace('Bearer ', '')
    if (!token) return json({ error: 'Belum login' }, 401)
    const client = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!)
    const { data, error } = await client.auth.getUser(token)
    if (error || !data.user) return json({ error: 'Token tidak valid' }, 401)
    return json(INTEGRATIONS.map(([name, env]) => ({
      name,
      status: Deno.env.get(env) ? 'KUNCI TERISI (belum diuji)' : 'NOT CONNECTED',
    })))
  } catch {
    return json({ error: 'Kesalahan di server' }, 500)
  }
})
