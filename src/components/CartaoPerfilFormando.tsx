import type { ReactNode } from 'react'
import { GraduationCap } from 'lucide-react'
import ImagemProtegida from './ImagemProtegida'
import { corPerfil, imagemPerfil, type FormandoBase, type Personalizacao } from '../lib/perfilFormando'
import '../styles/perfil-formando.css'

export default function CartaoPerfilFormando({ formando, perfil, compacto = false, acoes, previaAvatar, previaCapa, ocultarAvatar = false, ocultarCapa = false, detalhePrivado }: {
  formando: FormandoBase; perfil?: Personalizacao | null; compacto?: boolean; acoes?: ReactNode;
  previaAvatar?: string; previaCapa?: string; ocultarAvatar?: boolean; ocultarCapa?: boolean; detalhePrivado?: ReactNode
}) {
  const avatar = previaAvatar || (!ocultarAvatar ? imagemPerfil(perfil?.avatar_path, formando.id) : null) || formando.foto_url
  const capa = previaCapa || (!ocultarCapa ? imagemPerfil(perfil?.capa_path, formando.id) : null)
  const cor = corPerfil(perfil?.cor)
  const nome=perfil?.nome_exibicao ?? formando.nome
  return <article className={'cf-perfil' + (compacto ? ' cf-compacto' : '')}>
    <div className="cf-capa" style={{ background: 'linear-gradient(125deg, ' + cor + ', #40382f)' }}>
      {capa && <ImagemProtegida src={capa} alt="" loading={compacto ? 'lazy' : 'eager'} className="cf-capa-img" style={{ objectPosition: 'center ' + (perfil?.posicao_capa ?? 50) + '%' }} />}
    </div>
    <div className="cf-corpo">
      <div className="cf-topo">
        <div className="cf-avatar" style={{ backgroundColor: cor }}>
          {avatar ? <ImagemProtegida src={avatar} alt={'Foto de ' + nome} className="cf-avatar-img" loading={compacto ? 'lazy' : 'eager'} /> : <span aria-hidden="true">{nome.charAt(0)}</span>}
        </div>
        {acoes && <div className="cf-acoes">{acoes}</div>}
      </div>
      {compacto ? <h2 className="cf-nome">{nome}</h2> : <h1 className="cf-nome">{nome}</h1>}
      <p className="cf-curso"><GraduationCap size={17} aria-hidden="true" /> {formando.curso}</p>
      {!compacto && detalhePrivado && <div className="cf-detalhe-privado">{detalhePrivado}</div>}
      {!compacto && (perfil?.bio ?? formando.mensagem) && <p className="cf-bio">{perfil?.bio ?? formando.mensagem}</p>}
    </div>
  </article>
}
