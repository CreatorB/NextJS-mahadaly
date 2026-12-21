'use client'

import { useEffect } from 'react'

const KUNCI_SESI = 'mahadaly-build-cek'

export function BuildGuard({ buildId }: { buildId: string }) {
  useEffect(() => {
    if (!buildId || buildId === 'dev') return

    let sudahDicek = ''
    try {
      sudahDicek = sessionStorage.getItem(KUNCI_SESI) ?? ''
    } catch {
      return
    }
    if (sudahDicek === buildId) return

    let batal = false
    fetch('/api/build-id', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (batal) return
        const buildServer = typeof data?.buildId === 'string' ? data.buildId : ''
        try {
          sessionStorage.setItem(KUNCI_SESI, buildServer || buildId)
        } catch {
          return
        }
        if (buildServer && buildServer !== buildId) {
          window.location.reload()
        }
      })
      .catch(() => {})

    return () => {
      batal = true
    }
  }, [buildId])

  return <span hidden data-build-id={buildId} />
}
