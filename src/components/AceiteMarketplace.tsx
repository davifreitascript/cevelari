import { Link } from 'react-router-dom'
import { VERSAO_MARKETPLACE } from '../lib/mercadoPagoMarketplace'

export default function AceiteMarketplace({checked,onChange,disabled=false}:{checked:boolean;onChange:(checked:boolean)=>void;disabled?:boolean}){
 return <label className="flex items-start gap-3 text-sm leading-relaxed">
  <input type="checkbox" checked={checked} disabled={disabled} onChange={e=>onChange(e.target.checked)} className="mt-1 shrink-0"/>
  <span>Declaro ter 18 anos ou mais, aceito os <Link className="underline" to="/termos-de-uso?versao=1.6" target="_blank" rel="noopener noreferrer">Termos de Uso</Link> e estou ciente da <Link className="underline" to="/politica-de-privacidade?versao=1.6" target="_blank" rel="noopener noreferrer">Política de Privacidade</Link> (versão {VERSAO_MARKETPLACE}, homologação).</span>
 </label>
}
