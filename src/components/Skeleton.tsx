
interface SkeletonProps {
  className?: string
}

export default function Skeleton({
  className = '',
}: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={`celevari-motion-skeleton rounded-sm bg-[#ded6c8] ${className}`}
    />
  )
}
