import { useId } from 'react'
import { VERSAO_LEGAL } from '../lib/legal'

type Props = {
  checked: boolean
  onChange: (value: boolean) => void
  disabled?: boolean
  escuro?: boolean
}
export default function AceiteLegal({ checked, onChange, disabled, escuro }: Props) {
  const id = useId()
  const link = escuro ? 'text-[#d7ba85] underline' : 'text-[#795e2e] underline'
  return (
    <div className={`rounded-lg border p-4 text-sm ${escuro ? 'border-white/15 text-gray-300' : 'border-[#e2dbcf] text-[#686157]'}`}>
      <div className="flex items-start gap-3">
        <input id={id} type="checkbox" required checked={checked} disabled={disabled}
          onChange={e => onChange(e.target.checked)} className="mt-1 accent-[#a1844f]" />
        <label htmlFor={id} className="leading-6">
          Declaro ter 18 anos ou mais, aceito os Termos de Uso e declaro ciência da Política de Privacidade.
        </label>
      </div>
      <p className="mt-2 text-xs leading-5">
        <a className={link} href="/termos-de-uso" target="_blank" rel="noopener noreferrer">Termos de Uso</a>
        {' · '}
        <a className={link} href="/politica-de-privacidade" target="_blank" rel="noopener noreferrer">Política de Privacidade</a>
        {' · Versão '}{VERSAO_LEGAL}
      </p>
    </div>
  )
}
