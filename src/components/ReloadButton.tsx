'use client'

import { RotateCcw } from 'lucide-react'

export function ReloadButton({ label = 'Muat ulang' }: { label?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.location.reload()}
      className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
    >
      <RotateCcw className="h-4 w-4" /> {label}
    </button>
  )
}
