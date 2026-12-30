import { useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Pencil, ExternalLink } from 'lucide-react'
import CartaoPerfilFormando from './CartaoPerfilFormando'
import { camposPerfil, coresPerfil, perfilPadrao, bucketPerfil, type FormandoBase, type Personalizacao } from '../lib/perfilFormando'
import { useFotoPreview } from '../hooks/useFotoPreview'
import { supabase } from '../lib/supabase'
import { uploadImagemSeguro } from '../lib/uploadImagemSeguro'

export default function EditorPerfilFormando({ formando, inicial, indisponivel }: { formando: FormandoBase; inicial: Personalizacao | null; indisponivel: boolean }) {
  const [salvo, setSalvo] = useState(inicial ?? perfilPadrao(formando.id))
  const [rascunho, setRascunho] = useState(salvo)
  const [aberto, setAberto] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [aviso, setAviso] = useState('')
  const [erro, setErro] = useState('')
  const avatar = useFotoPreview()
  const capa = useFotoPreview()
  const trava = useRef(false)
  function abrir() { setRascunho(salvo); avatar.selecionar(null); capa.selecionar(null); setErro(''); setAviso(''); setAberto(true) }
  function fechar() { if (trava.current) return; setAberto(false); avatar.selecionar(null); capa.selecionar(null); setErro('') }
  function selecionar(arquivo: File | null, destino: 'avatar' | 'capa') {
    if (arquivo && (!['image/jpeg','image/png','image/webp'].includes(arquivo.type) || arquivo.size > 5 * 1024 * 1024 || arquivo.size === 0)) { setErro('Selecione uma imagem JPG, PNG ou WebP de até 5 MB.'); return }
    setErro('')
    if (destino === 'avatar') avatar.selecionar(arquivo); else capa.selecionar(arquivo)
  }
  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (trava.current || indisponivel) return
    trava.current = true; setOcupado(true); setErro(''); setAviso('')
    try {
      const novo = { ...rascunho, bio: rascunho.bio === null ? null : rascunho.bio.trim() }
      if (avatar.arquivo) novo.avatar_path = (await uploadImagemSeguro(bucketPerfil, avatar.arquivo)).path
      if (capa.arquivo) novo.capa_path = (await uploadImagemSeguro(bucketPerfil, capa.arquivo)).path
      const { data, error } = await supabase.from('perfis_formandos').upsert(novo, { onConflict: 'formando_id' }).select(camposPerfil).single()
      if (error || !data) throw error ?? new Error('Perfil indisponível')
      setSalvo(data); setRascunho(data); setAberto(false)
      avatar.selecionar(null); capa.selecionar(null); setAviso('Perfil atualizado.')
    } catch { setErro('Não foi possível confirmar a atualização. Confira seu perfil antes de tentar novamente.') }
    finally { trava.current = false; setOcupado(false) }
  }
  return <>
    <CartaoPerfilFormando formando={formando} perfil={aberto ? rascunho : salvo} previaAvatar={aberto ? avatar.preview : ''} previaCapa={aberto ? capa.preview : ''}
      acoes={<><Link className="cf-botao" to={'/formandos/' + formando.id}><ExternalLink size={15} /> Ver perfil</Link>
      <button type="button" className="cf-botao cf-botao-principal" disabled={indisponivel || aberto} onClick={abrir}><Pencil size={15} /> Editar perfil</button></>} />
    {indisponivel && <p role="status" className="mt-3 text-sm">Personalização indisponível. Recarregue a página para tentar novamente.</p>}
    {aviso && <p role="status" className="mt-3 text-sm">{aviso}</p>}
    {aberto && <form onSubmit={salvar} className="cf-editor space-y-5">
      <h2 className="text-xl">Personalizar perfil</h2>
      <fieldset disabled={ocupado} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label htmlFor="cf-foto">Foto de perfil</label><input id="cf-foto" type="file" accept="image/jpeg,image/png,image/webp" onChange={e => { selecionar(e.target.files?.[0] ?? null, 'avatar'); e.target.value = '' }} />
          <button type="button" className="mt-2 text-sm underline" onClick={() => { avatar.selecionar(null); setRascunho(p => ({ ...p, avatar_path: null })) }}>Usar foto original</button></div>
          <div><label htmlFor="cf-banner">Imagem de capa</label><input id="cf-banner" type="file" accept="image/jpeg,image/png,image/webp" onChange={e => { selecionar(e.target.files?.[0] ?? null, 'capa'); e.target.value = '' }} />
          <button type="button" className="mt-2 text-sm underline" onClick={() => { capa.selecionar(null); setRascunho(p => ({ ...p, capa_path: null })) }}>Remover capa</button></div>
        </div>
        <p className="text-xs opacity-75">JPG, PNG ou WebP até 5 MB. Capa recomendada: 1500 × 500.</p>
        {(capa.preview || rascunho.capa_path) && <div className="flex flex-col gap-2"><label htmlFor="cf-posicao">Enquadramento vertical da capa</label><input id="cf-posicao" type="range" min="0" max="100" value={rascunho.posicao_capa} onChange={e => setRascunho(p => ({ ...p, posicao_capa: Number(e.target.value) }))} /></div>}
        <div><label htmlFor="cf-bio">Biografia</label><textarea id="cf-bio" rows={3} maxLength={300} value={rascunho.bio ?? formando.mensagem?.slice(0,300) ?? ''} onChange={e => setRascunho(p => ({ ...p, bio: e.target.value }))} /><p className="text-right text-xs opacity-75">{(rascunho.bio ?? formando.mensagem?.slice(0,300) ?? '').length}/300</p></div>
        <fieldset><legend className="text-sm font-semibold">Cor de destaque</legend><div className="cf-cores">{coresPerfil.map(c => <button key={c.valor} className="cf-cor" type="button" style={{ backgroundColor: c.valor }} aria-label={c.nome} title={c.nome} aria-pressed={rascunho.cor === c.valor} onClick={() => setRascunho(p => ({ ...p, cor: c.valor }))} />)}</div></fieldset>
      </fieldset>
      {erro && <p role="alert" className="text-sm text-red-400">{erro}</p>}
      <div className="flex flex-wrap justify-end gap-2"><button type="button" className="cf-botao" disabled={ocupado} onClick={fechar}>Cancelar</button><button type="submit" className="cf-botao cf-botao-principal" disabled={ocupado}>{ocupado ? 'Salvando…' : 'Salvar alterações'}</button></div>
    </form>}
  </>
}
