import { createClient } from 'npm:@supabase/supabase-js@2.120.0'
import { processarManutencao } from './handler.ts'

Deno.serve(req => processarManutencao(req, {
  segredo: Deno.env.get('NOTIFICACOES_SECRET'),
  chave: Deno.env.get('RESEND_API_KEY'),
  banco: () => createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } }),
}))
