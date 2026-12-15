export function apiBaseUrl(value?: string) {
  const base = (value?.trim() || '/api').replace(/\/+$/, '')
  if (!/^(?:\/(?!\/)|https?:\/\/)[^?#\s\\]+$/.test(base)) {
    throw new Error('VITE_API_BASE_URL must be a path like /api or an HTTP(S) URL.')
  }
  return base
}
