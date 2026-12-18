import { ArrowRight, Bell, CalendarDays, CircleCheck, X } from 'lucide-react'
import { useContext, useEffect, useState } from 'react'
import { api, prefix } from '@/api/client'
import { Khmer, useText } from '@/i18n/useText'
import type { List, Overview, Row } from '@/types'
import { dateRangeWithYear } from '@/utils/format'
import { Avatar, Badge } from './ui'

export type NotificationProps = {
  companyId: number
  data: Overview
  review: (row: Row) => void
  viewRequests: (filter?: 'Pending') => void
}

type PanelProps = NotificationProps & { title: string; close: () => void }

export function NotificationPanel({ companyId, data, review, viewRequests, title, close }: PanelProps) {
  const t = useText()
  const kh = useContext(Khmer)
  const [pendingOnly, setPendingOnly] = useState(false)
  const [result, setResult] = useState<{ source: Overview; rows: Row[] | null }>()
  const recentPending = data.requests.filter((row) => row.status === 'Pending')
  // The dashboard preview can omit pending requests older than the latest five.
  const fetchPending = pendingOnly && recentPending.length < Math.min(5, data.pending)
  useEffect(() => {
    if (!fetchPending || result?.source === data) return
    let active = true
    api<List>(prefix(companyId) + 'leaves?status=Pending')
      .then(({ data: rows }) => {
        if (active) setResult({ source: data, rows: rows.slice(0, 5) })
      })
      .catch(() => {
        if (active) setResult({ source: data, rows: null })
      })
    return () => { active = false }
  }, [companyId, data, fetchPending, result])

  let rows: Row[] | null | undefined = pendingOnly ? recentPending : data.requests
  if (fetchPending) rows = result?.source === data ? result.rows : undefined

  return (
    <section id="notification-panel" className="notification-panel" aria-label={title}>
      <div className="split notification-heading">
        <h2>{title}</h2>
        <button className="icon" aria-label={t('Close', 'បិទ')} onClick={close}><X size={17} /></button>
      </div>
      <div className="notification-filters">
        <button aria-pressed={!pendingOnly} onClick={() => setPendingOnly(false)}>
          {t('All', 'ទាំងអស់')} <span>{data.request_total}</span>
        </button>
        <button aria-pressed={pendingOnly} onClick={() => setPendingOnly(true)}>
          {t('Pending')} <span>{data.pending}</span>
        </button>
      </div>
      {rows == null ? (
        <p className="empty" role="status">
          {rows === null ? t('Could not load requests.', 'មិនអាចទាញយកសំណើបានទេ។') : t('Loading…', 'កំពុងទាញយក…')}
        </p>
      ) : rows.length ? (
        <div className="notification-list" key={String(pendingOnly)}>
          {rows.map((row) => (
            <button key={row.id} className="notification-item" onClick={() => { close(); review(row) }}>
              <Avatar name={row.name} />
              <strong>{row.name}</strong>
              <Badge status={row.status} />
              <small>
                {t(row.type)}
                <span>
                  <CalendarDays size={13} />
                  {dateRangeWithYear(row.start, row.end, kh)}
                </span>
              </small>
            </button>
          ))}
        </div>
      ) : (
        <div className="notification-empty" role="status">
          <div className="notification-art" aria-hidden="true">
            <svg viewBox="0 0 152 78" fill="none">
              <ellipse cx="76" cy="41" rx="58" ry="34" fill="#f1f6ff" />
              <circle cx="76" cy="39" r="34" fill="#e1ecff" />
              <circle cx="124" cy="19" r="4" fill="#ffc665" />
              <circle cx="26" cy="55" r="3" fill="#22bfb0" />
              <path d="M28 13v12m-6-6h12m88 36v8m-4-4h8M6 37h25m90 3h24" stroke="#9cbdfc" strokeWidth="2" strokeLinecap="round" />
            </svg>
            {pendingOnly ? <CircleCheck size={32} /> : <Bell size={32} fill="white" />}
          </div>
          <strong>{pendingOnly ? t('No pending requests', 'គ្មានសំណើរង់ចាំ') : t('No notifications yet', 'មិនទាន់មានការជូនដំណឹង')}</strong>
          <small>{t('New leave requests will appear here.', 'សំណើសុំច្បាប់ថ្មីនឹងបង្ហាញនៅទីនេះ។')}</small>
        </div>
      )}
      <button className="link notification-all" onClick={() => { close(); viewRequests(pendingOnly ? 'Pending' : undefined) }}>
        {pendingOnly ? t('View all pending requests', 'មើលសំណើរង់ចាំទាំងអស់') : t('View all leave requests', 'មើលសំណើសុំច្បាប់ទាំងអស់')}
        <ArrowRight size={16} />
      </button>
    </section>
  )
}
