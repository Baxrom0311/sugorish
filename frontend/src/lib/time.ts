import { useEffect, useState } from 'react'

/** Har soniyada yangilanadigan hozirgi vaqt (ms) */
export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(t)
  }, [intervalMs])
  return now
}

export function ago(ts: string | undefined | null, now: number): string {
  if (!ts) return '—'
  const s = Math.max(0, Math.round((now - new Date(ts).getTime()) / 1000))
  if (s < 5) return 'hozir'
  if (s < 60) return `${s} soniya oldin`
  if (s < 3600) return `${Math.floor(s / 60)} daqiqa oldin`
  if (s < 86400) return `${Math.floor(s / 3600)} soat oldin`
  return `${Math.floor(s / 86400)} kun oldin`
}
