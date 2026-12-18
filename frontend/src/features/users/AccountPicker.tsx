import { useEffect, useState } from 'react'
import { api, prefix } from '@/api/client'
import { useText } from '@/i18n/useText'
import type { Overview } from '@/types'

export type Account = { name: string; email: string; role?: string; department_id?: number | null }

export default function AccountPicker({ company, data, selected, busy, choose }: {
  company: number
  data: Overview
  selected?: Account
  busy: boolean
  choose: (account: Account) => void
}) {
  const t = useText()
  const [available, setAvailable] = useState<Account[]>()
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    api<Account[]>(prefix(company) + 'available-accounts')
      .then((accounts) => { if (active) setAvailable(accounts) })
      .catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [company, attempt])

  if (failed) return (
    <p className="wide error" role="alert">
      {t('Unable to load accounts.', 'មិនអាចផ្ទុកបញ្ជីគណនីបានទេ។')}{' '}
      <button type="button" className="link" onClick={() => {
        setFailed(false)
        setAttempt(attempt + 1)
      }}>{t('Retry', 'សាកម្ដងទៀត')}</button>
    </p>
  )
  if (!available) return <p className="wide" role="status">{t('Loading…')}</p>
  const members = data.members.filter((m) => data.assignable_roles.includes(m.role))
  const assigned = new Set(data.members.map((m) => m.email))
  const unassigned = available.filter((a) => !assigned.has(a.email))
  const accounts = [...unassigned, ...members]
  if (!accounts.length) return (
    <p className="wide" role="status">
      {t('No management accounts available. Employee logins are separate.',
        'គ្មានគណនីគ្រប់គ្រងដែលអាចជ្រើសបានទេ។ គណនីបុគ្គលិកប្រើដាច់ដោយឡែក។')}
    </p>
  )
  const options = (items: Account[]) => items.map((a) => (
    <option value={a.email} key={a.email}>{a.email} · {a.name}</option>
  ))
  return (
    <label className="wide">
      Gmail
      <select name="email" required disabled={busy} value={selected?.email ?? ''} onChange={(event) => {
        const account = accounts.find((a) => a.email === event.target.value)
        if (account) choose(account)
      }}>
        <option value="" disabled>{t('Select an account', 'ជ្រើសរើសគណនី')}</option>
        {unassigned.length > 0 && (
          <optgroup label={t('Grant access')}>{options(unassigned)}</optgroup>
        )}
        {members.length > 0 && (
          <optgroup label={t('Edit access')}>{options(members)}</optgroup>
        )}
      </select>
    </label>
  )
}
