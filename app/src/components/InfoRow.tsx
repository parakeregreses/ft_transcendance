import type { ReactNode } from 'react'

export default function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    // minmax(0,1fr) : la colonne des valeurs peut rétrécir (1fr seul ne descend pas sous le plus long mot)
    // wrap-anywhere : un mot très long (ex. bio sans espace) est coupé au lieu de déborder
    <div className="grid gap-0 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-3">
      <dt className="font-bold">{label}</dt>
      <dd className="min-w-0 wrap-anywhere">{children}</dd>
    </div>
  )
}