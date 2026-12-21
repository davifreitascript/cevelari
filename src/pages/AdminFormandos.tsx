import NumeroPainel from '../components/NumeroPainel'
import '../styles/painel-motion.css'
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
        ? <img src={formando.foto_url} onError={() => setFalhou(true)} alt="" loading="lazy" className="h-11 w-11 shrink-0 rounded-full object-cover" />
        : <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/10 text-[#c5a46d]"><UserRound size={20} /></span>
}

export default function AdminFormandos() {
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
    const [success, setSuccess] = useState('')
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
        setSuccess('')
        window.scrollTo({ top: 0, behavior: 'smooth' })
    }

    async function salvarFormando(event: SyntheticEvent<HTMLFormElement>) {
        event.preventDefault()
        if (loading || saving || acaoId !== null || (falhaLista && editandoId)) return

        setSaving(true)
        setError('')
        setSuccess('')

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

                const caminho = `${crypto.randomUUID()}.${extensao}`

                const { error: uploadError } = await supabase.storage
                    .from('formandos')
                    .upload(caminho, fotoArquivo, {
                        contentType: fotoArquivo.type,
                        upsert: false,
                    })

                if (uploadError) {
                    setError('Não foi possível enviar a foto. Tente novamente.')
                    setSaving(false)
                    return
                }

                novoArquivoPath = caminho

                const { data } = supabase.storage
                    .from('formandos')
                    .getPublicUrl(caminho)

                fotoUrlFinal = data.publicUrl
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

            setSuccess(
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
            setSuccess('')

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

            setSuccess('Publicação atualizada com sucesso!')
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
            setSuccess('')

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
            setSuccess('Formando removido da turma. Histórico preservado em Arquivados.')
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
        { titulo: 'Formandos', valor: ativos.length, Icon: Users, cor: 'text-[#c5a46d]' },
        { titulo: 'Publicados', valor: publicados, Icon: UserCheck, cor: 'text-[#c5a46d]' },
        { titulo: 'Ocultos', valor: ativos.length - publicados, Icon: EyeOff, cor: 'text-gray-400' },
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
            <main className="cv-painel flex-1 min-w-0 p-4 sm:p-6 md:p-8 xl:p-10">
                <div className="mx-auto max-w-[1600px] space-y-6">
                    <header className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Formandos</h1>
                            <p className="mt-2 text-sm text-gray-400">Gerencie os perfis e a publicação dos integrantes da turma.</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <button type="button" aria-label="Atualizar" data-refresh="" className={botao} onClick={carregarFormandos} disabled={bloqueado}>
                                <RefreshCw size={16} aria-hidden="true" className={loading ? 'motion-safe:animate-spin' : ''} /> Atualizar
                            </button>
                            <button type="button" disabled={bloqueado} onClick={() => {
                                if (showForm) limparFormulario()
                                else { setShowForm(true); setError(''); setSuccess('') }
                            }} className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#c5a46d] px-4 py-2.5 text-sm font-semibold text-[#111111] transition hover:bg-[#d7ba85] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[#c5a46d] focus-visible:outline-offset-2">
                                {showForm ? <X size={17} aria-hidden="true" /> : <Plus size={17} aria-hidden="true" />}
                                {showForm ? 'Fechar' : 'Novo formando'}
                            </button>
                        </div>
                    </header>

                    {erroLogout && <p role="alert" className="rounded-lg border border-red-400/20 p-3 text-sm text-red-400">{erroLogout}</p>}
                    <section aria-label="Indicadores de formandos" aria-busy={loading} className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
                        {indicadores.map(({ titulo, valor, Icon, cor }) => (
                            <div key={titulo} className={painel + ' p-4 sm:p-5'}>
                                <Icon size={22} strokeWidth={1.7} className={cor} aria-hidden="true" />
                                <p className="mt-4 text-sm text-gray-400">{titulo}</p>
                                {loading ? <div aria-label="Carregando" className="mt-2 h-8 w-16 rounded-md bg-white/10 celevari-motion-skeleton" /> :
                                    <p className="mt-1 text-3xl font-semibold tabular-nums">{falhaLista ? '—' : <NumeroPainel valor={valor} animar={primeiraCarga} />}</p>}
                            </div>
                        ))}
                    </section>

                    {showForm && (
                        <form data-cv-entrada="" onSubmit={salvarFormando} className={painel + ' p-4 sm:p-6'}>
                            <div className="mb-5 flex items-center justify-between gap-3">
                                <h2 className="text-lg font-semibold">{editandoId ? 'Editar formando' : 'Novo formando'}</h2>
                                <button type="button" title="Fechar formulário" aria-label="Fechar formulário" disabled={bloqueado} onClick={limparFormulario} className="rounded-lg p-2 text-gray-400 hover:text-white disabled:opacity-50"><X size={20} /></button>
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
                                    {(fotoPreview || fotoUrl) ? <img src={fotoPreview || fotoUrl} alt="Pré-visualização da foto" className="h-24 w-24 shrink-0 rounded-lg object-cover" /> :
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

                    {success && <p role="status" className="rounded-lg border border-emerald-400/20 bg-emerald-400/5 p-3 text-sm text-emerald-400">{success}</p>}
                    {error && <p role="alert" className="rounded-lg border border-red-400/20 bg-red-400/5 p-3 text-sm text-red-400">{error}</p>}

                    <section aria-labelledby="titulo-lista" aria-busy={loading} className={painel + ' overflow-hidden'}>
                        <div className="p-4 sm:p-5">
                            <h2 id="titulo-lista" className="text-lg font-semibold">Lista de formandos</h2>
                            <div className="mt-4 flex flex-col gap-3 lg:flex-row">
                                <div className="relative min-w-0 flex-1">
                                    <Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden="true" />
                                    <input aria-label="Buscar por nome ou curso" placeholder="Buscar por nome ou curso" value={busca} onChange={e => { setBusca(e.target.value); setPagina(1) }} className={campo + ' pl-10 pr-10'} />
                                    {busca && <button type="button" aria-label="Limpar pesquisa" onClick={() => { setBusca(''); setPagina(1) }} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white"><X size={16} /></button>}
                                </div>
                                <select aria-label="Filtrar por status" value={filtro} onChange={e => { setFiltro(e.target.value as typeof filtro); setPagina(1) }} className={campo + ' lg:w-auto'}>
                                    <option value="todos">Formandos ativos</option>
                                    <option value="publicados">Publicados</option>
                                    <option value="ocultos">Ocultos</option>
                                    <option value="arquivados">Arquivados</option>
                                </select>
                                <select aria-label="Ordenar formandos" value={ordem} onChange={e => { setOrdem(e.target.value as typeof ordem); setPagina(1) }} className={campo + ' lg:w-auto'}>
                                    <option value="nome">Nome (A–Z)</option>
                                    <option value="recentes">Mais recentes</option>
                                </select>
                            </div>
                        </div>
                        {loading ? <div role="status" className="space-y-4 border-t border-white/10 p-5">
                            <span className="sr-only">Carregando formandos</span>
                            {[0, 1, 2, 3].map(i => <div key={i} className="flex items-center gap-4 celevari-motion-skeleton">
                                <div className="h-11 w-11 shrink-0 rounded-full bg-white/10" /><div className="flex-1"><div className="h-4 w-1/2 rounded bg-white/10" /><div className="mt-2 h-3 w-1/3 rounded bg-white/10" /></div><div className="h-6 w-20 rounded bg-white/10" />
                            </div>)}
                        </div> : falhaLista ? <div className="border-t border-white/10 px-4 py-12 text-center text-sm text-gray-400">
                            Não foi possível carregar a lista. Use Atualizar para tentar novamente.
                        </div> : visiveis.length === 0 ? <div className="flex flex-col items-center gap-3 border-t border-white/10 p-8 text-center">
                            <GraduationCap size={32} strokeWidth={1.5} className="text-[#c5a46d]" aria-hidden="true" />
                            <p className="font-medium">{formandos.length === 0 ? 'Nenhum formando cadastrado' : 'Nenhum resultado encontrado'}</p>
                            {formandos.length > 0 && <button type="button" onClick={limparFiltros} className={botao}>Limpar filtros</button>}
                        </div> : <>
                            <div className="hidden grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_112px_120px_132px] gap-3 border-y border-white/10 bg-white/[0.025] px-5 py-3 text-xs font-medium text-gray-400 xl:grid">
                                <span>Formando</span><span>Curso</span><span>Cadastro</span><span>Status</span><span className="text-right">Ações</span>
                            </div>
                            <ul className="divide-y divide-white/10 border-t border-white/10 xl:border-t-0">
                                {visiveis.map(f => <li data-cv-linha="" key={f.id} className="grid min-w-0 grid-cols-1 gap-3 px-4 py-4 transition hover:bg-white/[0.02] sm:px-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_112px_120px_132px] xl:items-center">
                                    <div className="flex min-w-0 items-center gap-3">
                                        <FotoFormando key={f.foto_url ?? 'sem-foto'} formando={f} />
                                        <div className="min-w-0">
                                            <p className="break-words text-sm font-medium">{f.nome}</p>
                                            <p className="mt-1 break-words text-xs text-gray-400 xl:hidden">{f.curso}</p>
                                        </div>
                                    </div>
                                    <p className="hidden break-words text-sm text-gray-400 xl:block">{f.curso}</p>
                                    <time dateTime={f.created_at} className="text-xs text-gray-400"><span className="xl:hidden">Cadastro: </span>{Number.isFinite(new Date(f.created_at).getTime()) ? formatoData.format(new Date(f.created_at)) : '—'}</time>
                                    <span className={'inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ' + (f.publicado ? 'border-emerald-400/20 bg-emerald-400/5 text-emerald-400/80' : 'border-white/10 text-gray-400')}>
                                        <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />{f.arquivado_em ? 'Arquivado' : f.publicado ? 'Publicado' : 'Oculto'}
                                    </span>
                                    <div className="flex flex-wrap items-center gap-1 xl:justify-end">
                                        {f.arquivado_em ? <span className="text-xs text-gray-400">Histórico preservado</span> : <>
                                        <button type="button" title="Editar" aria-label={'Editar ' + f.nome} disabled={bloqueado} onClick={() => iniciarEdicao(f)} className="inline-flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-gray-400 transition hover:bg-white/5 hover:text-[#c5a46d] disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-[#c5a46d]">
                                            <Pencil size={17} strokeWidth={1.8} aria-hidden="true" /><span className="xl:sr-only">Editar</span>
                                        </button>
                                        <button type="button" title={f.publicado ? 'Ocultar' : 'Publicar'} aria-label={(f.publicado ? 'Ocultar ' : 'Publicar ') + f.nome} disabled={bloqueado} onClick={() => alterarPublicacao(f)} className="inline-flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-gray-400 transition hover:bg-white/5 hover:text-[#c5a46d] disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-[#c5a46d]">
                                            {f.publicado ? <EyeOff size={17} strokeWidth={1.8} aria-hidden="true" /> : <Eye size={17} strokeWidth={1.8} aria-hidden="true" />}<span className="xl:sr-only">{f.publicado ? 'Ocultar' : 'Publicar'}</span>
                                        </button>
                                        <button type="button" title="Remover da turma" aria-label={'Remover ' + f.nome} disabled={bloqueado} onClick={() => arquivarFormando(f)} className="inline-flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-gray-400 transition hover:bg-white/5 hover:text-red-400 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-[#c5a46d]">
                                            <Archive size={17} strokeWidth={1.8} aria-hidden="true" /><span className="xl:sr-only">Remover</span>
                                        </button>
                                        </>}
                                    </div>
                                </li>)}
                            </ul>
                            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 p-4 sm:px-5">
                                <p className="text-xs text-gray-400" aria-live="polite">{(paginaAtual - 1) * porPagina + 1}–{Math.min(paginaAtual * porPagina, filtrados.length)} de {filtrados.length} registros</p>
                                <div className="flex items-center gap-2">
                                    <button type="button" aria-label="Página anterior" disabled={paginaAtual <= 1 || bloqueado} onClick={() => setPagina(paginaAtual - 1)} className={botao + ' !p-2'}><ChevronLeft size={18} /></button>
                                    <span className="text-xs text-gray-400 tabular-nums">{paginaAtual} / {totalPaginas}</span>
                                    <button type="button" aria-label="Próxima página" disabled={paginaAtual >= totalPaginas || bloqueado} onClick={() => setPagina(paginaAtual + 1)} className={botao + ' !p-2'}><ChevronRight size={18} /></button>
                                </div>
                            </div>
                        </>}
                    </section>
                </div>
            </main>
        </div>
    )
}
