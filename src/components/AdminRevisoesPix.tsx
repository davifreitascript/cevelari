import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'

type Registro = {
  id: string; formando_nome: string; presente_titulo: string; valor_centavos: number;
  ambiente: 'teste' | 'producao'; txid: string; status: string; criado_em: string;
  confirmado_em: string | null; cancelado_em: string | null; motivo: string | null
}
const moeda = (valor: number) => (Number(valor) / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const rotulos: Record<string,string> = { aguardando_pagamento: 'Aguardando conferência', recebido_informado: 'Recebimento informado', prazo_encerrado: 'Prazo encerrado', cancelado: 'Registro cancelado' }
const botao = 'rounded-lg border border-white/15 px-3 py-2 text-sm disabled:opacity-50 hover:border-[#c5a46d]/60'

export default function AdminRevisoesPix() {
  const { mfaVerificado, session } = useAuth()
  const [aberto, setAberto] = useState(false)
  return <details className="rounded-xl border border-white/10 bg-[#181818] p-4 sm:p-6" onToggle={e => setAberto(e.currentTarget.open)}>
    <summary className="cursor-pointer font-semibold">Revisão de contribuições Pix</summary>
    {aberto && (mfaVerificado && session ? <Revisoes key={session.user.id} /> : <p className="mt-4 text-sm text-gray-400">Confirme a autenticação em duas etapas para revisar contribuições.</p>)}
  </details>
}

function Revisoes() {
  const [lista, setLista] = useState<Registro[]>([])
  const [pagina, setPagina] = useState(0)
  const [revisao, setRevisao] = useState(0)
  const [carregando, setCarregando] = useState(true)
  const [ocupado, setOcupado] = useState(false)
  const [alvo, setAlvo] = useState<Registro | null>(null)
  const [motivo, setMotivo] = useState('')
  const [declaracao, setDeclaracao] = useState(false)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const lock = useRef(false)
  useEffect(() => {
    let ativo = true
    void (async () => {
      try {
        const { data, error } = await supabase.rpc('listar_revisoes_pix_direto_admin', { p_pagina: pagina })
        if (error || !Array.isArray(data)) throw error ?? new Error()
        if (ativo) setLista(data)
      } catch { if (ativo) { setLista([]); setErro('Não foi possível carregar as contribuições.') } }
      finally { if (ativo) setCarregando(false) }
    })()
    return () => { ativo = false }
  }, [pagina, revisao])

  async function cancelar() {
    if (lock.current || !alvo || !declaracao || motivo.trim().length < 10 || motivo.trim().length > 500) return
    lock.current = true; setOcupado(true); setErro(''); setAviso('')
    try {
      const { data, error } = await supabase.rpc('cancelar_registro_pix_direto_admin', { p_id: alvo.id, p_motivo: motivo.trim(), p_declaracao: declaracao, p_status_esperado: alvo.status })
      if (error || data !== true) throw error ?? new Error()
      setAlvo(null); setAviso('Registro cancelado. O histórico foi preservado e a arrecadação recalculada.'); setCarregando(true); setRevisao(n => n + 1)
    } catch { setErro('Não foi possível concluir a revisão. Atualize a lista antes de tentar novamente.') }
    finally { lock.current = false; setOcupado(false) }
  }
  const bloqueado = ocupado || carregando
  return <div className="mt-4 space-y-4">
    <p className="text-sm text-gray-400">Revise registros contestados. O cancelamento é contábil na Celevari: não cancela nem devolve dinheiro no banco.</p>
    {erro && <p role="alert" className="text-sm text-red-400">{erro}</p>}
    {aviso && <p role="status" className="text-sm text-emerald-400">{aviso}</p>}
    <div className="flex justify-end"><button className={botao} disabled={bloqueado} onClick={() => { setAlvo(null); setErro(''); setCarregando(true); setRevisao(n => n + 1) }}>Atualizar</button></div>
    {carregando ? <p role="status" className="text-sm text-gray-400">Carregando...</p> : lista.length === 0 ? <p className="text-sm text-gray-400">Nenhum registro nesta página.</p> :
      <ul className="divide-y divide-white/10 rounded-lg border border-white/10">
        {lista.map(item => <li key={item.id} className="p-4 space-y-2">
          <div className="flex flex-wrap justify-between gap-2"><div className="min-w-0"><p className="font-medium break-words">{item.formando_nome} · {item.presente_titulo}</p><p className="text-xs text-gray-400">{item.ambiente === 'teste' ? 'Simulação' : 'Produção'} · {rotulos[item.status] ?? item.status}</p></div><strong>{moeda(item.valor_centavos)}</strong></div>
          <p className="break-all text-xs text-gray-400">TXID: {item.txid} · {new Date(item.criado_em).toLocaleString('pt-BR')}</p>
          {item.confirmado_em && <p className="text-xs text-gray-400">Confirmado em {new Date(item.confirmado_em).toLocaleString('pt-BR')}</p>}
          {item.cancelado_em ? <p className="break-words text-sm text-gray-400">Cancelado em {new Date(item.cancelado_em).toLocaleString('pt-BR')}. Motivo: {item.motivo}</p> :
            <button className={botao} disabled={bloqueado} onClick={() => { setAlvo(item); setMotivo(''); setDeclaracao(false); setErro(''); setAviso('') }}>Revisar registro</button>}
          {alvo?.id === item.id && <form className="space-y-3 rounded-lg border border-[#c5a46d]/40 p-3" onSubmit={e => { e.preventDefault(); void cancelar() }}>
            <p className="text-sm font-medium">Cancelar registro de {moeda(item.valor_centavos)}</p>
            <p className="text-xs text-gray-400">A operação retira o valor da meta se confirmado, sem apagar o histórico. Não é um estorno. Não pode ser desfeita por este painel.</p>
            <label className="block text-sm">Motivo da revisão<textarea className="mt-1 block w-full rounded-lg border border-white/15 bg-[#222] p-2" required minLength={10} maxLength={500} value={motivo} onChange={e => setMotivo(e.target.value)} disabled={bloqueado} /></label>
            <label className="flex gap-2 text-sm"><input type="checkbox" checked={declaracao} onChange={e => setDeclaracao(e.target.checked)} disabled={bloqueado} />Confirmo que revisei este registro e autorizo o cancelamento contábil.</label>
            <div className="flex flex-wrap gap-2"><button type="submit" className={botao+' text-red-400'} disabled={bloqueado || !declaracao || motivo.trim().length < 10}>{ocupado?'Cancelando...':'Cancelar registro'}</button><button type="button" className={botao} disabled={bloqueado} onClick={() => setAlvo(null)}>Voltar</button></div>
          </form>}
        </li>)}
      </ul>}
    <div className="flex justify-between items-center"><button className={botao} disabled={bloqueado || pagina === 0} onClick={() => { setAlvo(null); setErro(''); setCarregando(true); setPagina(n => n - 1) }}>Anterior</button><span className="text-xs">Página {pagina+1}</span><button className={botao} disabled={bloqueado || lista.length < 30} onClick={() => { setAlvo(null); setErro(''); setCarregando(true); setPagina(n => n + 1) }}>Próxima</button></div>
  </div>
}
