import { createClient } from '@supabase/supabase-js'

// Variabel kosong ("") atau salah ketik tidak boleh membuat aplikasi mogok: tampilkan pesan, bukan layar kosong.
const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim()
const key = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim()
export const configured = Boolean(url && /^https?:\/\//.test(url) && key)
export const supabase = createClient(configured ? url! : 'http://localhost', configured ? key! : 'belum-diisi')
