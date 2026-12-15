import { useCallback, useEffect, useState } from 'react'

export function useRefresh(intervalMs: number | null) {
  const [version, setVersion] = useState(0)
  const refresh = useCallback(() => setVersion((value) => value + 1), [])

  useEffect(() => {
    if (intervalMs === null) return
    window.addEventListener('focus', refresh)
    const timer = window.setInterval(refresh, intervalMs)
    return () => {
      window.removeEventListener('focus', refresh)
      window.clearInterval(timer)
    }
  }, [intervalMs, refresh])

  return { version, refresh }
}
