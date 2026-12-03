export type Health = {
  status: 'ok' | 'error'
  database: 'ok' | 'error'
}

export async function getHealth(signal?: AbortSignal): Promise<Health> {
  const response = await fetch('/api/health', { signal, cache: 'no-store' })
  if (!response.ok && response.status !== 503) throw new Error('Health request failed')
  const data: unknown = await response.json()
  if (
    typeof data !== 'object' || data === null ||
    !('status' in data) || (data.status !== 'ok' && data.status !== 'error') ||
    !('database' in data) || (data.database !== 'ok' && data.database !== 'error')
  ) {
    throw new Error('Invalid health response')
  }
  return { status: data.status, database: data.database }
}
