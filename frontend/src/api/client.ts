import { env } from '@/config/env'
import type { FormValues } from '@/types'

export const prefix = (id: number) => 'companies/' + id + '/'

type RequestBody = FormValues | { role: string; permissions: string[] }

export async function api<T>(path: string, body?: RequestBody, token?: string): Promise<T> {
  const response = await fetch(env.apiBaseUrl + '/' + path, {
    credentials: 'include',
    method: body ? 'POST' : 'GET',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'X-CSRF-TOKEN': token || '',
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  if (response.status === 419 || (response.status === 401 && path !== 'login')) location.reload()
  if (response.status >= 500) throw Error('Server error. Please try again.')
  const result = await response.json().catch(() => {
    throw Error('Server error. Please try again.')
  })
  if (!response.ok)
    throw Error(
      (Object.values(result.errors || {}).flat()[0] as string) || result.message,
    )
  return result
}
