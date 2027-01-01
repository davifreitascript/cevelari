import { useDialogo } from '../context/DialogoContext'
import { otimizarEnvio } from '../lib/otimizarImagem'
import ImagemProtegida from '../components/ImagemProtegida'
import { uploadImagemSeguro } from '../lib/uploadImagemSeguro'
import { useToast } from '../context/ToastContext'
import '../styles/painel-motion.css'
import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import PainelSidebar from '../components/PainelSidebar'
import RecebimentosComAceite from '../components/RecebimentosComAceite'
import Skeleton from '../components/Skeleton'
import EmptyState from '../components/EmptyState'
import { Gift } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'
import { useFotoPreview } from '../hooks/useFotoPreview'

interface Presente {
  id: string
  titulo: string
  descricao: string | null
  imagem_url: string | null
  ativo: boolean
  valor_meta: number | null
}

const bucket = supabase.storage.from('presentes')
const campos = 'id, titulo, descricao, imagem_url, ativo, valor_meta'
const extensoes: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

const campo = 'w-full rounded-sm border border-gray-700 bg-[#222] px-4 py-3 text-white focus:border-[#c5a46d]'
const botao = 'rounded-sm border border-[#c5a46d]/50 px-4 py-2 text-sm text-[#d7ba85] hover:bg-[#c5a46d]/10 hover:border-[#c5a46d] transition-colors disabled:opacity-50'

function formatarMoeda(valor: number) {
  return valor.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  })
}

