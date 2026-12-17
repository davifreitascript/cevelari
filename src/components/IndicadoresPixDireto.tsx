import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

type Resumo = { recebido_centavos: string; pendente_centavos: string; recebidos: number; pendentes: number; habilitados: number }
type Props = { admin: boolean; autorizado: boolean; identidade: string }

export default function IndicadoresPixDireto(props: Props) {
  return <IndicadoresInternos key={JSON.stringify([props.admin, props.autorizado, props.identidade])} {...props} />
}

function IndicadoresInternos({ admin, autorizado }: Props) {
  const [resumo, setResumo] = useState<Resumo | null>(null)
  const [erro, setErro] = useState(false)
  const [revisao, setRevisao] = useState(0)
  useEffect(() => {
    let cancelado = false
    if (autorizado) void (async () => {
      try {
        const { data, error } = await supabase.rpc(admin ? 'resumo_pix_direto_admin' : 'resumo_pix_direto_formando')
        if (error || !data) throw new Error('Resumo indisponível')
        if (!cancelado) setResumo(data as Resumo)
      } catch { if (!cancelado) setErro(true) }
    })()
    return () => { cancelado = true }
  }, [admin, autorizado, revisao])
  const moeda = (v: string) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(v) / 100)
  const itens = resumo ? [ ['Recebimentos informados', moeda(resumo.recebido_centavos)], ['Valor aguardando conferência', moeda(resumo.pendente_centavos)], ['Recebimentos informados (quantidade)', resumo.recebidos], [admin ? 'Formandos autorizados em produção' : 'Contribuições aguardando conferência', admin ? resumo.habilitados : resumo.pendentes] ] : []
  return <section className="mt-6 rounded-xl border border-white/10 bg-[#181818] p-5 sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-serif">Pix direto · produção</h2><button type="button" disabled={!autorizado} onClick={() => { setResumo(null); setErro(false); setRevisao(v => v + 1) }} className="rounded-lg border border-[#c5a46d]/40 px-4 py-2 text-sm text-[#c5a46d] disabled:opacity-50">Atualizar</button></div>
    <p className="mt-2 text-sm text-gray-400">Valores declarados pelos formandos, sem verificação bancária. Simulações e histórico Mercado Pago não incluídos.</p>
    {!autorizado ? <p className="mt-4 text-sm text-gray-300">Valide a autenticação de dois fatores para consultar os indicadores.</p> : erro ? <p role="alert" className="mt-4 text-red-400">Não foi possível carregar os indicadores.</p> : !resumo ? <p role="status" className="mt-4 text-gray-400">Carregando indicadores...</p> : <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">{itens.map(([titulo, valor]) => <div key={titulo} className="rounded-lg border border-white/10 bg-[#1b1b1b] p-4"><p className="text-sm text-gray-400">{titulo}</p><p className="mt-2 break-words text-xl font-semibold text-[#c5a46d]">{valor}</p></div>)}</div>}
  </section>
}
