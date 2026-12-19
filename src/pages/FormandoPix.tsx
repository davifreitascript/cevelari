import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { KeyRound, Plus, Star, Pencil, Trash2, ShieldCheck, ArrowLeft, RefreshCw } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'
import PainelSidebar from '../components/PainelSidebar'

type Tipo = 'cpf' | 'cnpj' | 'email' | 'telefone' | 'aleatoria'
type Acao = 'adicionar' | 'editar' | 'principal' | 'excluir'
type Chave = {
  id: string
  tipo: Tipo
  chave_mascarada: string
  nome_titular: string
  cidade_titular: string
  principal: boolean
  ativo: boolean
}
type Rascunho = {
  id: string | null
  tipo: Tipo
  chave: string
  nome: string
  cidade: string
  confirmou: boolean
}

const tipos: Record<Tipo, string> = {
  cpf: 'CPF',
  cnpj: 'CNPJ',
  email: 'E-mail',
  telefone: 'Telefone',
  aleatoria: 'Chave aleatória',
}
const vazio = (): Rascunho => ({
  id: null, tipo: 'cpf', chave: '', nome: '', cidade: '', confirmou: false,
})

const mensagens: Record<string, string> = {
  PIX_MFA_OBRIGATORIO: 'Confirme sua autenticação em dois fatores novamente.',
  PIX_ACESSO_NEGADO: 'Não foi possível identificar sua conta de formando.',
  PIX_CHAVE_DUPLICADA: 'Esta chave já está cadastrada.',
  PIX_LIMITE_ATINGIDO: 'Você já possui cinco chaves cadastradas.',
  PIX_ULTIMA_CHAVE: 'Você precisa manter pelo menos uma chave ativa.',
  PIX_TROQUE_PRINCIPAL: 'Defina outra chave como principal antes de excluir esta.',
  PIX_CHAVE_INDISPONIVEL: 'Esta chave não está disponível. Atualize a lista.',
  PIX_DADOS_INVALIDOS: 'Confira o formato da chave e os dados do titular.',
}
const campo = 'mt-2 w-full min-w-0 rounded-md border border-white/15 bg-[#202020] px-3 py-3 text-sm text-white outline-none focus:border-[#c5a46d] disabled:opacity-50'
const botao = 'inline-flex items-center justify-center gap-2 rounded-md border border-white/15 px-4 py-2.5 text-sm text-gray-300 transition hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-40'
const botaoDourado = 'inline-flex items-center justify-center gap-2 rounded-md bg-[#c5a46d] px-4 py-2.5 text-sm font-semibold text-[#111111] transition hover:bg-[#d7ba85] disabled:cursor-not-allowed disabled:opacity-40'

function normalizarTexto(valor: string) {
  return valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .trim().replace(/\s+/g, ' ').toUpperCase()
}

function normalizarChave(tipo: Tipo, valor: string) {
  const chave = valor.trim()
  if (tipo === 'cpf' || tipo === 'cnpj') return chave.replace(/[./\s-]/g, '')
  if (tipo === 'telefone') {
    const limpo = chave.replace(/[()\s-]/g, '')
    if (limpo.startsWith('+')) return limpo
    if (/^\d{10,11}$/.test(limpo)) return '+55' + limpo
    if (/^55\d{10,11}$/.test(limpo)) return '+' + limpo
    return limpo
  }
  return chave.toLowerCase()
}

function validarChave(tipo: Tipo, chave: string) {
  if (new TextEncoder().encode(chave).length > 77) return false
  switch (tipo) {
    case 'cpf': return /^\d{11}$/.test(chave)
    case 'cnpj': return /^\d{14}$/.test(chave)
    case 'telefone': return /^\+55[1-9]\d{9,10}$/.test(chave)
    case 'email': return /^[!-~]+$/.test(chave) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(chave)
    case 'aleatoria': return /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(chave)
  }
}

