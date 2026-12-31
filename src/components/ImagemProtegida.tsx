import { useEffect, useState, type ImgHTMLAttributes } from 'react'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'
import { contaVerificada } from '../lib/acessoSite'

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> & { src?: string | null; onUnavailable?: () => void }

// Conserva referências antigas no banco, mas resolve as imagens do próprio
// Storage por URL assinada de curta duração. Previews locais continuam válidos.
function objeto(src?: string | null) {
  if (!src) return null
  try {
    const url = new URL(src)
    const base = new URL(import.meta.env.VITE_SUPABASE_URL)
    if (url.origin !== base.origin) return null
    const match = url.pathname.match(/^\/storage\/v1\/object\/public\/(formandos|presentes|perfis-formandos|perfis-administradores)\/(.+)$/)
    if (!match) return null
    return { bucket: match[1], caminho: decodeURIComponent(match[2]) }
  } catch { return null }
}

export default function ImagemProtegida({ src, onUnavailable, ...props }: Props) {
  const { session } = useAuth()
  const id = contaVerificada(session) ? session?.user.id ?? '' : ''
  const [assinada, setAssinada] = useState<{ origem: string; id: string; url: string } | null>(null)
  const privada = objeto(src)
  const bucket = privada?.bucket
  const caminho = privada?.caminho
  useEffect(() => {
    if (!bucket || !caminho || !src || !id) return
    let ativo = true
    async function carregar() {
      try {
        const { data, error } = await supabase.storage.from(bucket!).createSignedUrl(caminho!, 300)
        if (!ativo) return
        if (!error && data?.signedUrl) setAssinada({ origem: src!, id, url: data.signedUrl })
        else onUnavailable?.()
      } catch { if (ativo) onUnavailable?.() }
    }
    void carregar()
    const timer = window.setInterval(() => void carregar(), 240000)
    return () => { ativo = false; window.clearInterval(timer) }
  }, [src, id, bucket, caminho, onUnavailable])
  const url = privada ? (id && assinada?.origem === src && assinada?.id === id ? assinada.url : undefined) : src ?? undefined
  return <img {...props} src={url} referrerPolicy="no-referrer" />
}
