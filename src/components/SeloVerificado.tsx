import { BadgeCheck,ShieldCheck } from 'lucide-react'
import type { NivelSelo } from '../hooks/useSelosVerificados'
import '../styles/selos-verificacao.css'
const rotulos:Record<NivelSelo,string>={
 bronze:'Verificado · Bronze — autenticação em duas etapas ativa',
 prata:'Verificado · Prata',
 ouro:'Verificado · Ouro',
 equipe:'Equipe oficial Celevari',
 moderador:'Moderador Celevari',
}
export default function SeloVerificado({nivel}:{nivel?:NivelSelo}){
 if(!nivel)return null
 const Icone=(nivel==='equipe'||nivel==='moderador')?ShieldCheck:BadgeCheck
 return <span className={'cv-selo cv-selo-'+nivel} role="img" tabIndex={0} aria-label={rotulos[nivel]} data-tooltip={rotulos[nivel]}><Icone size="1em" strokeWidth={2.5} aria-hidden="true"/></span>
}
