import ImagemProtegida from '../components/ImagemProtegida'
import { uploadImagemSeguro } from '../lib/uploadImagemSeguro'
import { useToast } from '../context/ToastContext'
import NumeroPainel from '../components/NumeroPainel'
import '../styles/painel-motion.css'
import '../styles/admin-formandos.css'
import { useCallback, useEffect, useRef, useState, type SyntheticEvent } from 'react'
import { ChevronLeft, ChevronRight, Eye, EyeOff, GraduationCap, Pencil, Plus, RefreshCw, Search, Archive, UserCheck, UserRound, Users, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import PainelSidebar from '../components/PainelSidebar'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'
import { useFotoPreview } from '../hooks/useFotoPreview'

interface Formando {
    id: string
    nome: string
    curso: string
    mensagem: string | null
    foto_url: string | null
    publicado: boolean
    created_at: string
    arquivado_em: string | null
}

const estadoInicial = {
    nome: '',
    curso: '',
    mensagem: '',
    fotoUrl: '',
    publicado: false,
}

function extrairCaminhoFoto(url: string | null) {
    if (!url) return null

    const marcador = '/storage/v1/object/public/formandos/'
    const indice = url.indexOf(marcador)

    if (indice === -1) return null

    return decodeURIComponent(url.substring(indice + marcador.length))
}

const campo = 'w-full rounded-lg border border-white/10 bg-[#131313] px-4 py-3 text-sm text-white outline-none transition focus:border-[#c5a46d] disabled:opacity-50'
const botao = 'inline-flex items-center justify-center gap-2 rounded-lg border border-white/15 px-4 py-2.5 text-sm text-gray-300 transition hover:border-[#c5a46d]/60 hover:text-[#c5a46d] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[#c5a46d]'
const painel = 'rounded-xl border border-white/10 bg-[#1b1b1b]'
const formatoData = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeZone: 'America/Bahia' })
const porPagina = 10

function normalizar(valor: string) {
    return valor.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR').trim()
}

function FotoFormando({ formando }: { formando: Formando }) {
    const [falhou, setFalhou] = useState(false)
    return formando.foto_url && !falhou
        ? <ImagemProtegida src={formando.foto_url} onError={() => setFalhou(true)} alt="" loading="lazy" className="cv-af-avatar object-cover" />
        : <span aria-hidden="true" className="cv-af-avatar cv-af-avatar-fallback"><UserRound size={20} /></span>
}

