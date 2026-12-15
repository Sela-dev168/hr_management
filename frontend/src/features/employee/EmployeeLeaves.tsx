import { CalendarPlus, CheckCircle2, ChevronLeft, ChevronRight, History, Send } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { api } from '@/api/client'
import { Badge } from '@/components/ui'
import LeaveFields from '@/features/leaves/LeaveFields'
import { useText } from '@/i18n/useText'
import type { EmployeeProfile, FormValues, List } from '@/types'

type Leave = {
  id: number
  type: string
  start: string
  end: string
  reason: string | null
  status: string
}

type Props = {
  profile: EmployeeProfile
  token: string
  busy: boolean
  setBusy: (busy: boolean) => void
}

export default function EmployeeLeaves({ profile, token, busy, setBusy }: Props) {
  const t = useText()
  const [page, setPage] = useState(1)
  const [requests, setRequests] = useState<List<Leave>>()
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    let active = true
    api<List<Leave>>('employee/leaves?page=' + page)
      .then((result) => {
        if (active) {
          setRequests(result)
          setLoadError('')
        }
      })
      .catch((e) => {
        if (active) setLoadError(e.message)
      })
    return () => {
      active = false
    }
  }, [page, profile.now, revision])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget)) as FormValues
    setBusy(true)
    setSubmitted(false)
    setError('')
    try {
      await api('employee/leaves', values, token)
      setPage(1)
      setRevision((n) => n + 1)
      setSubmitted(true)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <section>
        <h2 className="row">
          <CalendarPlus size={19} />
          {t('New request')}
        </h2>
        {profile.demo && (
          <p className="notice">
            {t('Shared demo · Use sample data only', 'គណនីសាកល្បងរួម · សូមប្រើតែទិន្នន័យគំរូ')}
          </p>
        )}
        <form
          key={revision}
          onSubmit={submit}
          onChange={() => {
            setError('')
            setSubmitted(false)
          }}
        >
          <fieldset className="formgrid leave-fields" disabled={busy}>
            <LeaveFields today={profile.day} joined={profile.joined} />
          </fieldset>
          {error && (
            <p role="alert" className="error">
              {t(error)}
            </p>
          )}
          <button type="submit" className="primary" disabled={busy}>
            <Send size={16} />
            {t('Send request', 'ផ្ញើសំណើ')}
          </button>
          {submitted && (
            <p role="status" className="row positive">
              <CheckCircle2 size={17} />
              {t('Request sent for review.', 'បានផ្ញើសំណើដើម្បីពិនិត្យ។')}
            </p>
          )}
        </form>
      </section>
      <section className="leave-history">
        <h2 className="row">
          <History size={18} />
          {t('My leave requests', 'ប្រវត្តិសំណើសុំច្បាប់របស់ខ្ញុំ')}
        </h2>
        {loadError ? (
          <p role="alert" className="error">
            {t(loadError)}
          </p>
        ) : requests?.current_page !== page ? (
          <p>{t('Loading…')}</p>
        ) : (
          <>
            {!requests.total && <p>{t('No leave requests yet.', 'មិនទាន់មានសំណើសុំច្បាប់ទេ។')}</p>}
            {requests.data.map((leave) => (
              <article key={leave.id}>
                <div className="split">
                  <strong>{t(leave.type)}</strong>
                  <Badge status={leave.status} />
                </div>
                <small>
                  {leave.start}
                  {leave.end !== leave.start && ' – ' + leave.end}
                </small>
                {leave.reason && <p>{leave.reason}</p>}
              </article>
            ))}
            {requests.last_page > 1 && (
              <div className="pager">
                <span>
                  {requests.total} {t('records', 'កំណត់ត្រា')}
                </span>
                <button
                  className="icon"
                  aria-label={t('Previous', 'មុន')}
                  disabled={page === 1}
                  onClick={() => setPage(page - 1)}
                >
                  <ChevronLeft />
                </button>
                {page} / {requests.last_page}
                <button
                  className="icon"
                  aria-label={t('Next', 'បន្ទាប់')}
                  disabled={page >= requests.last_page}
                  onClick={() => setPage(page + 1)}
                >
                  <ChevronRight />
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </>
  )
}
