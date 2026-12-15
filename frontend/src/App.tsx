import { useEffect, useState } from 'react'
import { api } from '@/api/client'
import { env } from '@/config/env'
import SignIn from '@/features/auth/SignIn'
import { EmployeePortal } from '@/features/employee/EmployeePortal'
import { Khmer } from '@/i18n/useText'
import Workspace from '@/layouts/Workspace'
import type { Session } from '@/types'

let initial: Promise<Session> | undefined

export default function App() {
  const [kh, setKh] = useState(() => (localStorage.lang || env.defaultLanguage) !== 'en')
  const [session, setSession] = useState<Session>()
  const [error, setError] = useState('')

  useEffect(() => {
    document.documentElement.lang = kh ? 'km' : 'en'
    localStorage.lang = document.documentElement.lang
  }, [kh])

  useEffect(() => {
    initial ??= api<Session>('session')
    initial.then(setSession).catch((e) => setError(e.message))
  }, [])

  function update(next: Session) {
    window.scrollTo(0, 0)
    setSession(next)
    setError('')
  }

  const toggle = () => setKh(!kh)

  return (
    <Khmer.Provider value={kh}>
      {session?.employee ? (
        <EmployeePortal session={session} update={update} toggle={toggle} />
      ) : session?.user ? (
        <Workspace session={session} update={update} toggle={toggle} />
      ) : (
        <SignIn session={session} update={update} toggle={toggle} loadingError={error} />
      )}
    </Khmer.Provider>
  )
}
