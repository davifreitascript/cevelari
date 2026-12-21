/** Símbolo aprovado da Celevari; a tipografia permanece no texto da marca. */
export default function MonogramaCelevari({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="24 18 60 64" className={`cv-monograma ${className}`} fill="none">
      <path d="M72 30 A25 25 0 1 0 72 70 M68 38 A15 15 0 1 0 68 62" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
