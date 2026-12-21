import MonogramaCelevari from './MonogramaCelevari'
import { useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'

const areas = [
  { nome: 'Formandos', descricao: 'Conheça os protagonistas dessa conquista.', rota: '/formandos', raio: 24, angulo: -50, duracao: 38 },
  { nome: 'Trajetória', descricao: 'Descubra a história que construímos juntos.', rota: '/turma', raio: 36, angulo: 140, duracao: 52 },
  { nome: 'Presentes', descricao: 'Faça parte dessa celebração.', rota: '/presentes', raio: 48, angulo: 35, duracao: 68 },
] as const

export default function CelevariUniverse() {
  const [selecionado, setSelecionado] = useState(0)
  const area = areas[selecionado]

  return (
    <div className="cv-universo mx-auto w-full max-w-[460px] min-w-0 text-center">
      <style>{`
        @keyframes celevari-orbit { to { transform: rotate(360deg); } }
        .celevari-orbit { animation: celevari-orbit var(--orbit-duration) linear infinite; }
        .celevari-universe:hover .celevari-orbit,
        .celevari-universe:focus-within .celevari-orbit { animation-play-state: paused; }
        @media (prefers-reduced-motion: reduce) { .celevari-orbit { animation: none; } }
      `}</style>
      <div className="celevari-universe relative mx-auto aspect-square w-full max-w-[420px]">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle,rgba(198,166,106,0.08),transparent_65%)]" />
        {areas.map((item, index) => (
          <div key={item.rota} className="pointer-events-none absolute inset-0">
            <div aria-hidden="true" className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border transition-colors duration-500 ${selecionado === index ? 'border-[#c6a66a]/50' : 'border-[#c6a66a]/20'}`} style={{ width: `${item.raio * 2}%`, height: `${item.raio * 2}%` }} />
            <div className="celevari-orbit absolute inset-0" style={{ '--orbit-duration': `${item.duracao}s` } as CSSProperties}>
              <button type="button" aria-label={`Selecionar ${item.nome}`} aria-pressed={selecionado === index} onClick={() => setSelecionado(index)} onFocus={() => setSelecionado(index)} className="pointer-events-auto absolute flex cursor-pointer group h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c6a66a]" style={{ left: `${50 + item.raio * Math.cos(item.angulo * Math.PI / 180)}%`, top: `${50 + item.raio * Math.sin(item.angulo * Math.PI / 180)}%` }}>
                <span className={`rounded-full bg-[#c6a66a] transition-[scale,box-shadow,opacity] duration-300 motion-safe:group-hover:scale-125 motion-safe:group-focus-visible:scale-125 motion-reduce:transition-none ${selecionado === index ? 'h-3 w-3 shadow-[0_0_18px_#c6a66a]' : 'h-2 w-2 opacity-85 shadow-[0_0_8px_#c6a66a]'}`} />
              </button>
            </div>
          </div>
        ))}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-serif text-3xl text-[#f5f1e9] sm:text-4xl"><span className="cv-marca"><MonogramaCelevari className="text-[#c6a66a]" /><span>Celevari<span className="text-[#c6a66a]">.</span></span></span></span>
          <span className="mt-2 text-[8px] uppercase tracking-[0.2em] text-[#c6a66a]">Celebre conquistas</span>
        </div>
      </div>
      <div className="mt-3 min-h-[76px]" aria-live="polite">
        <Link to={area.rota} className="font-serif text-2xl text-[#f5f1e9] transition-colors hover:text-[#c6a66a] hover:underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[#c6a66a]">{area.nome} <span aria-hidden="true" className="text-base text-[#c6a66a]">↗</span></Link>
        <p key={area.rota} className="cv-descricao mt-2 text-sm leading-6 text-white/65">{area.descricao}</p>
      </div>
      <div className="flex flex-wrap justify-center gap-x-5 gap-y-2">
        {areas.map((item, index) => (
          <button key={item.rota} type="button" aria-pressed={selecionado === index} onClick={() => setSelecionado(index)} className={`min-h-11 cursor-pointer border-b px-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-[#c6a66a] ${selecionado === index ? 'border-[#c6a66a] text-[#c6a66a]' : 'border-transparent text-white/75 hover:text-[#c6a66a]'}`}>{item.nome}</button>
        ))}
      </div>
    </div>
  )
}
