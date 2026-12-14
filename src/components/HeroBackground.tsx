
import { useId } from 'react'

export default function HeroBackground() {
  const id = useId()
  const dourado = `${id}-dourado`
  const luz = `${id}-luz`

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      <style>{`
        @keyframes celevari-hero-wave {
          0%, 100% {
            transform: translate(0, 0) rotate(-3deg);
          }
          50% {
            transform: translate(-24px, 16px) rotate(2deg);
          }
        }

        @keyframes celevari-hero-glow {
          0%, 100% { opacity: 0.6; }
          50% { opacity: 1; }
        }
      `}</style>

      {/* Fundo principal */}
      <div className="absolute inset-0 bg-gradient-to-br from-[#171614] via-[#201c17] to-[#30271b]" />

      {/* Iluminação ambiente */}
      <div
        className="absolute -right-32 top-1/2 h-[700px] w-[700px] -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(197,164,109,0.18),transparent_65%)] motion-safe:animate-[celevari-hero-glow_10s_ease-in-out_infinite]"
      />

      {/* Ondas cinematográficas */}
      <svg
        viewBox="0 0 1000 900"
        preserveAspectRatio="xMidYMid slice"
        className="absolute -right-1/3 top-0 h-full w-full opacity-50 sm:-right-20 sm:opacity-80 lg:right-0 lg:w-[70%]"
      >
        <defs>
          <linearGradient
            id={dourado}
            x1="0%"
            y1="100%"
            x2="100%"
            y2="0%"
          >
            <stop offset="0%" stopColor="#49371f" />
            <stop offset="35%" stopColor="#c5a46d" />
            <stop offset="53%" stopColor="#f1d9a1" />
            <stop offset="70%" stopColor="#8b6c3e" />
            <stop offset="100%" stopColor="#30271a" />
          </linearGradient>

          <radialGradient id={luz}>
            <stop
              offset="0%"
              stopColor="#c5a46d"
              stopOpacity="0.18"
            />
            <stop
              offset="100%"
              stopColor="#c5a46d"
              stopOpacity="0"
            />
          </radialGradient>
        </defs>

        <ellipse
          cx="750"
          cy="450"
          rx="450"
          ry="420"
          fill={`url(#${luz})`}
        />

        <g className="origin-center motion-safe:animate-[celevari-hero-wave_14s_ease-in-out_infinite]">

          <path
            d="M-80 1000 C850 650 100 250 1100 -100 L1100 80 C300 330 950 700 100 1000 Z"
            fill={`url(#${dourado})`}
            opacity="0.25"
          />

          <path
            d="M120 1000 C1000 600 200 300 1100 0 L1100 160 C450 380 1100 750 300 1000 Z"
            fill={`url(#${dourado})`}
            opacity="0.35"
          />

          {Array.from({ length: 18 }, (_, i) => (
            <path
              key={i}
              d={`
                M ${-80 + i * 24} 1000
                C ${850 + i * 12} 650,
                  ${100 + i * 20} 250,
                  1100 ${-100 + i * 18}
              `}
              fill="none"
              stroke={`url(#${dourado})`}
              strokeWidth={i % 5 === 0 ? 1.6 : 0.7}
              opacity={i % 5 === 0 ? 0.65 : 0.22}
            />
          ))}

        </g>
      </svg>

      {/* Proteção da legibilidade dos textos */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#171614] via-[#171614]/85 to-transparent" />

      {/* Profundidade nas extremidades */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#171614] via-transparent to-[#171614]/40" />
    </div>
  )
}