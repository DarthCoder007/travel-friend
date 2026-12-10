export function CardSkeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-3xl bg-white shadow-sm ring-1 ring-ocean-100 ${className}`} />;
}
