import type { SVGProps } from 'react'

// Monograma exclusivo da Celevari AI: dois arcos de descoberta e um núcleo.
export default function CelevariAIIcon({size=24, ...props}: SVGProps<SVGSVGElement> & {size?:number|string}){
 return <svg viewBox="0 0 32 32" width={size} height={size} fill="none" aria-hidden="true" focusable="false" {...props}>
  <path d="M24.1 6.8A12 12 0 1 0 24.1 25.2" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round"/>
  <path d="M18.8 11a5.7 5.7 0 1 0 0 10" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"/>
  <path d="M26 10.8c.6 3.1 2.1 4.6 5 5.2-2.9.6-4.4 2.1-5 5.2-.6-3.1-2.1-4.6-5-5.2 2.9-.6 4.4-2.1 5-5.2Z" fill="currentColor"/>
 </svg>
}
