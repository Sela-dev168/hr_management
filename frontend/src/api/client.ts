import { env } from '@/config/env'
import type { FormValues } from '@/types'

export const prefix = (id: number) => 'companies/' + id + '/'
export const photoUrl = (company: number, photo?: string | null) =>
  photo ? env.apiBaseUrl + '/' + prefix(company) + 'profile-photo/' + photo : undefined

type RequestBody = FormData | FormValues | {
  role: string
  permissions: string[]
  department_id?: number | null
  original_role?: string
}

export async function api<T>(path: string, body?: RequestBody, token?: string): Promise<T> {
  const response = await fetch(env.apiBaseUrl + '/' + path, {
    credentials: 'include',
    method: body ? 'POST' : 'GET',
    headers: {
      Accept: 'application/json',
      ...(body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      'X-CSRF-TOKEN': token || '',
    },
    body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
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
