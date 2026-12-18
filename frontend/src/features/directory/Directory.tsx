import {
  ChevronLeft,
  ChevronRight,
  Download,
  MapPin,
  RefreshCw,
  Search,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { api, prefix } from '@/api/client'
import { Badge, Empty, Person } from '@/components/ui'
import AttendanceDetails from '@/features/attendance/AttendanceDetails'
import { useRefresh } from '@/hooks/useRefresh'
import { useText } from '@/i18n/useText'
import type { Company, DialogState, List, Overview } from '@/types'
import { csv } from '@/utils/csv'
import { money } from '@/utils/format'

type Props = {
  section: 'employees' | 'attendance' | 'leaves' | 'payroll'
  company: Company
  data: Overview
  open: (d: DialogState) => void
  filter: string
  search: string
  reviewedLeave?: number
  day: string
  setDay: (v: string) => void
}
export default function Directory({
  section,
  company,
  data,
  open,
  filter,
  search,
  reviewedLeave,
  day,
  setDay,
}: Props) {
  const t = useText()
  const canViewLocations = data.actions.includes('locations')
  const canEditAttendance = data.actions.includes('attendance')
  const [q, setQ] = useState(search),
    [page, setPage] = useState(1),
    [dept, setDept] = useState(section === 'employees' ? filter : ''),
    [status, setStatus] = useState(section === 'leaves' ? filter : '')
  const [result, setResult] = useState<List>(),
    [error, setError] = useState(''),
    [exporting, setExporting] = useState(false)
  const today = data.days[13].day
  const [detail, setDetail] = useState<{ id: number; name: string }>()
  const { version, refresh } = useRefresh(section === 'attendance' ? 30_000 : null)
  const fields = {
    employees: ['Employee', 'Department', 'Email', 'Phone', 'Start date', 'Status'],
    attendance: ['Employee', 'Department', 'Session', 'Check in', 'Check out', 'Status'],
    leaves: ['Employee', 'Type', 'Dates', 'Reason', 'Status'],
    payroll: ['Employee', 'Base salary', 'Bonus', 'Deductions', 'Net pay', 'Status'],
  }
  const params = new URLSearchParams({ q, department: dept, status, day, month: day.slice(0, 7) })
  if (section === 'leaves' && reviewedLeave && !status && q === search) {
    params.set('reviewed', String(reviewedLeave))
  }
  const url = prefix(company.id) + section + '?' + params.toString()
  useEffect(() => {
    let active = true
    const timer = setTimeout(
      () =>
        api<List>(url + '&page=' + page)
          .then((r) => {
            if (active) {
              setResult(r)
              setError('')
            }
          })
          .catch((e) => {
            if (active) setError(e.message)
          }),
      180,
    )
    return () => {
      clearTimeout(timer)
      active = false
    }
  }, [url, page, data, version])
  const headers = fields[section].map((v) => t(v))
  const download = async () => {
    setExporting(true)
    try {
      const rows = [headers]
      for (let n = 1; n <= (result?.last_page ?? 1); n++) {
        const res = await api<List>(url + '&page=' + n)
        for (const r of res.data) {
          if (section === 'attendance') {
            rows.push([
              r.name,
              r.department,
              r.check_in ? String(r.number) : '',
              r.check_in || '',
              r.check_out || '',
              t(r.status),
            ])
            continue
          }
          rows.push(
            section === 'employees'
              ? [r.name, r.department, r.email, r.phone, r.joined, t(r.archived ? 'Archived' : 'Active')]
              : section === 'leaves'
                ? [r.name, t(r.type), r.start + ' - ' + r.end, r.reason, t(r.status)]
                : [
                    r.name,
                    String(r.base ?? r.salary),
                    String(r.bonus ?? ''),
                    String(r.deductions ?? ''),
                    String(r.net ?? ''),
                    t(r.status || 'Pending'),
                  ],
          )
        }
      }
      csv(rows, section + '-' + day)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setExporting(false)
    }
  }
  return (
    <section className="directory">
      {detail && (
        <AttendanceDetails
          path={prefix(company.id) + 'attendance/' + detail.id}
          name={detail.name}
          close={() => setDetail(undefined)}
        />
      )}
      <div className="filters">
        <div className="search">
          <Search size={17} />
          <input
            type="search"
            placeholder={t('Search employees…')}
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              setPage(1)
            }}
          />
        </div>
        {section === 'attendance' && (
          <input
            type="date"
            max={today}
            value={day}
            onChange={(e) => {
              setDay(e.target.value || today)
              setPage(1)
            }}
          />
        )}
        {section === 'payroll' && (
          <input
            type="month"
            value={day.slice(0, 7)}
            onChange={(e) => {
              setDay(e.target.value ? e.target.value + '-01' : today)
              setPage(1)
            }}
          />
        )}
        {section !== 'leaves' && (
          <select
            aria-label={t('Department')}
            disabled={data.department_id != null}
            value={data.department_id ?? dept}
            onChange={(e) => {
              setDept(e.target.value)
              setPage(1)
            }}
          >
            {data.department_id == null && <option value="">{t('All departments')}</option>}
            {data.departments.map((d) => (
              <option value={d.id} key={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        )}
        {(section === 'employees' || section === 'leaves') && (
          <select
            aria-label={t('Status')}
            value={status}
            onChange={(e) => {
              setStatus(e.target.value)
              setPage(1)
            }}
          >
            <option value="">{t(section === 'employees' ? 'Active' : 'All statuses')}</option>
            {(section === 'employees' ? ['Archived'] : ['Pending', 'Approved', 'Rejected']).map((s) => (
              <option key={s} value={s}>
                {t(s)}
              </option>
            ))}
          </select>
        )}
        {section === 'attendance' && (
          <button
            className="secondary"
            aria-label={t('Refresh', 'ផ្ទុកឡើងវិញ')}
            onClick={refresh}
          >
            <RefreshCw size={16} />
          </button>
        )}
        <button disabled={!result?.total || exporting} className="secondary" onClick={download}>
          <Download size={16} /> {exporting ? '…' : 'CSV'}
        </button>
      </div>
      {error ? (
        <p className="error">{error}</p>
      ) : !result ? (
        <p className="empty">{t('Loading…')}</p>
      ) : (
        <>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  {headers.map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                  <th />
                </tr>
              </thead>
              <tbody>
                {result.data.map((r) => (
                  <tr key={r.attendance_id ? 'attendance-' + r.attendance_id : r.id}>
                    <td>
                      <Person name={r.name} sub={r.position} />
                    </td>
                    {section === 'employees' ? (
                      <>
                        <td>{r.department}</td>
                        <td>{r.email}</td>
                        <td>{r.phone || '—'}</td>
                        <td>{r.joined}</td>
                        <td>
                          <Badge status={r.archived ? 'Archived' : 'Active'} />
                        </td>
                        <td>
                          {data.actions.includes('employee') && !r.archived && (
                            <button className="link" onClick={() => open({ kind: 'employee', row: r })}>
                              {t('Edit')}
                            </button>
                          )}
                        </td>
                      </>
                    ) : section === 'attendance' ? (
                      <>
                        <td>{r.department}</td>
                        <td>{r.check_in ? r.number : '—'}</td>
                        <td>{r.check_in || '—'}</td>
                        <td>{r.check_out || '—'}</td>
                        <td>
                          <Badge status={r.status} />
                        </td>
                        <td>
                          {(canEditAttendance || canViewLocations) && r.status !== 'On leave' && (
                            <div className="attendance-actions">
                              {canViewLocations && r.attendance_id && (
                                <button
                                  className="link"
                                  onClick={() => setDetail({ id: r.attendance_id!, name: r.name })}
                                >
                                  <MapPin size={15} />
                                  {t('View details')}
                                </button>
                              )}
                              {canEditAttendance && <button
                                className="link"
                                onClick={() => open({ kind: 'attendance', row: r })}
                              >
                                {t('Edit')}
                              </button>}
                            </div>
                          )}
                        </td>
                      </>
                    ) : section === 'leaves' ? (
                      <>
                        <td>{t(r.type)}</td>
                        <td>
                          {r.start} – {r.end}
                        </td>
                        <td className="reason">{r.reason || '—'}</td>
                        <td>
                          <Badge status={r.status} />
                        </td>
                        <td>
                          {r.status === 'Pending' && (
                            <div className="row">
                              {data.actions.includes('editLeave') && (
                                <button className="link" onClick={() => open({ kind: 'editLeave', row: r })}>
                                  {t('Edit')}
                                </button>
                              )}
                              {data.actions.includes('decision') && (
                                <button className="link" onClick={() => open({ kind: 'decision', row: r, search: q })}>
                                  {t('Review')}
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </>
                    ) : (
                      <>
                        <td>{money(r.base ?? r.salary)}</td>
                        {[r.bonus, r.deductions, r.net].map((n, i) => (
                          <td key={i}>{n == null ? '—' : money(n)}</td>
                        ))}
                        <td>
                          <Badge status={r.status || 'Pending'} />
                        </td>
                        <td>
                          {data.actions.includes('payroll') && !r.status && (
                            <button className="link" onClick={() => open({ kind: 'payroll', row: r })}>
                              {t('Record pay')}
                            </button>
                          )}
                        </td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!result.total && <Empty />}
          <div className="pager">
            <span>
              {result.total} {t('records', 'កំណត់ត្រា')}
            </span>
            <button
              className="icon"
              aria-label="Previous"
              disabled={page === 1}
              onClick={() => setPage(page - 1)}
            >
              <ChevronLeft />
            </button>
            {page} / {result.last_page}
            <button
              className="icon"
              aria-label="Next"
              disabled={page >= result.last_page}
              onClick={() => setPage(page + 1)}
            >
              <ChevronRight />
            </button>
          </div>
        </>
      )}
    </section>
  )
}
