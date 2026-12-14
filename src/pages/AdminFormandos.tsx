
import { useEffect, useState, type SyntheticEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import PainelSidebar from '../components/PainelSidebar'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'

interface Formando {
    id: string
    nome: string
    curso: string
    mensagem: string | null
    foto_url: string | null
    publicado: boolean
    created_at: string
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

export default function AdminFormandos() {
    const { signOut } = useAuth()
    const navigate = useNavigate()
    const [erroLogout, setErroLogout] = useState('')

    async function handleLogout() {
      setErroLogout('')
      try {
        await signOut()
        navigate('/admin/login', { replace: true })
      } catch {
        setErroLogout('Não foi possível encerrar a sessão.')
      }
    }

    const [formandos, setFormandos] = useState<Formando[]>([])
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState('')
    const [success, setSuccess] = useState('')
    const [showForm, setShowForm] = useState(false)
    const [editandoId, setEditandoId] = useState<string | null>(null)

    const [nome, setNome] = useState(estadoInicial.nome)
    const [curso, setCurso] = useState(estadoInicial.curso)
    const [mensagem, setMensagem] = useState(estadoInicial.mensagem)
    const [fotoUrl, setFotoUrl] = useState(estadoInicial.fotoUrl)
    const [fotoArquivo, setFotoArquivo] = useState<File | null>(null)
    const [fotoPreview, setFotoPreview] = useState('')
    const [fileInputKey, setFileInputKey] = useState(0)
    const [publicado, setPublicado] = useState(estadoInicial.publicado)

    async function carregarFormandos() {
        setLoading(true)
        setError('')

        const { data, error } = await supabase
            .from('formandos')
            .select('*')
            .order('nome', { ascending: true })

        if (error) {
            setError('Não foi possível carregar os formandos.')
            setLoading(false)
            return
        }

        setFormandos(data ?? [])
        setLoading(false)
    }

    useEffect(() => {
        carregarFormandos()
    }, [])

    useEffect(() => {
        if (!fotoArquivo) {
            setFotoPreview('')
            return
        }

        const url = URL.createObjectURL(fotoArquivo)
        setFotoPreview(url)

        return () => URL.revokeObjectURL(url)
    }, [fotoArquivo])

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

        setSaving(true)
        setError('')
        setSuccess('')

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
        setSaving(false)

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
    }

    async function alterarPublicacao(formando: Formando) {
        setError('')
        setSuccess('')

        const { error } = await supabase
            .from('formandos')
            .update({ publicado: !formando.publicado })
            .eq('id', formando.id)

        if (error) {
            setError('Não foi possível alterar a publicação.')
            return
        }

        setSuccess('Publicação atualizada com sucesso!')
        await carregarFormandos()
    }

    async function excluirFormando(formando: Formando) {
        const confirmado = window.confirm(
            `Deseja realmente excluir o cadastro de ${formando.nome}?`
        )

        if (!confirmado) return

        setError('')
        setSuccess('')

        const { error } = await supabase
            .from('formandos')
            .delete()
            .eq('id', formando.id)

        if (error) {
            setError('Não foi possível excluir o formando.')
            return
        }

        if (editandoId === formando.id) {
            limparFormulario()
        }

        const caminhoFoto = extrairCaminhoFoto(formando.foto_url)

        if (caminhoFoto) {
            const { error: erroRemocao } = await supabase.storage
                .from('formandos')
                .remove([caminhoFoto])

            if (erroRemocao) {
                console.error('Erro ao remover foto:', erroRemocao)
            }
        }

        setSuccess('Formando excluído com sucesso!')
        await carregarFormandos()
    }

    return (
        <div className="min-h-screen bg-[#111111] text-white flex flex-col md:flex-row">
            <PainelSidebar area="admin" onLogout={handleLogout} />
            <main className="flex-1 min-w-0 p-4 sm:p-6 md:p-10">
            <div className="max-w-6xl mx-auto">
                {erroLogout && <p role="alert" className="mb-5 text-sm text-red-400">{erroLogout}</p>}

                <header className="mb-10">
                    <p className="text-[#c5a46d] uppercase tracking-widest text-xs">
                        Administração
                    </p>

                    <h1 className="text-3xl font-serif mt-2">
                        Gerenciar formandos
                    </h1>

                    <p className="text-gray-400 mt-3 text-sm">
                        Cadastre, edite e controle a publicação dos integrantes da turma.
                    </p>
                </header>

                <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
                    <h2 className="text-xl font-serif">
                        Formandos cadastrados
                    </h2>

                    <button
                        onClick={() => {
                            if (showForm) {
                                limparFormulario()
                            } else {
                                setShowForm(true)
                                setError('')
                                setSuccess('')
                            }
                        }}
                        className="bg-[#c5a46d] text-black px-5 py-3 text-sm font-semibold hover:bg-[#d7ba85] transition"
                    >
                        {showForm ? 'Cancelar' : '+ Novo formando'}
                    </button>
                </div>

                {showForm && (
                    <form
                        onSubmit={salvarFormando}
                        className="border border-[#c5a46d]/30 bg-[#181818] p-6 mb-8 space-y-5"
                    >
                        <h3 className="text-xl font-serif text-[#c5a46d]">
                            {editandoId ? 'Editar formando' : 'Novo formando'}
                        </h3>

                        <div>
                            <label className="block text-sm text-gray-300 mb-2">
                                Nome completo
                            </label>
                            <input
                                required
                                value={nome}
                                onChange={(e) => setNome(e.target.value)}
                                className="w-full bg-[#222] border border-gray-700 p-3 text-white outline-none focus:border-[#c5a46d]"
                            />
                        </div>

                        <div>
                            <label className="block text-sm text-gray-300 mb-2">
                                Curso
                            </label>
                            <input
                                required
                                value={curso}
                                onChange={(e) => setCurso(e.target.value)}
                                className="w-full bg-[#222] border border-gray-700 p-3 text-white outline-none focus:border-[#c5a46d]"
                            />
                        </div>

                        <div>
                            <label className="block text-sm text-gray-300 mb-2">
                                Mensagem pessoal
                            </label>
                            <textarea
                                value={mensagem}
                                onChange={(e) => setMensagem(e.target.value)}
                                maxLength={500}
                                rows={4}
                                className="w-full bg-[#222] border border-gray-700 p-3 text-white outline-none focus:border-[#c5a46d]"
                            />
                            <p className="text-gray-500 text-xs mt-1">
                                {mensagem.length}/500 caracteres
                            </p>
                        </div>

                        <div>
                            <label className="block text-sm text-gray-300 mb-2">
                                Foto do formando
                            </label>

                            <input
                                key={fileInputKey}
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                onChange={(e) => {
                                    const arquivo = e.target.files?.[0]

                                    if (!arquivo) return

                                    const tiposPermitidos = [
                                        'image/jpeg',
                                        'image/png',
                                        'image/webp',
                                    ]

                                    if (!tiposPermitidos.includes(arquivo.type)) {
                                        setError('Selecione uma imagem JPG, PNG ou WEBP.')
                                        e.target.value = ''
                                        return
                                    }

                                    if (arquivo.size > 5 * 1024 * 1024) {
                                        setError('A imagem deve ter no máximo 5 MB.')
                                        e.target.value = ''
                                        return
                                    }

                                    setError('')
                                    setFotoArquivo(arquivo)
                                }}
                                className="w-full bg-[#222] border border-gray-700 p-3 text-white"
                            />

                            <p className="text-gray-500 text-xs mt-2">
                                Formatos permitidos: JPG, PNG e WEBP. Limite de 5 MB.
                            </p>

                            {(fotoPreview || fotoUrl) && (
                                <div className="mt-4">
                                    <p className="text-sm text-gray-300 mb-2">
                                        Pré-visualização
                                    </p>

                                    <img
                                        src={fotoPreview || fotoUrl}
                                        alt="Pré-visualização da foto do formando"
                                        className="w-32 h-32 object-cover rounded border border-[#c5a46d]/40"
                                    />
                                </div>
                            )}
                        </div>

                        <label className="flex items-center gap-3 text-sm text-gray-300">
                            <input
                                type="checkbox"
                                checked={publicado}
                                onChange={(e) => setPublicado(e.target.checked)}
                                className="accent-[#c5a46d]"
                            />
                            Publicar formando no site
                        </label>

                        {error && (
                            <p className="text-red-400 text-sm">{error}</p>
                        )}

                        <button
                            type="submit"
                            disabled={saving}
                            className="bg-[#c5a46d] text-black px-6 py-3 text-sm font-semibold hover:bg-[#d7ba85] disabled:opacity-50"
                        >
                            {saving
                                ? 'Salvando...'
                                : editandoId
                                    ? 'Salvar alterações'
                                    : 'Cadastrar formando'}
                        </button>
                    </form>
                )}

                {success && (
                    <p className="text-green-400 text-sm mb-5">{success}</p>
                )}

                {error && !showForm && (
                    <p className="text-red-400 text-sm mb-5">{error}</p>
                )}

                <div className="border border-[#c5a46d]/20 bg-[#181818] p-6">
                    <div className="flex justify-between items-center mb-6">
                        <h2 className="text-xl font-serif">
                            Lista de formandos
                        </h2>
                        <span className="text-[#c5a46d] text-sm">
                            {formandos.length} registros
                        </span>
                    </div>

                    {loading && (
                        <p className="text-gray-400">Carregando formandos...</p>
                    )}

                    {!loading && formandos.length === 0 && (
                        <p className="text-gray-400 py-8 text-center">
                            Nenhum formando cadastrado até o momento.
                        </p>
                    )}

                    {!loading && formandos.length > 0 && (
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm text-left">
                                <thead>
                                    <tr className="border-b border-gray-700 text-gray-400">
                                        <th className="py-4 pr-4">Nome</th>
                                        <th className="py-4 pr-4">Curso</th>
                                        <th className="py-4 pr-4">Publicação</th>
                                        <th className="py-4 pr-4">Ações</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {formandos.map((formando) => (
                                        <tr key={formando.id} className="border-b border-gray-800">
                                            <td className="py-4 pr-4">{formando.nome}</td>
                                            <td className="py-4 pr-4 text-gray-400">
                                                {formando.curso}
                                            </td>
                                            <td className="py-4 pr-4">
                                                <span className={
                                                    formando.publicado
                                                        ? 'text-green-400'
                                                        : 'text-yellow-400'
                                                }>
                                                    {formando.publicado ? 'Publicado' : 'Oculto'}
                                                </span>
                                            </td>
                                            <td className="py-4 pr-4">
                                                <div className="flex flex-wrap gap-3">
                                                    <button
                                                        onClick={() => iniciarEdicao(formando)}
                                                        className="text-[#c5a46d] hover:underline"
                                                    >
                                                        Editar
                                                    </button>

                                                    <button
                                                        onClick={() => alterarPublicacao(formando)}
                                                        className="text-blue-400 hover:underline"
                                                    >
                                                        {formando.publicado ? 'Ocultar' : 'Publicar'}
                                                    </button>

                                                    <button
                                                        onClick={() => excluirFormando(formando)}
                                                        className="text-red-400 hover:underline"
                                                    >
                                                        Excluir
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}

                    <button
                        onClick={carregarFormandos}
                        disabled={loading}
                        className="mt-6 border border-[#c5a46d] text-[#c5a46d] px-5 py-2 text-sm hover:bg-[#c5a46d] hover:text-black transition disabled:opacity-50"
                    >
                        Atualizar lista
                    </button>
                </div>
            </div>
            </main>
        </div>
    )
}