function textoSeguro(falha: unknown, padrao: string) {
  if (falha && typeof falha === 'object' && 'message' in falha && typeof falha.message === 'string') {
    return Object.prototype.hasOwnProperty.call(mensagens, falha.message) ? mensagens[falha.message] : padrao
  }
  return padrao
}

export default function FormandoPix() {
  const { session } = useAuth()
  return <GestaoPix key={session?.user.id ?? 'sem-sessao'} />
}

function GestaoPix() {
  const { signOut, mfaConfigurado, mfaVerificado, mfaLoading, mfaErro } = useAuth()
  const navigate = useNavigate()
  const autorizado = !mfaLoading && !mfaErro && mfaConfigurado && mfaVerificado
  const [chaves, setChaves] = useState<Chave[]>([])
  const [carregando, setCarregando] = useState(true)
  const [listaValida, setListaValida] = useState(false)
  const [revisao, setRevisao] = useState(0)
  const [rascunho, setRascunho] = useState<Rascunho | null>(null)
  const [confirmacao, setConfirmacao] = useState<{ acao: 'principal' | 'excluir'; chave: Chave } | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const emEnvio = useRef(false)
  const ativos = chaves.filter(chave => chave.ativo).length

  useEffect(() => {
    if (!autorizado) return
    let ativo = true

    async function carregar() {
      setCarregando(true)
      setListaValida(false)
      try {
        const { data, error } = await supabase.rpc('listar_minhas_chaves_pix')
        if (error || !Array.isArray(data)) throw error ?? new Error()
        if (!ativo) return
        setChaves(data as Chave[])
        setListaValida(true)
      } catch (falha) {
        if (!ativo) return
        setChaves([])
        setErro(textoSeguro(falha, 'Não foi possível consultar suas chaves Pix.'))
      } finally {
        if (ativo) setCarregando(false)
      }
    }

    void carregar()
    return () => { ativo = false }
  }, [autorizado, revisao])

  async function sair() {
    try {
      await signOut()
      navigate('/login', { replace: true })
    } catch {
      setErro('Não foi possível encerrar sua sessão.')
    }
  }

  function abrir(chave?: Chave) {
    setErro('')
    setAviso('')
    setConfirmacao(null)
    setRascunho(chave ? {
      id: chave.id, tipo: chave.tipo, chave: '',
      nome: chave.nome_titular, cidade: chave.cidade_titular, confirmou: false,
    } : vazio())
  }

  function solicitar(acao: 'principal' | 'excluir', chave: Chave) {
    setErro('')
    setAviso('')
    setRascunho(null)
    setConfirmacao({ acao, chave })
  }

  async function executar(acao: Acao, id: string | null, dados?: Rascunho) {
    if (!autorizado || !listaValida || carregando || emEnvio.current) return
    emEnvio.current = true
    setSalvando(true)
    setErro('')
    setAviso('')

    try {
      const { data, error } = await supabase.rpc('gerenciar_minhas_chaves_pix', {
        p_acao: acao,
        p_id: id,
        p_tipo: dados?.tipo ?? null,
        p_chave: dados ? normalizarChave(dados.tipo, dados.chave) : null,
        p_nome_titular: dados ? normalizarTexto(dados.nome) : null,
        p_cidade_titular: dados ? normalizarTexto(dados.cidade) : null,
        p_confirmacao: dados?.confirmou ?? false,
      })
      if (error || typeof data !== 'string') throw error ?? new Error()

      setRascunho(null)
      setConfirmacao(null)
      setAviso({
        adicionar: 'Chave cadastrada com sucesso.',
        editar: 'Chave atualizada com sucesso.',
        principal: 'Chave principal atualizada.',
        excluir: 'Chave excluída com sucesso.',
      }[acao])
      setCarregando(true)
      setListaValida(false)
      setRevisao(valor => valor + 1)
    } catch (falha) {
      const padrao = 'Não foi possível confirmar a alteração. Atualize a lista antes de tentar novamente.'
      const mensagem = textoSeguro(falha, padrao)
      setErro(mensagem)
      if (mensagem === padrao) setListaValida(false)
    } finally {
      emEnvio.current = false
      setSalvando(false)
    }
  }

  function salvar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!rascunho) return
    const chave = normalizarChave(rascunho.tipo, rascunho.chave)
    const nome = normalizarTexto(rascunho.nome)
    const cidade = normalizarTexto(rascunho.cidade)
    if (!validarChave(rascunho.tipo, chave) || !/^[A-Z0-9 .'-]{1,25}$/.test(nome) ||
        !/^[A-Z0-9 .'-]{1,15}$/.test(cidade) || !/[A-Z0-9]/.test(nome) ||
        !/[A-Z0-9]/.test(cidade) || !rascunho.confirmou) {
      setErro('Confira a chave, os limites do nome e da cidade e confirme a titularidade.')
      return
    }
    void executar(rascunho.id ? 'editar' : 'adicionar', rascunho.id, rascunho)
  }

  const bloqueado = salvando || carregando || !listaValida

  return (
    <div className="min-h-screen bg-[#111111] text-white flex flex-col md:flex-row">
      <PainelSidebar area="formando" onLogout={sair} />
      <main className="flex-1 min-w-0 p-5 sm:p-8 md:p-10">
        <div className="mx-auto max-w-5xl">
          <Link to="/formando/painel" className="inline-flex items-center gap-2 text-sm text-gray-400 hover:text-[#c5a46d]">
            <ArrowLeft size={16} aria-hidden="true" /> Visão geral
          </Link>
          <div className="mt-3 sm:mt-7 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="hidden sm:block text-[#c5a46d] uppercase tracking-[0.25em] text-xs mb-3">Financeiro</p>
              <h1 className="font-serif text-3xl sm:text-4xl">Minhas chaves Pix</h1>
              <p className="hidden sm:block mt-3 text-sm text-gray-400">Gerencie as chaves que serão utilizadas para receber presentes.</p>
            </div>
            {autorizado && listaValida && !carregando && (
              <button type="button" className={botaoDourado} disabled={bloqueado || chaves.length >= 5}
                onClick={() => abrir()}>
                <Plus size={17} aria-hidden="true" /> Adicionar chave
              </button>
            )}
          </div>

          {erro && <p role="alert" className="mt-5 rounded-md border border-red-500/30 bg-red-500/5 p-4 text-sm text-red-300">{erro}</p>}
          {aviso && <p role="status" className="mt-5 rounded-md border border-emerald-500/25 bg-emerald-500/5 p-4 text-sm text-emerald-300">{aviso}</p>}

          {!autorizado ? (
            <section className="mt-8 rounded-lg border border-[#c5a46d]/25 bg-[#181818] p-6">
              <ShieldCheck size={28} className="text-[#c5a46d]" aria-hidden="true" />
              <h2 className="mt-4 font-serif text-xl">Proteja seus recebimentos</h2>
              <p className="mt-2 text-sm leading-relaxed text-gray-400">
                Para visualizar ou alterar dados Pix, ative e confirme a autenticação em dois fatores.
              </p>
              <Link to="/formando/seguranca" className={botaoDourado + ' mt-5'}>Acessar segurança</Link>
            </section>
          ) : (
            <>
              <div className="mt-8 flex items-center justify-between gap-3">
                <h2 className="text-sm font-medium text-gray-300">
                  {listaValida ? chaves.length + ' de 5 chaves cadastradas' : 'Chaves cadastradas'}
                </h2>
                <button type="button" disabled={salvando || carregando} className={botao}
                  onClick={() => { setErro(''); setAviso(''); setRascunho(null); setConfirmacao(null); setRevisao(n => n + 1) }}>
                  <RefreshCw size={14} aria-hidden="true" /> Atualizar
                </button>
              </div>
              {carregando ? (
                <p role="status" className="mt-4 rounded-lg border border-white/10 bg-[#181818] p-6 text-sm text-gray-400">Carregando chaves...</p>
              ) : !listaValida ? (
                <p className="mt-4 text-sm text-gray-400">Use Atualizar para tentar novamente.</p>
              ) : chaves.length === 0 ? (
                <section className="mt-4 rounded-lg border border-dashed border-white/15 bg-[#181818] p-8 text-center">
                  <KeyRound size={30} className="mx-auto text-[#c5a46d]" aria-hidden="true" />
                  <h3 className="mt-4 font-serif text-xl">Nenhuma chave cadastrada</h3>
                  <p className="mt-2 text-sm text-gray-400">Adicione sua primeira chave Pix. Ela será definida como principal.</p>
                  <button type="button" onClick={() => abrir()} className={botaoDourado + ' mt-5'}>Cadastrar chave</button>
                </section>
              ) : (
                <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
                  {chaves.map(chave => (
                    <article key={chave.id} className={'rounded-lg border bg-[#181818] p-5 sm:p-6 ' + (chave.principal ? 'border-[#c5a46d]/50' : 'border-white/10')}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#c5a46d]/10 text-[#c5a46d]">
                            <KeyRound size={19} aria-hidden="true" />
                          </div>
                          <div className="min-w-0">
                            <h3 className="font-medium">{tipos[chave.tipo]}</h3>
                            <p className="mt-1 break-all text-sm text-gray-400">{chave.chave_mascarada}</p>
                          </div>
                        </div>
                        {chave.principal ? (
                          <span className="inline-flex items-center gap-1.5 text-xs text-[#c5a46d]"><Star size={13} aria-hidden="true" /> Principal</span>
                        ) : !chave.ativo ? <span className="text-xs text-gray-400">Inativa</span> : null}
                      </div>
                      <dl className="mt-5 space-y-1.5 text-sm">
                        <div><dt className="inline text-gray-500">Titular: </dt><dd className="inline break-words text-gray-300">{chave.nome_titular}</dd></div>
                        <div><dt className="inline text-gray-500">Cidade: </dt><dd className="inline text-gray-300">{chave.cidade_titular}</dd></div>
                      </dl>
                      <div className="mt-5 flex flex-wrap gap-2 border-t border-white/10 pt-4">
                        {chave.ativo && !chave.principal && <button type="button" className={botao} disabled={bloqueado} onClick={() => solicitar('principal', chave)}><Star size={14} aria-hidden="true" /> Tornar principal</button>}
                        {chave.ativo && <button type="button" className={botao} disabled={bloqueado} onClick={() => abrir(chave)}><Pencil size={14} aria-hidden="true" /> Editar</button>}
                        <button type="button" className={botao + ' hover:text-red-300'} disabled={bloqueado || chave.principal || (chave.ativo && ativos <= 1)}
                          onClick={() => solicitar('excluir', chave)}><Trash2 size={14} aria-hidden="true" /> Excluir</button>
                      </div>
                      {chave.principal && <p className="mt-3 text-xs text-gray-500">{ativos <= 1 ? 'Adicione outra chave ativa para poder substituir esta.' : 'Defina outra chave como principal antes de excluí-la.'}</p>}
                    </article>
                  ))}
                </div>
              )}

              {rascunho && (
                <section className="mt-6 rounded-lg border border-[#c5a46d]/30 bg-[#181818] p-5 sm:p-7">
                  <h2 className="font-serif text-xl">{rascunho.id ? 'Editar chave Pix' : 'Nova chave Pix'}</h2>
                  {rascunho.id && <p className="mt-2 text-sm text-gray-400">Informe novamente a chave completa. Os números e letras armazenados não são enviados ao navegador.</p>}
                  <form onSubmit={salvar} autoComplete="off" className="mt-6">
                    <fieldset disabled={bloqueado} className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                      <label className="text-sm text-gray-300">Tipo de chave
                        <select className={campo} value={rascunho.tipo} onChange={e => setRascunho({ ...rascunho, tipo: e.target.value as Tipo, chave: '', confirmou: false })}>
                          {Object.entries(tipos).map(([valor, label]) => <option key={valor} value={valor}>{label}</option>)}
                        </select>
                      </label>
                      <label className="text-sm text-gray-300">Chave Pix
                        <input className={campo} value={rascunho.chave} required autoComplete="off" spellCheck={false}
                          inputMode={rascunho.tipo === 'cpf' || rascunho.tipo === 'cnpj' ? 'numeric' : rascunho.tipo === 'telefone' ? 'tel' : rascunho.tipo === 'email' ? 'email' : 'text'}
                          onChange={e => setRascunho({ ...rascunho, chave: e.target.value, confirmou: false })} />
                      </label>
                      <label className="text-sm text-gray-300">Nome do titular
                        <input className={campo} required value={rascunho.nome} onChange={e => setRascunho({ ...rascunho, nome: e.target.value, confirmou: false })} />
                        <span className="mt-1 block text-xs text-gray-400">{normalizarTexto(rascunho.nome).length}/25 caracteres</span>
                      </label>
                      <label className="text-sm text-gray-300">Cidade do titular
                        <input className={campo} required value={rascunho.cidade} onChange={e => setRascunho({ ...rascunho, cidade: e.target.value, confirmou: false })} />
                        <span className="mt-1 block text-xs text-gray-400">{normalizarTexto(rascunho.cidade).length}/15 caracteres</span>
                      </label>
                      <label className="flex gap-3 text-sm leading-relaxed text-gray-300 sm:col-span-2">
                        <input type="checkbox" required className="mt-1 h-4 w-4 shrink-0 accent-[#c5a46d]" checked={rascunho.confirmou} onChange={e => setRascunho({ ...rascunho, confirmou: e.target.checked })} />
                        Declaro que esta chave pertence a uma conta de minha titularidade.
                      </label>
                      <div className="flex flex-wrap gap-3 sm:col-span-2">
                        <button type="submit" className={botaoDourado}>{salvando ? 'Salvando...' : 'Salvar chave'}</button>
                        <button type="button" className={botao} onClick={() => setRascunho(null)}>Cancelar</button>
                      </div>
                    </fieldset>
                  </form>
                </section>
              )}

              {confirmacao && (
                <section className="mt-6 rounded-lg border border-[#c5a46d]/30 bg-[#181818] p-6">
                  <h2 className="font-serif text-xl">{confirmacao.acao === 'excluir' ? 'Excluir esta chave?' : 'Alterar a chave principal?'}</h2>
                  <p className="mt-3 text-sm text-gray-400">{tipos[confirmacao.chave.tipo]} · {confirmacao.chave.chave_mascarada}</p>
                  <p className="mt-2 text-sm text-gray-400">A mudança afeta futuras cobranças; não cancela códigos Pix eventualmente já emitidos.</p>
                  <div className="mt-5 flex flex-wrap gap-3">
                    <button type="button" className={botao} disabled={bloqueado} onClick={() => setConfirmacao(null)}>Cancelar</button>
                    <button type="button" className={confirmacao.acao === 'excluir' ? botao + ' text-red-300 border-red-500/30' : botaoDourado}
                      disabled={bloqueado} onClick={() => void executar(confirmacao.acao, confirmacao.chave.id)}>
                      {salvando ? 'Aguarde...' : 'Confirmar'}
                    </button>
                  </div>
                </section>
              )}
              <div className="mt-8 flex items-start gap-3 border-t border-white/10 pt-5 text-xs leading-relaxed text-gray-400">
                <ShieldCheck size={18} className="shrink-0 text-[#c5a46d]" aria-hidden="true" />
                As chaves são exibidas de forma mascarada. A validação de formato não confirma a titularidade junto ao banco. O recebimento direto ainda não está habilitado.
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  )
}
