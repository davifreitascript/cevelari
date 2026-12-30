import { useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { Pencil, X, Camera, ImagePlus } from 'lucide-react'
import CartaoPerfilFormando from './CartaoPerfilFormando'
import ImagemProtegida from './ImagemProtegida'
import RecortarImagemPerfil from './RecortarImagemPerfil'
import { camposPerfil, coresPerfil, perfilPadrao, bucketPerfil, imagemPerfil, corPerfil, type FormandoBase, type Personalizacao } from '../lib/perfilFormando'
import type { AjusteImagem, DestinoImagem } from '../lib/recortePerfil'
import { useFotoPreview } from '../hooks/useFotoPreview'
import { useToast } from '../context/ToastContext'
import { supabase } from '../lib/supabase'
import { uploadImagemSeguro } from '../lib/uploadImagemSeguro'

export default function EditorPerfilFormando({ formando, inicial, indisponivel }: { formando: FormandoBase; inicial: Personalizacao | null; indisponivel: boolean }) {
  const [salvo, setSalvo] = useState(inicial ?? perfilPadrao(formando.id))
  const [rascunho, setRascunho] = useState(salvo)
  const [aberto, setAberto] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [recorte, setRecorte] = useState<{ arquivo: Blob; destino: DestinoImagem; ajusteInicial?: AjusteImagem } | null>(null)
  const originais=useRef<Partial<Record<DestinoImagem,{arquivo:Blob;ajuste:AjusteImagem}>>>({})
  const avatar = useFotoPreview()
  const capa = useFotoPreview()
  const dialogo = useRef<HTMLDialogElement>(null)
  const trava = useRef(false)
  const notificar = useToast()
  const fotoAtual = avatar.preview || imagemPerfil(rascunho.avatar_path, formando.id) || formando.foto_url
  const capaAtual = capa.preview || imagemPerfil(rascunho.capa_path, formando.id)

  useLayoutEffect(()=>{ if(aberto && !dialogo.current?.open) dialogo.current?.showModal() },[aberto])

  function abrir() {
    if (indisponivel) { notificar('erro','Personalização indisponível. Recarregue a página para tentar novamente.'); return }
    originais.current={}; setRascunho(salvo); avatar.selecionar(null); capa.selecionar(null); setRecorte(null); setAberto(true)
  }
  function fechar() {
    if (trava.current) return
    originais.current={}; setAberto(false); setRecorte(null); avatar.selecionar(null); capa.selecionar(null)
    dialogo.current?.close()
  }
  function selecionar(arquivo: File | null, destino: DestinoImagem) {
    if (!arquivo) return
    if (!['image/jpeg','image/png','image/webp'].includes(arquivo.type) || arquivo.size > 5*1024*1024 || arquivo.size===0) {
      notificar('erro','Selecione uma imagem JPG, PNG ou WebP de até 5 MB.'); return
    }
    setRecorte({arquivo,destino})
  }
  async function reajustar(destino: DestinoImagem) {
    if (trava.current) return
    const original=originais.current[destino]
    if(original){setRecorte({arquivo:original.arquivo,destino,ajusteInicial:original.ajuste});return}
    const local=destino==='avatar'?avatar.arquivo:capa.arquivo
    const path=destino==='avatar'?rascunho.avatar_path:rascunho.capa_path
    if(local){setRecorte({arquivo:local,destino});return}
    if(!path)return
    trava.current=true;setOcupado(true)
    try{
      const {data,error}=await supabase.storage.from(bucketPerfil).download(path)
      if(error||!data)throw error ?? new Error('Imagem indisponível')
      setRecorte({arquivo:data,destino})
    }catch{notificar('erro','Não foi possível abrir a imagem atual. Selecione um novo arquivo.')}
    finally{trava.current=false;setOcupado(false)}
  }
  function aplicarRecorte(arquivo:File, ajuste:AjusteImagem) {
    if(!recorte)return
    originais.current[recorte.destino]={arquivo:recorte.arquivo,ajuste}
    if(recorte?.destino==='avatar') avatar.selecionar(arquivo)
    else if(recorte?.destino==='capa'){capa.selecionar(arquivo);setRascunho(p=>({...p,posicao_capa:50}))}
    setRecorte(null)
  }
  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (trava.current || indisponivel || recorte) return
    trava.current=true;setOcupado(true)
    try{
      const novo={...rascunho,bio:rascunho.bio===null?null:rascunho.bio.trim()}
      if(avatar.arquivo) novo.avatar_path=(await uploadImagemSeguro(bucketPerfil,avatar.arquivo)).path
      if(capa.arquivo) novo.capa_path=(await uploadImagemSeguro(bucketPerfil,capa.arquivo)).path
      const {data,error}=await supabase.from('perfis_formandos').upsert(novo,{onConflict:'formando_id'}).select(camposPerfil).single()
      if(error||!data)throw error??new Error('Perfil indisponível')
      originais.current={};setSalvo(data);setRascunho(data);setAberto(false);setRecorte(null)
      avatar.selecionar(null);capa.selecionar(null);dialogo.current?.close()
      notificar('sucesso','Perfil atualizado com sucesso.')
    }catch{notificar('erro','Não foi possível confirmar a atualização. Confira seu perfil antes de tentar novamente.')}
    finally{trava.current=false;setOcupado(false)}
  }
  return <>
    <CartaoPerfilFormando formando={formando} perfil={salvo} acoes={<button type="button" className="cf-botao cf-botao-principal" aria-haspopup="dialog" onClick={abrir}><Pencil size={16}/> Editar perfil</button>}/>
    {createPortal(<dialog ref={dialogo} data-cv-toast-host className="cf-dialog" aria-labelledby="cf-dialog-titulo" onCancel={e=>{e.preventDefault();if(!trava.current){if(recorte)setRecorte(null);else fechar()}}}>
      {aberto && <form onSubmit={salvar} className="cf-dialog-form">
        <header className="cf-dialog-header">
          <h2 id="cf-dialog-titulo">{recorte ? (recorte.destino==='avatar'?'Ajustar foto de perfil':'Ajustar imagem de capa') : 'Editar perfil'}</h2>
          <button type="button" className="cf-icon-button" aria-label={recorte?"Cancelar recorte":"Fechar editor"} disabled={ocupado} onClick={recorte?()=>setRecorte(null):fechar}><X size={22}/></button>
        </header>
        <div className="cf-dialog-body">
          {recorte ? <RecortarImagemPerfil arquivo={recorte.arquivo} destino={recorte.destino} ajusteInicial={recorte.ajusteInicial} onAplicar={aplicarRecorte} onCancelar={()=>setRecorte(null)} /> : <fieldset disabled={ocupado} className="cf-editor-form">
            <div className="cf-editor-visual">
              <div className="cf-editor-capa" style={{background:'linear-gradient(125deg, '+corPerfil(rascunho.cor)+', #40382f)'}}>
                {capaAtual && <ImagemProtegida src={capaAtual} alt="Prévia da capa" style={{objectPosition:'center '+rascunho.posicao_capa+'%'}}/>}
                <label className="cf-upload-icon" title="Escolher imagem de capa"><ImagePlus size={21}/><span className="sr-only">Escolher imagem de capa</span><input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Escolher imagem de capa" onChange={e=>{selecionar(e.target.files?.[0]??null,'capa');e.target.value=''}}/></label>
              </div>
              <div className="cf-editor-avatar" style={{backgroundColor:corPerfil(rascunho.cor)}}>
                {fotoAtual?<ImagemProtegida src={fotoAtual} alt="Prévia da foto de perfil"/>:<span>{formando.nome.charAt(0)}</span>}
                <label className="cf-upload-icon" title="Escolher foto de perfil"><Camera size={20}/><span className="sr-only">Escolher foto de perfil</span><input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Escolher foto de perfil" onChange={e=>{selecionar(e.target.files?.[0]??null,'avatar');e.target.value=''}}/></label>
              </div>
            </div>
            <div className="cf-media-actions">
              <div><strong>Foto de perfil</strong><div>{(avatar.arquivo||rascunho.avatar_path)&&<button type="button" onClick={()=>void reajustar('avatar')}>Ajustar</button>}<button type="button" onClick={()=>{delete originais.current.avatar;avatar.selecionar(null);setRascunho(p=>({...p,avatar_path:null}))}}>Usar original</button></div></div>
              <div><strong>Imagem de capa</strong><div>{(capa.arquivo||rascunho.capa_path)&&<button type="button" onClick={()=>void reajustar('capa')}>Ajustar</button>}<button type="button" onClick={()=>{delete originais.current.capa;capa.selecionar(null);setRascunho(p=>({...p,capa_path:null,posicao_capa:50}))}}>Remover</button></div></div>
            </div>
            <p className="cf-dica">JPG, PNG ou WebP · até 5 MB. Capa recomendada: 1600 × 400.</p>
            <div className="cf-bio-field"><label htmlFor="cf-bio">Biografia</label><textarea id="cf-bio" rows={3} maxLength={300} value={rascunho.bio??formando.mensagem?.slice(0,300)??''} onChange={e=>setRascunho(p=>({...p,bio:e.target.value}))} placeholder="Conte um pouco sobre você…" /><p>{(rascunho.bio??formando.mensagem?.slice(0,300)??'').length}/300</p></div>
            <fieldset><legend>Cor de destaque</legend><div className="cf-cores">{coresPerfil.map(c=><button key={c.valor} className="cf-cor" type="button" style={{backgroundColor:c.valor}} aria-label={c.nome} title={c.nome} aria-pressed={rascunho.cor===c.valor} onClick={()=>setRascunho(p=>({...p,cor:c.valor}))}/>)}</div></fieldset>
          </fieldset>}
        </div>
        {!recorte && <footer className="cf-dialog-footer"><button type="button" className="cf-botao" disabled={ocupado} onClick={fechar}>Cancelar</button><button type="submit" className="cf-botao cf-botao-principal" disabled={ocupado}>{ocupado?'Salvando…':'Salvar alterações'}</button></footer>}
      </form>}
    </dialog>,document.body)}
  </>
}
