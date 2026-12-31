import { useCallback, useEffect, useState } from 'react'
import { UserRound } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { contaVerificada } from '../lib/acessoSite'
import { fotoPerfil } from '../lib/perfilPainel'
import { bucketPerfilAdmin, imagemPerfil } from '../lib/perfilFormando'
import { supabase } from '../lib/supabase'
import ImagemProtegida from './ImagemProtegida'

type Foto = { chave: string; urls: string[] }

function FotoConta({ urls }: { urls: string[] }) {
  const [indice, setIndice] = useState(0)
  const [carregada, setCarregada] = useState(false)
  const url = urls[indice]
  const avancar = useCallback(() => { setCarregada(false); setIndice(i => i + 1) }, [])
  return <span className="cv-header-avatar" aria-hidden="true">
    {!carregada && <UserRound size={19} strokeWidth={1.8} />}
    {url && <ImagemProtegida key={url} src={url} alt="" width={30} height={30} className="cv-header-avatar-image"
      data-loaded={carregada} onLoad={() => setCarregada(true)}
      onError={avancar} onUnavailable={avancar} />}
  </span>
}

export default function AvatarContaHeader() {
  const { session, isAdmin, isModerador, isFormando, formandoId, mfaVerificado } = useAuth()
  const id = contaVerificada(session) ? session?.user.id ?? '' : ''
  const equipe = isAdmin || isModerador
  const formando = !equipe && isFormando ? formandoId : null
  const chave = id ? [id, equipe ? 'equipe' : formando ?? 'visitante', mfaVerificado].join(':') : ''
  const [foto, setFoto] = useState<Foto | null>(null)
  const metadata = session?.user.user_metadata
  const externa = id ? fotoPerfil(metadata?.avatar_url) ?? fotoPerfil(metadata?.picture) : undefined

  useEffect(() => {
    if (!id || (!formando && !(equipe && mfaVerificado))) return
    let ativo = true
    async function carregar() {
      const urls: string[] = []
      try {
        if (equipe && mfaVerificado) {
          // Consulta o identificador existente antes de usar o RPC do próprio perfil
          // (que também inicializa perfis novos). Não criar perfis pela home.
          const { data: perfilId, error } = await supabase.rpc('meu_perfil_admin_id')
          if (!ativo || error || typeof perfilId !== 'string' || !perfilId) return
          const { data, error: erroPerfil } = await supabase.rpc('admin_perfil_meu')
          if (!erroPerfil && data?.formando?.id === perfilId) {
            const imagem = imagemPerfil(data.perfil?.avatar_path, perfilId, bucketPerfilAdmin)
            if (imagem) urls.push(imagem)
          }
        } else if (formando) {
          const [perfil, cadastro] = await Promise.all([
            supabase.from('perfis_formandos').select('avatar_path').eq('formando_id', formando).maybeSingle(),
            supabase.from('formandos').select('foto_url').eq('id', formando).maybeSingle(),
          ])
          const imagem = !perfil.error ? imagemPerfil(perfil.data?.avatar_path, formando) : null
          const base = supabase.storage.from('formandos').getPublicUrl('').data.publicUrl
          const original = !cadastro.error ? fotoPerfil(cadastro.data?.foto_url, base) : undefined
          if (imagem) urls.push(imagem)
          if (original) urls.push(original)
        }
      } catch { /* Foto opcional: sem interferir na navegação ou autenticação. */ }
      if (ativo) setFoto({ chave, urls })
    }
    void carregar()
    return () => { ativo = false }
  }, [id, chave, equipe, formando, mfaVerificado])

  const urls = id ? [...new Set([...(foto?.chave === chave ? foto.urls : []), ...(externa ? [externa] : [])])] : []
  // Remonta a imagem ao mudar de usuário, perfil ou fonte, evitando foto anterior.
  return <FotoConta key={JSON.stringify([chave, urls])} urls={urls} />
}