export default function AdminFormandos() {
    const notificar = useToast()
    const { signOut } = useAuth()
    const navigate = useNavigate()
    const [erroLogout, setErroLogout] = useState('')

    async function handleLogout() {
      setErroLogout('')
      try {
        await signOut()
        navigate('/login', { replace: true })
      } catch {
        setErroLogout('Não foi possível encerrar a sessão.')
      }
    }

    const [formandos, setFormandos] = useState<Formando[]>([])
    const [loading, setLoading] = useState(true)
    const [primeiraCarga, setPrimeiraCarga] = useState(true)
    const [falhaLista, setFalhaLista] = useState(false)
    const [busca, setBusca] = useState('')
    const [filtro, setFiltro] = useState<'todos' | 'publicados' | 'ocultos' | 'arquivados'>('todos')
    const [ordem, setOrdem] = useState<'nome' | 'recentes'>('nome')
    const [pagina, setPagina] = useState(1)
    const [acaoId, setAcaoId] = useState<string | null>(null)
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState('')

    const [showForm, setShowForm] = useState(false)
    const [editandoId, setEditandoId] = useState<string | null>(null)

    const [nome, setNome] = useState(estadoInicial.nome)
    const [curso, setCurso] = useState(estadoInicial.curso)
    const [mensagem, setMensagem] = useState(estadoInicial.mensagem)
    const [fotoUrl, setFotoUrl] = useState(estadoInicial.fotoUrl)
    const { arquivo: fotoArquivo, preview: fotoPreview, selecionar: setFotoArquivo } = useFotoPreview()
    const [fileInputKey, setFileInputKey] = useState(0)
    const [publicado, setPublicado] = useState(estadoInicial.publicado)

    const requisicao = useRef(0)
    const consultarFormandos = useCallback(() => {
        const atual = ++requisicao.current
        async function buscar() {
            const lista: Formando[] = []
            const lote = 500
            for (let inicio = 0; ; inicio += lote) {
                const { data, error, count } = await supabase
                    .from('formandos')
                    .select('id,nome,curso,mensagem,foto_url,publicado,created_at,arquivado_em', { count: 'exact' })
                    .order('nome', { ascending: true })
                    .order('id', { ascending: true })
                    .range(inicio, inicio + lote - 1)
                if (error) throw error
                if (atual !== requisicao.current) return []
                lista.push(...(data ?? []))
                if (count !== null && lista.length >= count) break
                if (!data?.length || data.length < lote) {
                    // Não apresentar uma lista incompleta como se fosse a lista total.
                    if (count !== null && lista.length < count) throw new Error('Lista incompleta')
                    break
                }
            }
            return lista
        }

        return buscar().then(data => {
            if (atual === requisicao.current) { setFormandos(data); setFalhaLista(false) }
        }).catch(() => {
            if (atual === requisicao.current) { setFalhaLista(true); setError('Não foi possível carregar os formandos.') }
        }).finally(() => {
            if (atual === requisicao.current) setLoading(false)
        })
    }, [])

    async function carregarFormandos() {
        setPrimeiraCarga(false)
        setLoading(true)
        setPagina(1)
        setError('')
        await consultarFormandos()
    }

    useEffect(() => {
        void consultarFormandos()
        return () => { requisicao.current += 1 }
    }, [consultarFormandos])

    function limparFormulario() {
        setNome('')
        setCurso('')
        setMensagem('')
        setFotoUrl('')
        setPublicado(false)
        setEditandoId(null)
        setShowForm(false)
        setFotoArquivo(null)
        setFileInputKey((valor) => valor + 1)
    }

    function iniciarEdicao(formando: Formando) {
        setFotoArquivo(null)
        setFileInputKey(valor => valor + 1)
        setEditandoId(formando.id)
        setNome(formando.nome)
        setCurso(formando.curso)
        setMensagem(formando.mensagem ?? '')
        setFotoUrl(formando.foto_url ?? '')
        setPublicado(formando.publicado)
        setShowForm(true)
        setError('')

        window.scrollTo({ top: 0, behavior: 'smooth' })
    }

    async function salvarFormando(event: SyntheticEvent<HTMLFormElement>) {
        event.preventDefault()
        if (loading || saving || acaoId !== null || (falhaLista && editandoId)) return

        setSaving(true)
        setError('')


        try {
            const estavaEditando = Boolean(editandoId)
            let novoArquivoPath: string | null = null

            let fotoUrlFinal = fotoUrl.trim() || null

            if (fotoArquivo) {
                const extensoes: Record<string, string> = {
                    'image/jpeg': 'jpg',
                    'image/png': 'png',
                    'image/webp': 'webp',
                }

                const extensao = extensoes[fotoArquivo.type]

                if (!extensao) {
                    setError('Formato de imagem não permitido.')
                    setSaving(false)
                    return
                }

                const envio = await uploadImagemSeguro('formandos', fotoArquivo)
                novoArquivoPath = envio.path
                fotoUrlFinal = envio.publicUrl
            }

            const dados = {
                nome: nome.trim(),
                curso: curso.trim(),
                mensagem: mensagem.trim() || null,
                foto_url: fotoUrlFinal,
                publicado,
            }

            const fotoAntiga = editandoId
                ? formandos.find((f) => f.id === editandoId)?.foto_url ?? null
                : null

            const resultado = editandoId
                ? await supabase
                    .from('formandos')
                    .update(dados)
                    .eq('id', editandoId)
                    .is('arquivado_em', null)
                    .select('id').single()
                : await supabase
                    .from('formandos')
                    .insert(dados)

            if (resultado.error) {
                if (novoArquivoPath) {
                    await supabase.storage
                        .from('formandos')
                        .remove([novoArquivoPath])
                }

                setError('Não foi possível salvar. Tente novamente.')
                setSaving(false)
                return
            }

            limparFormulario()

            notificar('sucesso',
                estavaEditando
                    ? 'Formando atualizado com sucesso!'
                    : 'Formando cadastrado com sucesso!'
            )

            await carregarFormandos()

            if (fotoArquivo && fotoAntiga) {
                const caminhoAntigo = extrairCaminhoFoto(fotoAntiga)

                if (caminhoAntigo) {
                    const { error: erroRemocao } = await supabase.storage
                        .from('formandos')
                        .remove([caminhoAntigo])

                    if (erroRemocao) {
                        console.error('Erro ao remover foto antiga:', erroRemocao)
                    }
                }
            }
        } catch {
            setError('Não foi possível concluir a operação. Atualize a lista antes de tentar novamente.')
        } finally {
            setSaving(false)
        }
    }

    async function alterarPublicacao(formando: Formando) {
        setAcaoId(formando.id)
        try {
            setError('')


            const { error } = await supabase
                .from('formandos')
                .update({ publicado: !formando.publicado })
                .eq('id', formando.id)
                .is('arquivado_em', null)
                .select('id').single()

            if (error) {
                setError('Não foi possível alterar a publicação.')
                return
            }

            notificar('sucesso', 'Publicação atualizada com sucesso!')
            await carregarFormandos()
        } catch {
            setError('Não foi possível concluir a operação. Atualize a lista antes de tentar novamente.')
        } finally {
            setAcaoId(null)
        }
    }

    async function arquivarFormando(formando: Formando) {
        if (formando.arquivado_em || acaoId !== null) return
        const confirmado = window.confirm(
            `Remover ${formando.nome} da turma? O perfil e os presentes sairão do site, e o acesso ao painel será desativado. O histórico financeiro será preservado. Confira eventuais pagamentos pendentes antes de continuar.`
        )

        if (!confirmado) return

        setAcaoId(formando.id)
        try {
            setError('')


            const { data, error } = await supabase.rpc('arquivar_formando', {
                p_formando_id: formando.id,
            })

            if (error) {
                console.error('Erro ao arquivar formando:', error.code)
                setError(error.code === '42501'
                    ? 'A remoção requer uma sessão administrativa com autenticação em dois fatores.'
                    : 'Não foi possível remover o formando. Atualize a lista e tente novamente.')
                return
            }

            if (data !== true) {
                await carregarFormandos()
                setError('O formando já foi removido ou não foi encontrado.')
                return
            }

            if (editandoId === formando.id) limparFormulario()

            await carregarFormandos()
            notificar('sucesso', 'Formando removido da turma. Histórico preservado em Arquivados.')
        } catch {
            setError('Não foi possível confirmar a remoção. Atualize a lista antes de tentar novamente.')
        } finally {
            setAcaoId(null)
        }
    }

    const bloqueado = loading || saving || acaoId !== null
    const ativos = formandos.filter(f => !f.arquivado_em)
    const publicados = ativos.filter(f => f.publicado).length
    const consulta = normalizar(busca)
    const filtrados = formandos.filter(f =>
        (filtro === 'arquivados' ? !!f.arquivado_em : !f.arquivado_em &&
            (filtro === 'todos' || (filtro === 'publicados' ? f.publicado : !f.publicado))) &&
        (!consulta || normalizar(f.nome + ' ' + f.curso).includes(consulta))
    ).sort((a, b) => ordem === 'recentes'
        ? new Date(b.created_at).getTime() - new Date(a.created_at).getTime() || a.nome.localeCompare(b.nome, 'pt-BR')
        : a.nome.localeCompare(b.nome, 'pt-BR'))
    const totalPaginas = Math.max(1, Math.ceil(filtrados.length / porPagina))
    const paginaAtual = Math.min(pagina, totalPaginas)
    const visiveis = filtrados.slice((paginaAtual - 1) * porPagina, paginaAtual * porPagina)
    const indicadores = [
        { titulo: 'Formandos', valor: ativos.length, Icon: Users, tom: 'total' },
        { titulo: 'Publicados', valor: publicados, Icon: UserCheck, tom: 'publicados' },
        { titulo: 'Ocultos', valor: ativos.length - publicados, Icon: EyeOff, tom: 'ocultos' },
    ]
    const filtros: { valor: typeof filtro; titulo: string }[] = [
        { valor: 'todos', titulo: 'Ativos' },
        { valor: 'publicados', titulo: 'Publicados' },
        { valor: 'ocultos', titulo: 'Ocultos' },
        { valor: 'arquivados', titulo: 'Arquivados' },
    ]

    function limparFiltros() {
        setBusca('')
        setFiltro('todos')
        setOrdem('nome')
        setPagina(1)
    }

    return (
        <div className="min-h-screen bg-[#111111] text-white flex flex-col md:flex-row">
            <PainelSidebar area="admin" onLogout={handleLogout} />
            <main className="cv-painel cv-admin-formandos flex-1 min-w-0">
                <div className="cv-af-content">
                    <header className="cv-af-header">
                        <div>
                            <h1>Formandos</h1>
                            <p>Gerencie os perfis e a publicação dos integrantes da turma.</p>
                        </div>
                        <div className="cv-af-header-actions">
                            <button type="button" aria-label="Atualizar" data-tooltip="Atualizar" data-refresh="" className="cv-af-button cv-af-icon-button" onClick={carregarFormandos} disabled={bloqueado}>
                                <RefreshCw size={18} aria-hidden="true" className={loading ? 'motion-safe:animate-spin' : ''} />
                            </button>
                            <button type="button" disabled={bloqueado} onClick={() => {
                                if (showForm) limparFormulario()
                                else { setShowForm(true); setError('') }
                            }} className="cv-af-button cv-af-primary">
                                {showForm ? <X size={18} aria-hidden="true" /> : <Plus size={18} aria-hidden="true" />}
                                {showForm ? 'Fechar' : 'Novo formando'}
                            </button>
                        </div>
                    </header>

                    {erroLogout && <p role="alert" className="cv-af-alert">{erroLogout}</p>}
                    <section aria-label="Indicadores de formandos" aria-busy={loading} className="cv-metric-grid cv-af-metrics">
                        {indicadores.map(({ titulo, valor, Icon, tom }) => (
                            <div key={titulo} className="cv-metric-cell cv-af-metric" data-tone={tom}>
                                <div className="cv-af-metric-top">
                                    <span>{titulo}</span>
                                    <span className="cv-af-metric-icon"><Icon size={18} strokeWidth={1.8} aria-hidden="true" /></span>
                                </div>
                                {loading ? <div aria-label="Carregando" className="cv-af-metric-skeleton celevari-motion-skeleton" /> :
                                    <p className="cv-af-metric-value">{falhaLista ? '—' : <NumeroPainel valor={valor} animar={primeiraCarga} />}</p>}
                            </div>
                        ))}
                    </section>

                    {showForm && (
                        <form data-cv-entrada="" onSubmit={salvarFormando} className={painel + ' cv-af-form p-4 sm:p-6'}>
                            <div className="mb-5 flex items-center justify-between gap-3">
                                <h2 className="text-lg font-semibold">{editandoId ? 'Editar formando' : 'Novo formando'}</h2>
                                <button type="button" data-tooltip="Fechar formulário" aria-label="Fechar formulário" disabled={bloqueado} onClick={limparFormulario} className="rounded-lg p-2 text-gray-400 hover:text-white disabled:opacity-50"><X size={20} /></button>
                            </div>
                            <fieldset disabled={bloqueado} className="space-y-5 min-w-0">
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <label className="block text-sm text-gray-300">Nome completo
                                        <input required value={nome} onChange={e => setNome(e.target.value)} className={campo + ' mt-2'} />
                                    </label>
                                    <label className="block text-sm text-gray-300">Curso
                                        <input required value={curso} onChange={e => setCurso(e.target.value)} className={campo + ' mt-2'} />
                                    </label>
                                </div>
                                <label className="block text-sm text-gray-300">Mensagem pessoal
                                    <textarea value={mensagem} onChange={e => setMensagem(e.target.value)} maxLength={500} rows={4} className={campo + ' mt-2 resize-y'} />
                                    <span className="mt-1 block text-right text-xs text-gray-400">{mensagem.length}/500 caracteres</span>
                                </label>
                                <div className="flex flex-col gap-4 rounded-xl border border-white/10 p-4 sm:flex-row sm:items-center">
                                    {(fotoPreview || fotoUrl) ? <ImagemProtegida src={fotoPreview || fotoUrl} alt="Pré-visualização da foto" className="h-24 w-24 shrink-0 rounded-lg object-cover" /> :
                                        <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-lg border border-white/10 text-gray-400"><UserRound size={30} aria-hidden="true" /></div>}
                                    <div className="min-w-0 flex-1">
                                        <label htmlFor="foto-formando" className="block text-sm text-gray-300">Foto do formando</label>
                                        <input id="foto-formando" key={fileInputKey} type="file" accept="image/jpeg,image/png,image/webp" onChange={e => {
                                            const arquivo = e.target.files?.[0]
                                            if (!arquivo) return
                                            if (!['image/jpeg', 'image/png', 'image/webp'].includes(arquivo.type) || arquivo.size === 0 || arquivo.size > 5 * 1024 * 1024) {
                                                setError('Selecione uma imagem JPG, PNG ou WEBP de até 5 MB.')
                                                e.target.value = ''
                                                setFotoArquivo(null)
                                                return
                                            }
                                            setError('')
                                            setFotoArquivo(arquivo)
                                        }} className="mt-2 block w-full text-xs text-gray-400 file:mr-3 file:rounded-md file:border-0 file:bg-white/10 file:px-3 file:py-2 file:text-sm file:text-gray-200" />
                                        <p className="mt-2 text-xs text-gray-400">JPG, PNG ou WEBP · até 5 MB</p>
                                    </div>
                                </div>
                                <label className="flex items-center gap-3 text-sm text-gray-300">
                                    <input type="checkbox" checked={publicado} onChange={e => setPublicado(e.target.checked)} className="h-4 w-4 accent-[#c5a46d]" />
                                    Publicar formando no site
                                </label>
                                <div className="flex flex-wrap justify-end gap-3 border-t border-white/10 pt-5">
                                    <button type="button" onClick={limparFormulario} className={botao}>Cancelar</button>
                                    <button type="submit" disabled={bloqueado || (falhaLista && !!editandoId)} className="rounded-lg bg-[#c5a46d] px-5 py-2.5 text-sm font-semibold text-black hover:bg-[#d7ba85] disabled:opacity-50">
                                        {saving ? 'Salvando...' : editandoId ? 'Salvar alterações' : 'Cadastrar formando'}
                                    </button>
                                </div>
                            </fieldset>
                        </form>
                    )}

                    {error && <p role="alert" className="cv-af-alert">{error}</p>}

                    <section aria-labelledby="titulo-lista" aria-busy={loading} className="cv-af-list">
                        <div className="cv-af-list-toolbar">
                            <div className="cv-af-list-heading">
                                <h2 id="titulo-lista">Lista de formandos</h2>
                                {!loading && !falhaLista && <span className="cv-af-result-count" aria-live="polite">{filtrados.length} {filtrados.length === 1 ? 'registro' : 'registros'}</span>}
                            </div>
                            <div className="cv-af-filter-tabs" role="group" aria-label="Filtrar por status">
                                {filtros.map(item => (
                                    <button key={item.valor} type="button" aria-pressed={filtro === item.valor}
                                        onClick={() => { setFiltro(item.valor); setPagina(1) }}>
                                        {item.titulo}
                                    </button>
                                ))}
                            </div>
                            <div className="cv-af-searchbar">
                                <div className="cv-af-search">
                                    <Search size={18} aria-hidden="true" />
                                    <input aria-label="Buscar por nome ou curso" placeholder="Buscar por nome ou curso" value={busca} onChange={e => { setBusca(e.target.value); setPagina(1) }} />
                                    {busca && <button type="button" aria-label="Limpar pesquisa" onClick={() => { setBusca(''); setPagina(1) }}><X size={17} aria-hidden="true" /></button>}
                                </div>
                                <label className="cv-af-sort">
                                    <span>Ordenar por</span>
                                    <select aria-label="Ordenar formandos" value={ordem} onChange={e => { setOrdem(e.target.value as typeof ordem); setPagina(1) }}>
                                        <option value="nome">Nome (A–Z)</option>
                                        <option value="recentes">Mais recentes</option>
                                    </select>
                                </label>
                            </div>
                        </div>
                        {loading ? <div role="status" className="cv-af-loading">
                            <span className="sr-only">Carregando formandos</span>
                            {[0, 1, 2, 3].map(i => <div key={i} className="cv-af-loading-row celevari-motion-skeleton">
                                <div /><div><span /><span /></div><div />
                            </div>)}
                        </div> : falhaLista ? <div className="cv-af-empty">
                            <p>Não foi possível carregar a lista.</p>
                            <button type="button" className="cv-af-button" onClick={carregarFormandos}>Tentar novamente</button>
                        </div> : visiveis.length === 0 ? <div className="cv-af-empty">
                            <span className="cv-af-empty-icon"><GraduationCap size={28} strokeWidth={1.65} aria-hidden="true" /></span>
                            <p>{formandos.length === 0 ? 'Nenhum formando cadastrado' : 'Nenhum resultado encontrado'}</p>
                            {formandos.length > 0 && <button type="button" onClick={limparFiltros} className="cv-af-button">Limpar filtros</button>}
                        </div> : <>
                            <div className="cv-af-table-head" aria-hidden="true">
                                <span>Formando</span><span>Cadastro</span><span>Status</span><span>Ações</span>
                            </div>
                            <ul className="cv-af-records">
                                {visiveis.map(f => <li data-cv-linha="" key={f.id} className="cv-af-record">
                                    <div className="cv-af-identity">
                                        <FotoFormando key={f.foto_url ?? 'sem-foto'} formando={f} />
                                        <div className="cv-af-identity-text">
                                            <p>{f.nome}</p>
                                            <span>{f.curso}</span>
                                        </div>
                                    </div>
                                    <time dateTime={f.created_at} className="cv-af-date"><span>Cadastro: </span>{Number.isFinite(new Date(f.created_at).getTime()) ? formatoData.format(new Date(f.created_at)) : '—'}</time>
                                    <span className="cv-af-status" data-status={f.arquivado_em ? 'arquivado' : f.publicado ? 'publicado' : 'oculto'}>
                                        <span aria-hidden="true" />{f.arquivado_em ? 'Arquivado' : f.publicado ? 'Publicado' : 'Oculto'}
                                    </span>
                                    <div className="cv-af-record-actions">
                                        {f.arquivado_em ? <span className="cv-af-archived">Histórico preservado</span> : <>
                                        <button type="button" data-tooltip="Editar" aria-label={'Editar ' + f.nome} disabled={bloqueado} onClick={() => iniciarEdicao(f)} className="cv-af-action">
                                            <Pencil size={17} strokeWidth={1.8} aria-hidden="true" /><span>Editar</span>
                                        </button>
                                        <button type="button" data-tooltip={f.publicado ? 'Ocultar' : 'Publicar'} aria-label={(f.publicado ? 'Ocultar ' : 'Publicar ') + f.nome} disabled={bloqueado} onClick={() => alterarPublicacao(f)} className="cv-af-action">
                                            {f.publicado ? <EyeOff size={17} strokeWidth={1.8} aria-hidden="true" /> : <Eye size={17} strokeWidth={1.8} aria-hidden="true" />}<span>{f.publicado ? 'Ocultar' : 'Publicar'}</span>
                                        </button>
                                        <button type="button" data-tooltip="Remover da turma" aria-label={'Remover ' + f.nome} disabled={bloqueado} onClick={() => arquivarFormando(f)} className="cv-af-action cv-af-danger">
                                            <Archive size={17} strokeWidth={1.8} aria-hidden="true" /><span>Remover</span>
                                        </button>
                                        </>}
                                    </div>
                                </li>)}
                            </ul>
                            <div className="cv-af-pagination">
                                <p aria-live="polite">{(paginaAtual - 1) * porPagina + 1}–{Math.min(paginaAtual * porPagina, filtrados.length)} de {filtrados.length} registros</p>
                                <div>
                                    <button type="button" aria-label="Página anterior" disabled={paginaAtual <= 1 || bloqueado} onClick={() => setPagina(paginaAtual - 1)} className="cv-af-button cv-af-icon-button"><ChevronLeft size={19} aria-hidden="true" /></button>
                                    <span>{paginaAtual} / {totalPaginas}</span>
                                    <button type="button" aria-label="Próxima página" disabled={paginaAtual >= totalPaginas || bloqueado} onClick={() => setPagina(paginaAtual + 1)} className="cv-af-button cv-af-icon-button"><ChevronRight size={19} aria-hidden="true" /></button>
                                </div>
                            </div>
                        </>}
                    </section>
                </div>
            </main>
        </div>
    )
}
