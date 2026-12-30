import { supabase } from './supabase'

export const VERSAO_MARKETPLACE = '1.6'
export const checkoutMarketplaceTeste=import.meta.env.VITE_SUPABASE_URL==='https://lutsejvjiinjvzgrjtrw.supabase.co' && import.meta.env.VITE_MP_MARKETPLACE_CHECKOUT_TESTE==='true'
export async function marketplaceDisponivel(presenteId:string) {
 if(!checkoutMarketplaceTeste)return false
 try{
  const {data,error}=await supabase.functions.invoke('mp-marketplace-checkout',{body:{acao:'disponibilidade',presente_id:presenteId}})
  return !error&&data?.disponivel===true
 }catch{return false}
}
