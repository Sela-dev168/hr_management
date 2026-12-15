import { Check, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { api } from '@/api/client'
import { Badge } from '@/components/ui'
import { useText } from '@/i18n/useText'
import type { EmployeeProfile } from '@/types'

type Props = {
  notifications: EmployeeProfile['notifications']
  token: string
  update: (profile: EmployeeProfile) => void
  close: () => void
  viewRequests: () => void
}

export default function LeaveNotifications({
  notifications,
  token,
  update,
  close,
  viewRequests,
}: Props) {
  const t = useText()
  const dialog = useRef<HTMLDialogElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    dialog.current?.showModal()
  }, [])

  async function markRead(id: number) {
    setBusy(true)
    setError('')
    try {
      const result = await api<{ employee: EmployeeProfile }>(
        'employee/leaves/' + id + '/read',
        {},
        token,
      )
      update(result.employee)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <dialog
      ref={dialog}
      className="leave-history"
      onCancel={close}
      aria-labelledby="notifications-title"
    >
      <div className="split">
        <h2 id="notifications-title">{t('Notifications', 'ការជូនដំណឹង')}</h2>
        <button className="icon" onClick={close} aria-label={t('Close', 'បិទ')}>
          <X />
        </button>
      </div>
      {!notifications.length && (
        <p role="status">{t('No unread notifications.', 'គ្មានដំណឹងមិនទាន់អានទេ។')}</p>
      )}
      {notifications.map((item) => (
        <article key={item.id}>
          <div className="split">
            <strong>
              {t('Leave request', 'សំណើសុំច្បាប់')} · {t(item.type)}
            </strong>
            <Badge status={item.status} />
          </div>
          <p>
            {item.start}
            {item.end !== item.start && ' – ' + item.end}
          </p>
          <small>
            {t('Reviewed on', 'ពិនិត្យនៅថ្ងៃ')} {item.decided_at.slice(0, 16)}
          </small>
          <button className="link" disabled={busy} onClick={() => markRead(item.id)}>
            <Check size={16} />
            {t('Mark as read', 'សម្គាល់ថាបានអាន')}
          </button>
        </article>
      ))}
      {error && (
        <p role="alert" className="error">
          {t(error)}
        </p>
      )}
      <footer className="row">
        <button className="secondary" onClick={viewRequests}>
          {t('View leave requests', 'មើលសំណើសុំច្បាប់')}
        </button>
      </footer>
    </dialog>
  )
}
