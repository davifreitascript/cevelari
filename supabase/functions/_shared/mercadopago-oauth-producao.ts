export type Token = {vendedor:string;access:string;refresh:string;expira:string}
export function validarTokenLive(t:Record<string,unknown>,esperado?:string):Token|null{
 const scopes=typeof t.scope==='string'?t.scope.split(/\s+/):[]
 if(t.live_mode!==true||typeof t.user_id!=='number'||!Number.isSafeInteger(t.user_id)||t.user_id<=0||!/^[1-9][0-9]{0,14}$/.test(String(t.user_id))||(esperado!==undefined&&String(t.user_id)!==esperado)||typeof t.access_token!=='string'||!/^APP_USR-\S+$/.test(t.access_token)||t.access_token.length>2048||typeof t.refresh_token!=='string'||!t.refresh_token||t.refresh_token.length>2048||typeof t.expires_in!=='number'||!Number.isSafeInteger(t.expires_in)||t.expires_in<60||t.expires_in>366*86400||!['read','write','offline_access'].every(s=>scopes.includes(s)))return null
 return {vendedor:String(t.user_id),access:t.access_token,refresh:t.refresh_token,expira:new Date(Date.now()+t.expires_in*1000).toISOString()}
}
export async function verificarVendedorLive(t:Token,enviar:typeof fetch=fetch):Promise<boolean|null>{
 const headers={Authorization:'Bearer '+t.access,Accept:'application/json'}
 const perfil=await enviar('https://api.mercadolibre.com/users/me',{method:'GET',headers,signal:AbortSignal.timeout(5000)})
 if(!perfil.ok)return null
 const u=await perfil.json()
 if(String(u.id)!==t.vendedor||u.site_id!=='MLB'||!Array.isArray(u.tags)||u.tags.includes('test_user'))return null
 const metodos=await enviar('https://api.mercadopago.com/v1/payment_methods',{method:'GET',headers,signal:AbortSignal.timeout(5000)})
 if(!metodos.ok)return null
 const lista=await metodos.json()
 if(!Array.isArray(lista))return null
 return lista.some(p=>p?.id==='pix'&&p.status==='active'&&p.payment_type_id==='bank_transfer')
}
