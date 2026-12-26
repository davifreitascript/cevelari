import { createClient } from 'npm:@supabase/supabase-js@2.120.0'
import { receberComprovante } from './handler.ts'

Deno.serve(req => receberComprovante(req, () =>
  createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}})))
