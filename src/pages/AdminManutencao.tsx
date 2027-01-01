import { useDialogo } from '../context/DialogoContext'
import { useToast } from '../context/ToastContext'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Clock3, Wrench, ShieldCheck } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { consultarManutencao } from '../lib/consultarManutencao'
import type { ConsultaManutencao } from '../lib/consultarManutencao'
import { mensagemPadrao, paraDataLocal, validarPrevisao } from '../lib/manutencao'
import PainelSidebar from '../components/PainelSidebar'
import { BannerManutencao } from '../components/AvisoManutencao'

const campo = 'block w-full rounded-lg border border-white/20 bg-[#121212] p-3 mt-2 text-sm'
const botao = 'inline-flex min-h-11 items-center justify-center rounded-lg border border-[#c5a46d]/60 px-4 py-2.5 text-sm font-medium text-[#c5a46d] hover:bg-[#c5a46d]/10 disabled:opacity-50'

function ConfiguracaoManutencao() {
  const confirmarAcao = useDialogo()
  const notificar = useToast()
  const [consulta, setConsulta] = useState<ConsultaManutencao | null>(null)
  const [mensagem, setMensagem] = useState(mensagemPadrao)
  const [previsao, setPrevisao] = useState('')
  const [versao, setVersao] = useState(0)
  const [estado, setEstado] = useState<'carregando' | 'pronto' | 'erro'>('carregando')
  const [salvando, setSalvando] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [emails, setEmails] = useState<{pendentes:number;processando:number;aceitos:number;rejeitados:number;indeterminados:number;inelegiveis:number} | null>(null)
  const [falha, setFalha] = useState(false)
  const [consultaEmailsFalhou, setConsultaEmailsFalhou] = useState(false)

  useEffect(() => {
    let montado = true
    consultarManutencao().then(resultado => {
      if (!montado) return
      setConsulta(resultado)
      setMensagem(resultado.aviso.mensagem)
      setPrevisao(paraDataLocal(resultado.aviso.previsao_fim))
      setEstado('pronto')
      void supabase.rpc('resumo_emails_manutencao').then(({data, error}) => { if (montado) { setEmails(error ? null : data); setConsultaEmailsFalhou(!!error) } })
    }).catch(() => {
      if (montado) setEstado('erro')
    })
    return () => { montado = false }
  }, [versao])

  function recarregar() {
    setEstado('carregando')
    setFeedback('')
    setVersao(v => v + 1)
  }

  async function salvar(ativar: boolean) {
    if (!consulta || salvando) return
    setFalha(false)
    setFeedback('')
    const texto = mensagem.trim()
    const fim = validarPrevisao(previsao, Date.now() + consulta.ajusteRelogio)
    if (ativar && (!fim || !texto || texto.length > 200)) {
      setFalha(true)
      setFeedback('Informe uma mensagem e uma previsão de término futura.')
      return
    }
    if (!ativar && !(await confirmarAcao({ titulo: 'Encerrar manutenção?', mensagem: 'Encerrar a manutenção e retirar o aviso do site?', acao: 'Encerrar manutenção', tom: 'aviso' }))) return

    setSalvando(true)
    try {
      const valores = ativar
        ? { ativo: true, mensagem: texto, previsao_fim: fim }
        : { ativo: false, previsao_fim: null }
      const { data, error } = await supabase.from('aviso_manutencao_site')
        .update(valores)
        .eq('id', 1)
        .eq('atualizado_em', consulta.aviso.atualizado_em)
        .select('ativo,mensagem,previsao_fim,atualizado_em')
        .maybeSingle()
      if (error || !data) {
        setFalha(true)
        setFeedback(error?.message?.includes('MANUTENCAO_EMAIL_INVALIDO')
          ? 'Não é possível iniciar: há formandos sem e-mail confirmado, válido ou exclusivo. Verifique os cadastros e tente novamente.'
          : error?.code === '22023'
          ? 'A previsão deve estar no futuro. Ajuste o horário e tente novamente.'
          : 'Não foi possível salvar. Confira suas permissões e recarregue a configuração antes de tentar novamente.')
        return
      }
      setConsulta({ aviso: data, ajusteRelogio: consulta.ajusteRelogio })
      const resumo = await supabase.rpc('resumo_emails_manutencao')
      setEmails(resumo.error ? null : resumo.data)
      setConsultaEmailsFalhou(!!resumo.error)
      setMensagem(data.mensagem)
      setPrevisao(paraDataLocal(data.previsao_fim))
      notificar('sucesso', ativar ? 'Aviso publicado. O site será atualizado em instantes.' : 'Manutenção encerrada. O aviso será removido em instantes.')
    } catch {
      setFalha(true)
      setFeedback('Falha de conexão. Recarregue a configuração para conferir o estado antes de tentar novamente.')
    } finally {
      setSalvando(false)
    }
  }

  async function reenviarRejeitados() {
    if (salvando || !(await confirmarAcao({ titulo: 'Reenviar avisos?', mensagem: 'Reenviar apenas os avisos rejeitados pelo provedor? Avisos com resultado incerto não serão reenviados.', acao: 'Reenviar avisos', tom: 'aviso' }))) return
    setSalvando(true)
    try {
      const { data, error } = await supabase.rpc('reagendar_emails_manutencao')
      if (error) throw error
      const resumo = await supabase.rpc('resumo_emails_manutencao')
      setEmails(resumo.error ? null : resumo.data)
      setConsultaEmailsFalhou(!!resumo.error)
      setFalha(false)
      setFeedback(data > 0 ? `${data} aviso(s) rejeitado(s) voltou(voltaram) à fila.` : 'Nenhum aviso elegível para nova tentativa. Verifique o limite de três tentativas.')
    } catch {
      setFalha(true)
      setFeedback('Não foi possível reenfileirar os avisos. Atualize o status antes de tentar novamente.')
    } finally { setSalvando(false) }
  }

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    void salvar(true)
  }

  if (estado === 'carregando') return <p role="status" className="text-white/70">Carregando configuração…</p>
  if (estado === 'erro' || !consulta) return <div className="space-y-3">
    <p role="alert" className="text-red-400">Não foi possível carregar a manutenção.</p>
    <button type="button" className={botao} onClick={recarregar}>Tentar novamente</button>
  </div>

  const ativo = consulta.aviso.ativo
  const zona = Intl.DateTimeFormat().resolvedOptions().timeZone

  return <div className="space-y-5">
    <section className="rounded-xl border border-white/10 bg-[#191919] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className={`grid size-11 shrink-0 place-items-center rounded-lg ${ativo ? 'bg-[#c5a46d]/15 text-[#d7ba85]' : 'bg-white/5 text-emerald-400'}`}>
            {ativo ? <Wrench size={21} aria-hidden="true" /> : <ShieldCheck size={21} aria-hidden="true" />}
          </span>
          <div>
            <h2 className="font-medium">{ativo ? 'Manutenção em andamento' : 'Aviso desativado'}</h2>
            <p className="mt-1 text-sm text-white/60">{ativo ? 'O aviso está visível no site público.' : 'Nenhum aviso está sendo exibido.'}</p>
          </div>
        </div>
        <button type="button" className={botao} disabled={salvando} onClick={recarregar}>Atualizar status</button>
      </div>
      {ativo && <div className="mt-4 space-y-2">
        <p className="text-sm text-white/60">Aviso publicado</p>
        <div className="overflow-hidden rounded-lg"><BannerManutencao aviso={consulta.aviso} ajusteRelogio={consulta.ajusteRelogio} /></div>
        <p className="text-sm text-white/60">O aviso permanece ativo mesmo após o término da previsão, até que você encerre a manutenção.</p>
      </div>}
    </section>

    <section className="min-w-0 rounded-xl border border-white/10 bg-[#191919] p-5 text-sm" aria-live="polite">
      <h2 className="font-medium">Avisos por e-mail</h2>
      <p className="mt-1 text-xs text-white/60">Resumo da última manutenção</p>
      {emails ? <>
        <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {([
            ['Pendentes', emails.pendentes],
            ['Em processamento', emails.processando],
            ['Aceitos pelo provedor', emails.aceitos],
            ['Rejeitados', emails.rejeitados],
            ['Resultado incerto', emails.indeterminados],
            ['Cadastro alterado', emails.inelegiveis],
          ] as const).map(([rotulo, quantidade]) => (
            <div key={rotulo} className="min-w-0 rounded-lg bg-white/5 px-3 py-2.5">
              <dt className="text-xs leading-4 text-white/60">{rotulo}</dt>
              <dd className="mt-1 text-lg font-semibold leading-6 tabular-nums">{quantidade}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-xs leading-5 text-white/60">Aceito pelo provedor não confirma a entrega do e-mail.</p>
        {emails.indeterminados > 0 && <p className="mt-2 text-xs leading-5 text-amber-300">Verifique os resultados incertos no provedor antes de uma nova tentativa.</p>}
      </> : <p className="mt-3 text-white/70">{consultaEmailsFalhou ? 'Não foi possível consultar o estado dos envios.' : 'Nenhum envio de manutenção registrado.'}</p>}
      {emails && emails.rejeitados > 0 && <button type="button" className={`${botao} mt-3`} disabled={salvando} onClick={() => void reenviarRejeitados()}>Reenviar rejeitados</button>}
    </section>
    <form onSubmit={enviar} className="rounded-xl border border-white/10 bg-[#191919] p-5 sm:p-6 space-y-5">
      <div>
        <h2 className="font-medium text-lg">{ativo ? 'Editar manutenção' : 'Publicar aviso'}</h2>
        <p className="mt-1 text-sm text-white/60">O aviso será mostrado acima do cabeçalho. Ao iniciar, os formandos elegíveis serão notificados por e-mail.</p>
      </div>
      <fieldset disabled={salvando} className="space-y-5 min-w-0">
        <label className="block text-sm font-medium">
          Mensagem para os visitantes
          <textarea className={campo} value={mensagem} onChange={e => setMensagem(e.target.value)} required maxLength={200} rows={3} />
          <span className="mt-1 block text-right text-xs text-white/60">{mensagem.length}/200</span>
        </label>
        <label className="block text-sm font-medium">
          <span className="flex items-center gap-2"><Clock3 size={16} aria-hidden="true" /> Previsão de término</span>
          <span className="mt-2 grid min-w-0 grid-cols-[minmax(0,1fr)]">
            <input type="datetime-local" className={`${campo} !mt-0 min-w-0 max-w-full appearance-none`} value={previsao} onChange={e => setPrevisao(e.target.value)} required />
          </span>
          <span className="mt-2 block text-xs text-white/60">Fuso horário do dispositivo: {zona}. No site, a previsão será exibida no horário de Brasília.</span>
        </label>
        <div role={falha ? 'alert' : 'status'} className={`text-sm ${falha ? 'text-red-400' : 'text-emerald-400'}`}>{feedback}</div>
        <div className="flex flex-wrap gap-3">
          <button type="submit" className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#a1844f] px-4 py-2.5 text-sm font-semibold text-[#171614] disabled:opacity-50">
            {salvando ? 'Salvando…' : ativo ? 'Salvar alterações' : 'Iniciar manutenção'}
          </button>
          {ativo && <button type="button" className={botao} onClick={() => void salvar(false)}>Encerrar manutenção</button>}
        </div>
      </fieldset>
    </form>
  </div>
}

export default function AdminManutencao() {
  const { session, signOut, mfaConfigurado, mfaVerificado } = useAuth()
  return <div className="flex min-h-screen flex-col bg-[#111] text-white md:flex-row">
    <PainelSidebar area="admin" onLogout={signOut} />
    <main className="min-w-0 flex-1 p-5 sm:p-8 lg:p-12">
      <div className="mx-auto max-w-3xl space-y-5">
        <h1 className="font-serif text-3xl sm:text-4xl">Manutenção</h1>
        {mfaConfigurado && mfaVerificado
          ? <ConfiguracaoManutencao key={session?.user.id} />
          : <section className="space-y-3 rounded-xl border border-white/10 bg-[#191919] p-5">
              <p>Para publicar avisos de manutenção, é necessário configurar e verificar a autenticação em duas etapas.</p>
              <Link className={botao} to={mfaConfigurado ? '/verificar-2fa' : '/configurar-2fa'}>Verificar segurança</Link>
            </section>}
      </div>
    </main>
  </div>
}

