import SeloVerificado from './SeloVerificado'
import { useSelosVerificados } from '../hooks/useSelosVerificados'
import { useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { Pencil, X, Camera, ImagePlus, Crop, LockKeyhole, UserRound, Palette, ShieldCheck, LoaderCircle, CheckCircle2, CircleAlert } from 'lucide-react'
import SocialFormando from './SocialFormando'
import CartaoPerfilFormando from './CartaoPerfilFormando'
import ImagemProtegida from './ImagemProtegida'
import RecortarImagemPerfil from './RecortarImagemPerfil'
import { avatarOficial, perfilPadrao, bucketPerfil, bucketPerfilAdmin, imagemPerfil, resolverMidiaPerfil, proximaMudancaNome, normalizarNomePerfil, type FormandoBase, type Personalizacao, type PerfilPrivado } from '../lib/perfilFormando'
import type { AjusteImagem, DestinoImagem } from '../lib/recortePerfil'
import { useFotoPreview } from '../hooks/useFotoPreview'
import { useToast } from '../context/ToastContext'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useAvatarConta } from '../context/AvatarContaContext'
import { useComplementosPerfil } from '../hooks/useComplementosPerfil'
import { camposDetalhes, complementosPadrao, type ComplementosPerfil } from '../lib/complementosPerfil'
import { enviarMidiaModeracao } from '../lib/moderacaoPerfil'
import { useUsernameDisponibilidade } from '../hooks/useUsernameDisponibilidade'
import { usernameBloqueado } from '../lib/usernameDisponibilidade'

