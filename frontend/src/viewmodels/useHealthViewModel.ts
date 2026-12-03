import { useEffect, useState } from 'react'
import { getHealth } from '../services/healthService'
import type { Health } from '../services/healthService'

type State = 'loading' | 'success' | 'error'

export function useHealthViewModel() {
  const [health, setHealth] = useState<Health | null>(null)
  const [state, setState] = useState<State>('loading')
  const [version, setVersion] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    getHealth(controller.signal).then(
      (result) => {
        if (!controller.signal.aborted) {
          setHealth(result)
          setState('success')
        }
      },
      () => {
        if (!controller.signal.aborted) {
          setHealth(null)
          setState('error')
        }
      },
    )
    return () => controller.abort()
  }, [version])

  function refresh() {
    setState('loading')
    setVersion((previous) => previous + 1)
  }

  return { health, state, refresh }
}
