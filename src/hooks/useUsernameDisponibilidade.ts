import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { estadoUsername, type ResultadoUsername } from '../lib/usernameDisponibilidade'

export function useUsernameDisponibilidade(username: string, salvo: string, perfilId: string, equipe: boolean, ativo: boolean) {
  const [resultado, setResultado] = useState<ResultadoUsername | null>(null)
  const estado = estadoUsername(username, salvo, perfilId, resultado)
  useEffect(() => {
    if (!ativo || !username || username === salvo || !/^[a-z0-9_]{3,24}$/.test(username)) return
    let vigente = true
    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      try {
        const {data,error} = await supabase.rpc('perfil_username_disponibilidade', {p_username: username, p_equipe: equipe}).abortSignal(controller.signal)
        if (!vigente) return
        setResultado({perfilId,username,estado:!error && (data==='disponivel'||data==='indisponivel'||data==='invalido') ? data : 'erro'})
      } catch {
        if (vigente) setResultado({perfilId,username,estado:'erro'})
      }
    }, 350)
    return () => { vigente = false; window.clearTimeout(timer); controller.abort() }
  }, [username,salvo,perfilId,equipe,ativo])
  return {estado, limpar:()=>setResultado(null), indisponivel:()=>setResultado({perfilId,username,estado:'indisponivel'})}
}
