import { apiBaseUrl } from './apiBaseUrl'

export const env = {
  apiBaseUrl: apiBaseUrl(import.meta.env.VITE_API_BASE_URL),
  defaultLanguage: import.meta.env.VITE_DEFAULT_LANGUAGE === 'en' ? 'en' : 'km',
} as const
