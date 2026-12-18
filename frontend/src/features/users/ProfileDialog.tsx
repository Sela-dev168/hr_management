import { X } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { api, photoUrl, prefix } from '@/api/client'
import ProfilePhotoPicker, { type PhotoSelection } from '@/features/users/ProfilePhotoPicker'
import { useText } from '@/i18n/useText'
import type { Session } from '@/types'

type User = NonNullable<Session['user']>
type Props = {
  user: User
  companyId: number
  token: string
  close: () => void
  saved: (user: User) => void
}

export default function ProfileDialog({ user, companyId, token, close, saved }: Props) {
  const t = useText()
  const dialog = useRef<HTMLDialogElement>(null)
  const [name, setName] = useState(user.name)
  const [upload, setUpload] = useState<PhotoSelection>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const changed = name.trim() !== user.name || upload !== undefined

  useEffect(() => { dialog.current?.showModal() }, [])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy || !name.trim() || !changed) return
    const body = new FormData()
    body.set('name', name.trim())
    if (upload) body.set('photo', upload.file)
    if (upload === null) body.set('remove_photo', '1')
    setBusy(true)
    setError('')
    try {
      saved(await api<User>(prefix(companyId) + 'profile', body, token))
    } catch (e) {
      setError(t((e as Error).message))
      setBusy(false)
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby="profile-title" onCancel={(e) => busy ? e.preventDefault() : close()}>
      <form onSubmit={submit}>
        <div className="split">
          <h2 id="profile-title">{t('Edit profile', 'កែប្រវត្តិរូប')}</h2>
          <button type="button" className="icon" aria-label={t('Close', 'បិទ')} disabled={busy} onClick={close}><X /></button>
        </div>
        <div className="formgrid">
          <ProfilePhotoPicker name={name.trim() || user.name} current={photoUrl(companyId, user.profile_photo)}
            value={upload} busy={busy} onChange={setUpload} onError={setError} />
          <label className="wide">
            {t('Name')}
            <input required maxLength={100} value={name} disabled={busy} onChange={(e) => setName(e.target.value)} />
            <small>{t('Use this name next time you sign in.', 'សូមប្រើឈ្មោះនេះពេលចូលគណនីលើកក្រោយ។')}</small>
          </label>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <footer className="row">
          <button type="button" className="secondary" disabled={busy} onClick={close}>{t('Cancel')}</button>
          <button className="primary" disabled={busy || !changed || !name.trim()}>{busy ? '…' : t('Save')}</button>
        </footer>
      </form>
    </dialog>
  )
}