function formatarMeta(digitos: string) {
  if (!digitos) return ''

  return (Number(digitos) / 100).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

async function removerImagem(url: string | null, formandoId: string) {
  if (!url) return

  // Só remove arquivos da pasta deste formando no bucket de presentes.
  const prefixo = bucket.getPublicUrl(`${formandoId}/`).data.publicUrl
  if (!url.startsWith(prefixo)) return

  const arquivo = url.slice(prefixo.length)
  if (!/^[\da-f-]{36}\.(jpg|png|webp)$/i.test(arquivo)) return

  const { error } = await bucket.remove([`${formandoId}/${arquivo}`])
  if (error) throw error
}

export default function FormandoPresentes() {
  const { formandoId } = useAuth()

  if (!formandoId) return <p>Não foi possível identificar seu cadastro.</p>

  return <ListaDoFormando key={formandoId} formandoId={formandoId} />
}

function ListaDoFormando({ formandoId }: { formandoId: string }) {
  const confirmarAcao = useDialogo()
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

  const [presentes, setPresentes] = useState<Presente[]>([])
  const [carregando, setCarregando] = useState(true)
  const [falhaLista, setFalhaLista] = useState(false)
  const [revisao, setRevisao] = useState(0)
  const [ocupado, setOcupado] = useState(false)
  const [aviso, setAviso] = useState('')

  const [aberto, setAberto] = useState(false)
  const [editando, setEditando] = useState<Presente | null>(null)
  const [titulo, setTitulo] = useState('')
  const [descricao, setDescricao] = useState('')
  const [valorMeta, setValorMeta] = useState('')
  const [ativo, setAtivo] = useState(true)
  const { arquivo: foto, preview, selecionar: setFoto } = useFotoPreview()

  useEffect(() => {
    let vigente = true

    async function carregar() {
      setCarregando(true)
      setFalhaLista(false)

      try {
        const { data, error } = await supabase
          .from('presentes')
          .select(campos)
          .eq('formando_id', formandoId)
          .order('created_at', { ascending: false })

        if (error) throw error
        if (vigente) setPresentes(data ?? [])
      } catch {
        if (vigente) setFalhaLista(true)
      } finally {
        if (vigente) setCarregando(false)
      }
    }

    void carregar()
    return () => { vigente = false }
  }, [formandoId, revisao])

  function abrirFormulario(presente: Presente | null) {
    setEditando(presente)
    setTitulo(presente?.titulo ?? '')
    setDescricao(presente?.descricao ?? '')

    setValorMeta(
      presente?.valor_meta != null
        ? String(Math.round(presente.valor_meta * 100))
        : ''
    )

    setAtivo(presente?.ativo ?? true)
    setFoto(null)
    setAviso('')
    setAberto(true)
  }

  async function salvar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (ocupado) return

    if (!titulo.trim()) {
      setAviso('Informe o título do presente.')
      return
    }

    const metaCentavos = Number(valorMeta)

    if (
      !Number.isSafeInteger(metaCentavos) ||
      metaCentavos <= 0 ||
      metaCentavos > 999999999999
    ) {
      setAviso('Informe uma meta de arrecadação válida.')
      return
    }

    const meta = metaCentavos / 100

    setOcupado(true)
    setAviso('')

    try {
      let imagemUrl = editando?.imagem_url ?? null

      if (foto) {
        const envio = await uploadImagemSeguro('presentes', await otimizarEnvio(foto))
        imagemUrl = envio.publicUrl
      }

      const dados = {
        titulo: titulo.trim(),
        descricao: descricao.trim() || null,
        ativo,
        imagem_url: imagemUrl,
        valor_meta: meta,
      }

      const operacao = editando
        ? supabase.from('presentes').update(dados)
          .eq('id', editando.id).eq('formando_id', formandoId)
        : supabase.from('presentes').insert({ ...dados, formando_id: formandoId })

      const { data, error, status } = await operacao.select(campos).single()

      if (error) {
        // Uma rejeição explícita do banco permite desfazer o novo upload.
        // Em falha de rede, a gravação pode ter ocorrido.
        if (foto && status >= 400 && status < 500 && error.code !== 'PGRST116') {
          await removerImagem(imagemUrl, formandoId)
        }
        throw error
      }

      setPresentes(lista => editando
        ? lista.map(item => item.id === data.id ? data : item)
        : [data, ...lista])
      setAberto(false)
      setFoto(null)

      if (foto && editando?.imagem_url) {
        try {
          await removerImagem(editando.imagem_url, formandoId)
        } catch {
          setAviso('Presente salvo. A imagem anterior continua no armazenamento.')
          return
        }
      }
      notificar('sucesso', 'Presente salvo.')
    } catch {
      setAviso('Não foi possível confirmar a gravação. Atualize a lista antes de tentar novamente.')
    } finally {
      setOcupado(false)
    }
  }

  async function excluir(presente: Presente) {
    if (ocupado || !(await confirmarAcao({ titulo: 'Excluir presente?', mensagem: `Excluir “${presente.titulo}”?`, acao: 'Excluir presente', tom: 'perigo' }))) return
    setOcupado(true)
    setAviso('')

    try {
      const { error } = await supabase.from('presentes').delete()
        .eq('id', presente.id).eq('formando_id', formandoId)
        .select('id').single()

      if (error) {
        setAviso(error.code === '23503'
          ? 'Este presente possui registros vinculados. Você pode desativá-lo em Editar.'
          : 'Não foi possível confirmar a exclusão. Atualize a lista.')
        return
      }

      setPresentes(lista => lista.filter(item => item.id !== presente.id))
      try {
        await removerImagem(presente.imagem_url, formandoId)
      } catch {
        setAviso('Presente excluído. A imagem continua no armazenamento.')
        return
      }
      notificar('sucesso', 'Presente excluído.')
    } catch {
      setAviso('Não foi possível confirmar a exclusão. Atualize a lista.')
    } finally {
      setOcupado(false)
    }
  }

  const imagemExibida = foto ? preview : editando?.imagem_url

  return (
    <div className="min-h-screen bg-[#111111] text-white flex flex-col md:flex-row">
      <PainelSidebar area="formando" onLogout={handleLogout} />
      <main className="cv-painel flex-1 min-w-0 p-5 sm:p-8 md:p-10">
      <div className="mx-auto max-w-3xl space-y-6">
        {erroLogout && <p role="alert" className="mb-5 text-sm text-red-400">{erroLogout}</p>}

        <header className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="font-serif text-3xl">Meus presentes</h1>
          {!aberto && (
            <button className={botao} disabled={ocupado || carregando || falhaLista}
              onClick={() => abrirFormulario(null)}>
              + Novo presente
            </button>
          )}
        </header>

        {aviso && <p role="status" className="text-sm text-[#d7ba85]">{aviso}</p>}

        {aberto && (
          <form onSubmit={salvar} className="border border-[#c5a46d]/30 bg-[#181818] p-5">
            <fieldset disabled={ocupado} className="space-y-5">
              <legend className="mb-4 font-serif text-xl">
                {editando ? 'Editar presente' : 'Novo presente'}
              </legend>

              <label className="block">
                <span className="mb-2 block">Título</span>
                <input required value={titulo} className={campo}
                  onChange={e => setTitulo(e.target.value)} />
              </label>

              <label className="block">
                <span className="mb-2 block">Descrição (opcional)</span>
                <textarea rows={3} value={descricao} className={campo}
                  onChange={e => setDescricao(e.target.value)} />
              </label>

              <label className="block">
                <span className="mb-2 block">
                  Meta de arrecadação
                </span>

                <div className="relative">
                  <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#c5a46d]">
                    R$
                  </span>

                  <input
                    required
                    type="text"
                    inputMode="numeric"
                    placeholder="0,00"
                    value={formatarMeta(valorMeta)}
                    className={`${campo} pl-12`}
                    onChange={e => {
                      const digitos = e.target.value
                        .replace(/\D/g, '')
                        .replace(/^0+(?=\d)/, '')
                        .slice(0, 12)

                      setValorMeta(digitos)
                    }}
                  />
                </div>

                <p className="mt-2 text-xs leading-relaxed text-gray-400">
                  Novas gerações de Pix respeitam o saldo informado. Códigos estáticos já gerados não reservam valores e podem ser pagos mesmo após a meta.
                </p>
              </label>

              <label className="block">
                <span className="mb-2 block">Imagem (opcional)</span>
                <input type="file" accept="image/jpeg,image/png,image/webp"
                  className="block w-full text-sm"
                  onChange={e => {
                    const arquivo = e.target.files?.[0] ?? null
                    setAviso('')
                    if (arquivo && (!extensoes[arquivo.type] ||
                      arquivo.size === 0 || arquivo.size > 5 * 1024 * 1024)) {
                      e.target.value = ''
                      setFoto(null)
                      setAviso('Selecione uma imagem JPG, PNG ou WebP de até 5 MB.')
                      return
                    }
                    setFoto(arquivo)
                  }} />
              </label>

              {imagemExibida && (
                <ImagemProtegida src={imagemExibida} alt="Prévia do presente"
                  className="h-28 w-28 rounded-lg object-cover" />
              )}

              <label className="flex items-center gap-2">
                <input type="checkbox" checked={ativo}
                  onChange={e => setAtivo(e.target.checked)} />
                Exibir na lista pública
              </label>

              <div className="flex gap-3">
                <button type="submit" className={botao}>
                  {ocupado ? 'Salvando...' : 'Salvar presente'}
                </button>
                <button type="button" className={botao}
                  onClick={() => { setAberto(false); setFoto(null); setAviso('') }}>
                  Cancelar
                </button>
              </div>
            </fieldset>
          </form>
        )}

        {carregando ? (
          <div role="status">
            <span className="sr-only">Carregando presentes...</span>
            <div aria-hidden="true" className="space-y-3">
              {Array.from({ length: 3 }, (_, index) => (
                <div key={index} className="flex flex-wrap items-center gap-4 rounded-xl border border-white/10 bg-[#181818] p-4">
                  <Skeleton className="h-16 w-16 shrink-0 rounded bg-[#363636]!" />
                  <div className="min-w-0 flex-1 space-y-2">
                    <Skeleton className="h-7 w-4/5 bg-[#363636]!" />
                    <Skeleton className="h-5 w-3/5 bg-[#363636]!" />
                    <Skeleton className="h-4 w-12 bg-[#363636]!" />
                  </div>
                  <Skeleton className="h-[38px] w-16 bg-[#363636]!" />
                  <Skeleton className="h-[38px] w-[72px] bg-[#363636]!" />
                </div>
              ))}
            </div>
          </div>
        ) : falhaLista ? (
          <p role="alert">Não foi possível carregar sua lista.</p>
        ) : presentes.length === 0 ? (
          <EmptyState
            icon={Gift}
            tema="escuro"
            titulo="Sua lista começa aqui"
            descricao="Cadastre seu primeiro presente e permita que seus convidados contribuam para suas conquistas."
            acao={!aberto && !ocupado ? {
              texto: 'Cadastrar primeiro presente',
              onClick: () => abrirFormulario(null),
            } : undefined}
          />
        ) : (
          <ul className="cv-presentes space-y-3">
            {presentes.map(item => (
              <li key={item.id} className="flex flex-wrap items-center gap-4 rounded-xl border border-white/10 bg-[#181818] p-4">
                {item.imagem_url && (
                  <ImagemProtegida src={item.imagem_url} tamanho={192} loading="lazy" alt="" className="h-16 w-16 rounded-lg object-cover" />
                )}
                <div className="min-w-0 flex-1">
                  <h2 className="break-words font-serif text-xl">{item.titulo}</h2>
                  <p className="mt-1 text-sm font-medium text-[#c5a46d]">
                    {item.valor_meta != null
                      ? `Meta: ${formatarMoeda(item.valor_meta)}`
                      : 'Meta não definida'}
                  </p>
                  <p className="text-sm text-gray-400">{item.ativo ? 'Ativo' : 'Inativo'}</p>
                </div>
                <button className={botao} disabled={ocupado || aberto}
                  onClick={() => abrirFormulario(item)}>Editar</button>
                <button className={botao} disabled={ocupado || aberto}
                  onClick={() => excluir(item)}>Excluir</button>
              </li>
            ))}
          </ul>
        )}

        <button className={botao} disabled={ocupado || carregando}
          onClick={() => setRevisao(valor => valor + 1)}>
          Atualizar lista
        </button>

        <RecebimentosComAceite />
      </div>
      </main>
    </div>
  )
}