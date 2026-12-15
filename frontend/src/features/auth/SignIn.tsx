import { Eye, EyeOff } from 'lucide-react'
import { useState } from 'react'
import { api } from '@/api/client'
import { Brand } from '@/components/Brand'
import { Language } from '@/components/HeaderControls'
import { useText } from '@/i18n/useText'
import type { FormValues, Session } from '@/types'

type Props = {
  session?: Session
  loadingError: string
  update: (session: Session) => void
  toggle: () => void
}

export default function SignIn({ session, loadingError, update, toggle }: Props) {
  const params = new URLSearchParams(location.search)
  const t = useText()
  const [loginError, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const error = loadingError || loginError

  async function authenticate(path: 'login' | 'demo', values: FormValues) {
    if (!session) return
    setShowPassword(false)
    setBusy(true)
    setError('')
    try {
      update(await api<Session>(path, values, session.token))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="auth">
      <section>
        <div className="split">
          <Brand />
          <Language toggle={toggle} />
        </div>
        {session ? (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const values = Object.fromEntries(new FormData(e.currentTarget)) as FormValues
              void authenticate('login', values)
            }}
          >
            <h1>{t('Sign in')}</h1>
            <label>
              {t('Name')}
              <input
                name="name"
                autoComplete="name"
                required
                maxLength={100}
                placeholder={t('Your account name', 'ឈ្មោះគណនីរបស់អ្នក')}
              />
            </label>
            <label>
              {t('Email')}
              <input name="email" type="email" required autoComplete="username" placeholder="name@gmail.com" />
            </label>
            <div className="login-password">
              <label htmlFor="login-password">{t('Password')}</label>
              <div>
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  minLength={8}
                  required
                  autoComplete="current-password"
                  placeholder={t('Your password', 'ពាក្យសម្ងាត់របស់អ្នក')}
                />
                <button type="button" className="icon" onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? t('Hide password', 'លាក់ពាក្យសម្ងាត់') : t('Show password', 'បង្ហាញពាក្យសម្ងាត់')}>
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>
            <button className="primary" disabled={busy}>
              {t('Sign in')}
            </button>
            {session.demo && params.get('demo') === '1' && (
              <button
                type="button"
                className="secondary"
                disabled={busy}
                onClick={() => authenticate('demo', {})}
              >
                {t('Explore demo', 'សាកល្បងប្រព័ន្ធ')}
              </button>
            )}
          </form>
        ) : (
          !error && <p>{t('Loading…')}</p>
        )}
        {error && (
          <p className="error" role="alert">
            {t(error)}
          </p>
        )}
        {loginError === 'Check your name, email and password.' && (
          <small>{t(
            'Forgot your password? Ask your company owner or admin to reset it.',
            'ភ្លេចពាក្យសម្ងាត់? សូមទាក់ទងម្ចាស់ក្រុមហ៊ុន ឬ Admin ដើម្បីកំណត់ពាក្យសម្ងាត់ថ្មី។',
          )}</small>
        )}
      </section>
    </div>
  )
}