export default function EditorPerfilFormando({ formando, inicial, privadoInicial, indisponivel, administrador=false, publicadoInicial=false }: { formando: FormandoBase; inicial: Personalizacao | null; privadoInicial: PerfilPrivado; indisponivel: boolean; administrador?:boolean; publicadoInicial?:boolean }) {
  const conta=useAvatarConta()
  const consultaComplementos=useComplementosPerfil(formando.id,administrador,true)
  const [salvoComplementos,setSalvoComplementos]=useState<ComplementosPerfil|null>(null)
  const [complementos,setComplementos]=useState<ComplementosPerfil>(complementosPadrao())
  const [aba,setAba]=useState<'aparencia'|'sobre'|'privacidade'>('aparencia')
  const abas=[{id:'aparencia',label:'Aparência',Icon:Palette},{id:'sobre',label:'Sobre',Icon:UserRound},{id:'privacidade',label:'Privacidade',Icon:ShieldCheck}] as const
  const dadosComplementos=salvoComplementos??consultaComplementos.dados
  function alterarComplemento<K extends keyof ComplementosPerfil>(campo:K,valor:ComplementosPerfil[K]){
    setComplementos(d=>({...d,[campo]:valor}))
  }
  const {isAdmin}=useAuth()
  const direto=administrador&&isAdmin
  const [removerCapa,setRemoverCapa]=useState(false)
  const selos=useSelosVerificados([formando.id])
  const bucket=administrador?bucketPerfilAdmin:bucketPerfil
  const [publicacaoSalva,setPublicacaoSalva]=useState(publicadoInicial)
  const [publicar,setPublicar]=useState(publicadoInicial)
  const [salvo, setSalvo] = useState(inicial ?? perfilPadrao(formando.id))
  const [rascunho, setRascunho] = useState(salvo)
  const [privado,setPrivado]=useState(privadoInicial)
  const [nome,setNome]=useState(salvo.nome_exibicao??formando.nome)
  const [username,setUsername]=useState(salvo.username??'')
  const [agora,setAgora]=useState(()=>Date.now())
  const proximoNome=proximaMudancaNome(privado.nome_alterado_em)
  const nomeBloqueado=Boolean(proximoNome && proximoNome.getTime()>agora)
  const nomeAtual=salvo.nome_exibicao??formando.nome
  const [aberto, setAberto] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const disponibilidade = useUsernameDisponibilidade(username,salvo.username??'',formando.id,administrador,aberto&&consultaComplementos.permitido)
  const estadoUsuario = disponibilidade.estado
  const bloqueioUsername = usernameBloqueado(estadoUsuario)
  const [recorte, setRecorte] = useState<{ arquivo: Blob; destino: DestinoImagem; ajusteInicial?: AjusteImagem } | null>(null)
  const originais=useRef<Partial<Record<DestinoImagem,{arquivo:Blob;ajuste:AjusteImagem}>>>({})
  const avatar = useFotoPreview()
  const capa = useFotoPreview()
  const dialogo = useRef<HTMLDialogElement>(null)
  const trava = useRef(false)
  const notificar = useToast()
  const propria=conta.pronto&&conta.perfilId===formando.id
  const pathOficial=propria?conta.path:salvo.avatar_path
  const capaOficial=propria?conta.capaPath:salvo.capa_path
  const posicaoOficial=propria?conta.posicaoCapa:salvo.posicao_capa
  const fotoAtual = avatar.preview || (propria ? conta.foto : avatarOficial(pathOficial, formando.id, formando.foto_url,bucket))
  const capaAtual = capa.preview || (!removerCapa ? imagemPerfil(capaOficial, formando.id,bucket) : null)

  useLayoutEffect(()=>{ if(aberto && !dialogo.current?.open) dialogo.current?.showModal() },[aberto])

  function abrir() {
    if (indisponivel) { notificar('erro','Personalização indisponível. Recarregue a página para tentar novamente.'); return }
    if (!consultaComplementos.permitido) { notificar('erro','Não foi possível confirmar a segurança da sua conta. Confira sua sessão e tente novamente.'); return }
    if (!dadosComplementos) {
      if (consultaComplementos.erro) consultaComplementos.recarregar()
      return
    }
    setComplementos({...dadosComplementos});setAba('aparencia')
    setRemoverCapa(false);originais.current={}; setRascunho({...salvo,avatar_path:pathOficial,capa_path:capaOficial,posicao_capa:posicaoOficial});setNome(nomeAtual);setUsername(salvo.username??'');disponibilidade.limpar();setPublicar(publicacaoSalva);setAgora(Date.now()); avatar.selecionar(null); capa.selecionar(null); setRecorte(null); setAberto(true)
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
    const path=destino==='avatar'?pathOficial:capaOficial
    if(local){setRecorte({arquivo:local,destino});return}
    if(!path)return
    trava.current=true;setOcupado(true)
    try{
      const midia=resolverMidiaPerfil(path,formando.id,bucket)
      if(!midia)throw new Error('Imagem indisponível')
      const {data,error}=await supabase.storage.from(midia.bucket).download(midia.path)
      if(error||!data)throw error ?? new Error('Imagem indisponível')
      setRecorte({arquivo:data,destino})
    }catch{notificar('erro','Não foi possível abrir a imagem atual. Selecione um novo arquivo.')}
    finally{trava.current=false;setOcupado(false)}
  }
  function aplicarRecorte(arquivo:File, ajuste:AjusteImagem) {
    if(!recorte)return
    originais.current[recorte.destino]={arquivo:recorte.arquivo,ajuste}
    if(recorte?.destino==='avatar') avatar.selecionar(arquivo)
    else if(recorte?.destino==='capa'){capa.selecionar(arquivo);setRemoverCapa(false)}
    setRecorte(null)
  }
  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (trava.current || indisponivel || recorte || !dadosComplementos || !consultaComplementos.permitido) return
    const novoNome=nome===nomeAtual?null:normalizarNomePerfil(nome)
    if(novoNome!==null && (novoNome.length<2 || novoNome.length>50)){notificar('erro','Informe um nome entre 2 e 50 caracteres.');return}
    if(novoNome!==null && nomeBloqueado){notificar('erro','O nome só pode ser alterado a cada 14 dias.');return}
    if(bloqueioUsername){notificar('erro',estadoUsuario==='consultando'?'Aguarde a verificação do nome de usuário.':'Escolha um nome de usuário disponível e válido.');return}
    if(username && !/^[a-z0-9_]{3,24}$/.test(username)){notificar('erro','Use de 3 a 24 caracteres: letras, números e sublinhado.');return}
    if(administrador&&publicar&&(!username||['Administrador','Moderador'].includes(normalizarNomePerfil(nome)))){notificar('erro','Escolha um nome e @usuário antes de publicar.');return}
    trava.current=true;setOcupado(true)
    try{
      let pendentes=0
      // A aprovação vincula a imagem no servidor; não reenviar caminhos antigos no salvamento.
      for(const [destino,arquivo] of [['avatar',avatar.arquivo],['capa',capa.arquivo]] as const){
        if(!arquivo)continue
        const envio=await enviarMidiaModeracao(bucket,destino,arquivo,direto)
        if(envio.pendente)pendentes++
        else if(!envio.path.startsWith(formando.id+'/'))throw new Error('MODERACAO_ENVIO_FALHOU')
      }
      const params={
        p_nome:novoNome,p_username:username||null,p_nascimento:privado.nascimento??null,p_bio:rascunho.bio===null?null:rascunho.bio.trim(),
        p_remover_capa:removerCapa,p_cor:rascunho.cor,p_complementos:complementos
      }
      const {data,error}=await supabase.rpc('perfil_salvar_v3',{...params,p_equipe:administrador,p_publicado:publicar})
      if(error||!data?.perfil||!data?.privado||!data?.complementos)throw error??new Error('Perfil indisponível')
      setSalvoComplementos(complementosPadrao(data.complementos));originais.current={};if(administrador)setPublicacaoSalva(Boolean(data.publicado));setSalvo(data.perfil);setRascunho(data.perfil);setPrivado(data.privado);conta.atualizar({perfilId:formando.id,path:data.perfil.avatar_path??null,capaPath:data.perfil.capa_path??null,posicaoCapa:data.perfil.posicao_capa??50});setAgora(Date.now());setAberto(false);setRecorte(null)
      avatar.selecionar(null);capa.selecionar(null);dialogo.current?.close()
      notificar('sucesso',pendentes?'Perfil salvo. As imagens serão atualizadas automaticamente após a aprovação.':'Perfil atualizado com sucesso.')
    }catch(error){
      const mensagem=error && typeof error==='object' && 'message' in error?String(error.message):''
      if(mensagem.includes('MODERACAO_TEXTO_REJEITADO'))notificar('erro','O texto contém termos não permitidos. Revise o nome, usuário, biografia ou informações adicionais.')
      else if(mensagem.includes('COMPLEMENTOS_INVALIDOS'))notificar('erro','Revise os dados adicionais do perfil.')
      else if(mensagem.includes('MODERACAO_MIDIA_NAO_APROVADA'))notificar('erro','Selecione apenas uma imagem aprovada pela moderação.')
      else if(mensagem.includes('MODERACAO_ENVIO_FALHOU'))notificar('erro',direto?'Não foi possível salvar a imagem. Tente novamente.':'Não foi possível enviar a imagem para análise.')
      else if(mensagem.includes('USERNAME_INDISPONIVEL')){disponibilidade.indisponivel();notificar('erro','Este nome de usuário já está em uso.')}
      else if(mensagem.includes('PERFIL_PUBLICACAO_INCOMPLETA'))notificar('erro','Defina um nome e @usuário antes de publicar.')
      else if(mensagem.includes('USERNAME_INVALIDO'))notificar('erro','Escolha um nome de usuário válido e não reservado.')
      else if(mensagem.includes('PERFIL_NOME_INTERVALO'))notificar('erro','O nome só pode ser alterado a cada 14 dias. Recarregue para consultar o prazo.')
      else if(mensagem.includes('PERFIL_NOME_INVALIDO'))notificar('erro','Informe um nome válido de 2 a 50 caracteres.')
      else notificar('erro','Não foi possível confirmar a atualização. Confira seu perfil antes de tentar novamente.')
    }
    finally{trava.current=false;setOcupado(false)}
  }
  return <>
    <CartaoPerfilFormando formando={formando} perfil={salvo} complementos={dadosComplementos??complementosPadrao()} administrador={administrador} social={<SocialFormando formandoId={formando.id}/>} acoes={<button type="button" className="cf-botao cf-botao-editar" aria-haspopup="dialog" disabled={consultaComplementos.carregando&&!dadosComplementos} aria-busy={consultaComplementos.carregando&&!dadosComplementos} onClick={abrir}>{consultaComplementos.carregando&&!dadosComplementos?<><LoaderCircle className="cf-salvando" size={16}/> Carregando…</>:consultaComplementos.erro&&!dadosComplementos?<><Pencil size={16}/> Tentar novamente</>:<><Pencil size={16}/> Editar perfil</>}</button>}/>
    {createPortal(<dialog ref={dialogo} data-cv-toast-host className="cf-dialog" aria-labelledby="cf-dialog-titulo" onCancel={e=>{e.preventDefault();if(!trava.current){if(recorte)setRecorte(null);else fechar()}}}>
      {aberto && <form onSubmit={salvar} className="cf-dialog-form">
        <header className="cf-dialog-header cf-identidade-header">
          <button type="button" className="cf-icon-button" aria-label={recorte?"Cancelar recorte":"Fechar editor"} disabled={ocupado} onClick={recorte?()=>setRecorte(null):fechar}><X size={22}/></button>
          <h2 id="cf-dialog-titulo">{recorte ? (recorte.destino==='avatar'?'Ajustar foto':'Ajustar capa') : 'Editar perfil'}</h2>
          {!recorte&&<button type="submit" className="cf-botao cf-botao-principal" disabled={ocupado||!consultaComplementos.permitido||bloqueioUsername}>{ocupado?<><LoaderCircle className="cf-salvando" size={16}/> Salvando…</>:'Salvar'}</button>}
        </header>
        <div className="cf-dialog-body">
          {recorte ? <RecortarImagemPerfil arquivo={recorte.arquivo} destino={recorte.destino} ajusteInicial={recorte.ajusteInicial} onAplicar={aplicarRecorte} onCancelar={()=>setRecorte(null)} /> : <fieldset disabled={ocupado} className="cf-editor-form">
            <div className="cf-editor-abas" data-aba={aba} role="tablist" aria-label="Personalização do perfil">
              {abas.map((item,i)=><button key={item.id} id={'cf-tab-'+item.id} role="tab" type="button" aria-controls="cf-tab-painel" aria-selected={aba===item.id} tabIndex={aba===item.id?0:-1} onClick={()=>setAba(item.id)} onKeyDown={e=>{
                const n=e.key==='ArrowRight'?(i+1)%abas.length:e.key==='ArrowLeft'?(i+abas.length-1)%abas.length:e.key==='Home'?0:e.key==='End'?abas.length-1:null
                if(n!==null){e.preventDefault();setAba(abas[n].id);document.getElementById('cf-tab-'+abas[n].id)?.focus()}
              }}><item.Icon size={17} aria-hidden="true"/><span>{item.label}</span></button>)}
            </div>
            <section key={aba} id="cf-tab-painel" className="cf-editor-painel" role="tabpanel" aria-labelledby={'cf-tab-'+aba}>
            {aba==='aparencia'&&<>
            <div className="cf-editor-visual">
              <div className="cf-editor-capa">
                {capaAtual && <ImagemProtegida src={capaAtual} tamanho={640} alt="Prévia da capa" style={{objectPosition:'center '+(capa.preview?50:posicaoOficial)+'%'}}/>}
                <div className="cf-capa-acoes">
                  <label className="cf-media-icon" data-tooltip="Escolher capa"><ImagePlus size={20}/><span className="sr-only">Escolher capa</span><input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Escolher imagem de capa" onChange={ev=>{selecionar(ev.target.files?.[0]??null,'capa');ev.target.value=''}}/></label>
                  {(capa.arquivo||(!removerCapa&&capaOficial))&&<><button type="button" className="cf-media-icon" data-tooltip="Ajustar capa" aria-label="Ajustar capa" onClick={()=>void reajustar('capa')}><Crop size={20}/></button><button type="button" className="cf-media-icon" data-tooltip="Remover capa" aria-label="Remover capa" onClick={()=>{delete originais.current.capa;capa.selecionar(null);setRemoverCapa(true)}}><X size={20}/></button></>}
                </div>
              </div>
              <div className="cf-editor-avatar">
                {fotoAtual?<ImagemProtegida src={fotoAtual} tamanho={192} alt="Prévia da foto de perfil"/>:<span aria-hidden="true">{(nome.trim()||nomeAtual).charAt(0).toUpperCase()}</span>}
                <label className="cf-upload-icon" data-tooltip="Escolher foto"><Camera size={20}/><span className="sr-only">Escolher foto de perfil</span><input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Escolher foto de perfil" onChange={ev=>{selecionar(ev.target.files?.[0]??null,'avatar');ev.target.value=''}}/></label>
              </div>

            </div>
            <div className="cf-editor-identidade">
              <strong>{nome.trim()||nomeAtual}<SeloVerificado nivel={selos[formando.id]}/></strong>{username&&<span>@{username}</span>}{!administrador&&<span>{formando.curso}</span>}
            </div>
</>}
            {aba==='sobre'&&<div className="cf-editor-campos">
              <div className="cf-field"><label htmlFor="cf-nome">Nome de exibição {nomeBloqueado&&<LockKeyhole size={15}/>}</label><input id="cf-nome" type="text" autoComplete="name" maxLength={Math.max(50,nomeAtual.length)} required value={nome} readOnly={nomeBloqueado} onChange={ev=>setNome(ev.target.value)} aria-describedby="cf-nome-regra"/><div className="cf-field-info"><p id="cf-nome-regra">{nomeBloqueado&&proximoNome?'Disponível a partir de '+proximoNome.toLocaleString('pt-BR',{timeZone:'America/Bahia',dateStyle:'short',timeStyle:'short'}):'Você pode alterá-lo a cada 14 dias.'}</p><span>{nome.length}/50</span></div></div>
            <div className="cf-field"><label htmlFor="cf-username">Nome de usuário</label><div className="cf-username-input" data-estado={estadoUsuario}><span aria-hidden="true">@</span><input id="cf-username" type="text" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={24} value={username} onChange={ev=>{const valor=ev.target.value.toLowerCase().replace(/^@/,'');if(valor!==username){disponibilidade.limpar();setUsername(valor)}}} placeholder="seu_usuario" aria-invalid={estadoUsuario==='invalido'||estadoUsuario==='indisponivel'} aria-describedby="cf-username-info cf-username-status"/>{estadoUsuario!=='vazio'&&estadoUsuario!=='atual'&&<i className="cf-username-indicator" key={estadoUsuario} aria-hidden="true">{estadoUsuario==='consultando'?<LoaderCircle className="cf-salvando" size={18}/>:estadoUsuario==='disponivel'?<CheckCircle2 size={19}/>:<CircleAlert size={19}/>}</i>}</div><p id="cf-username-info" className="cf-field-info">3 a 24 caracteres: letras, números e sublinhado.</p><div id="cf-username-status" className="cf-username-status" role="status" aria-live="polite" aria-atomic="true" data-estado={estadoUsuario}><span key={estadoUsuario}>{estadoUsuario==='consultando'?'Verificando disponibilidade…':estadoUsuario==='disponivel'?'Nome de usuário disponível':estadoUsuario==='indisponivel'?'Este nome de usuário já está em uso':estadoUsuario==='invalido'?'Nome de usuário inválido ou não permitido':estadoUsuario==='erro'?'Não foi possível verificar agora. Será validado ao salvar.':estadoUsuario==='atual'?'Seu nome de usuário atual':''}</span></div></div>
            <div className="cf-bio-field"><label htmlFor="cf-bio">Biografia</label><textarea id="cf-bio" rows={3} maxLength={300} value={rascunho.bio??formando.mensagem?.slice(0,300)??''} onChange={e=>setRascunho(p=>({...p,bio:e.target.value}))} placeholder="Conte um pouco sobre você…" /><p>{(rascunho.bio??formando.mensagem?.slice(0,300)??'').length}/300</p></div>
              {camposDetalhes.map(c=><div className="cf-field" key={c.id}><label htmlFor={'cf-extra-'+c.id}>{c.label}</label><input id={'cf-extra-'+c.id} maxLength={c.max} value={complementos[c.id]} placeholder={c.placeholder} onChange={e=>alterarComplemento(c.id,e.target.value)}/></div>)}
            </div>}
            {aba==='privacidade'&&<div className="cf-editor-campos cf-privacidade">
              <SeletorPrivacidade titulo="Exibir informações adicionais" descricao="Mostrar cargo e instituição no perfil." checked={complementos.mostrar_detalhes} onChange={v=>alterarComplemento('mostrar_detalhes',v)}/>
              {administrador&&<SeletorPrivacidade titulo="Publicar meu perfil" descricao="Permitir que contas verificadas encontrem e sigam seu perfil." checked={publicar} onChange={setPublicar}/>}
            </div>}
            </section>
          </fieldset>}
        </div>
      </form>}
    </dialog>,document.body)}
  </>
}

function SeletorPrivacidade({titulo,descricao,checked,onChange}:{titulo:string;descricao:string;checked:boolean;onChange:(v:boolean)=>void}) {
  return <label className="cf-privacidade-opcao">
    <span className="cf-privacidade-texto"><strong>{titulo}</strong><small>{descricao}</small></span>
    <span className="cf-switch"><input type="checkbox" role="switch" checked={checked} onChange={e=>onChange(e.target.checked)}/><span className="cf-switch-trilho" aria-hidden="true"/></span>
  </label>
}
