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
  const error = loadingError || loginError

  async function authenticate(path: 'login' | 'demo', values: FormValues) {
    if (!session) return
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
            <label>
              {t('Password')}
              <input
                name="password"
                type="password"
                required
                autoComplete="current-password"
                placeholder={t('Your password', 'ពាក្យសម្ងាត់របស់អ្នក')}
              />
            </label>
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
      </section>
    </div>
  )
}
