// Local sandbox diagnostic only. No Supabase client, no database changes.
import { createEfiSandboxAdapter, efiSandboxReceiverFingerprint } from '../supabase/functions/_shared/pix2-efi.ts'
type Runtime = {env:{get(name:string):string|undefined};exit(code:number):never}
const runtime=(globalThis as typeof globalThis & {Deno?:Runtime}).Deno
if(!runtime) throw new Error('Execute using Deno in an isolated local environment.')
const deno=runtime
function get(name:string):string{
  const v=deno.env.get(name)
  if(!v) throw new Error('Missing sandbox configuration: '+name)
  return v
}
try {
  const creds={clientId:get('EFI_SANDBOX_CLIENT_ID'),clientSecret:get('EFI_SANDBOX_CLIENT_SECRET'),
    certificatePem:get('EFI_SANDBOX_CERT_PEM'),privateKeyPem:get('EFI_SANDBOX_KEY_PEM'),
    bindingKeyHex:get('EFI_SANDBOX_BINDING_KEY_HEX')}
  const id='00000000-0000-4000-8000-000000000001'
  const expected=get('EFI_SANDBOX_EXPECTED_RECEIVER_KEY')
  const end=get('EFI_SANDBOX_E2E_ID')
  if(!/^E[A-Za-z0-9]{31}$/.test(end)) throw new Error('Invalid sandbox ID')
  const conta_ref_hash=await efiSandboxReceiverFingerprint(expected,creds.bindingKeyHex)
  const adapter=createEfiSandboxAdapter(async connectionId=>connectionId===id?creds:null)
  await adapter.queryCredit({id,ambiente:'teste',provedor:'efi',modalidade:'api_pix',conta_ref_hash},'TESTE-'+end)
  console.log('EFI_SANDBOX: consulta de recebimento e vínculo da chave validados; nenhum registro gravado.')
} catch {
  // No raw bank data, URL, access token, key, certificate or credentials in logs.
  console.error('EFI_SANDBOX: consulta não validada. Revise configuração local, escopo, certificado, E2E, TXID e chave recebedora.')
  deno.exit(1)
}
