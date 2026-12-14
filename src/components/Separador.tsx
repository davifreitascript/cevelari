
interface SeparadorProps {
  className?: string
}

export default function Separador({
  className = '',
}: SeparadorProps) {
  return (
    <div
      aria-hidden="true"
      className={`mx-auto flex w-full max-w-[240px] items-center justify-center gap-4 ${className}`}
    >
      <span className="h-px flex-1 bg-[#c5a46d]/70" />

      <span className="h-2.5 w-2.5 shrink-0 rotate-45 bg-[#c5a46d]" />

      <span className="h-px flex-1 bg-[#c5a46d]/70" />
    </div>
  )
}