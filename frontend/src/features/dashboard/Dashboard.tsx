import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CalendarOff,
  ChevronDown,
  UserCheck,
  UserMinus,
  Users,
} from 'lucide-react'
import { useContext, useState } from 'react'
import { Badge, Empty, Person } from '@/components/ui'
import { colors } from '@/config/chartColors'
import { Khmer, useText } from '@/i18n/useText'
import type { Day, Overview, Section, Row } from '@/types'
import { date, weekday } from '@/utils/format'

function Spark({ points, color }: { points: number[]; color: string }) {
  const min = Math.min(...points),
    range = Math.max(1, Math.max(...points) - min)
  const y = (v: number) => 33 - ((v - min) * 26) / range
  const d = points.reduce(
    (path, v, i) =>
      i === 0
        ? 'M0 ' + y(v)
        : path +
          ' C' +
          (i * 8 - 4) +
          ' ' +
          y(points[i - 1]) +
          ' ' +
          (i * 8 - 4) +
          ' ' +
          y(v) +
          ' ' +
          i * 8 +
          ' ' +
          y(v),
    '',
  )
  return (
    <svg className="spark" viewBox="0 0 104 44" aria-hidden="true">
      <defs>
        <linearGradient id={'g' + color.slice(1)} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor={color} stopOpacity=".22" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={d + ' V44 H0 Z'} fill={'url(#g' + color.slice(1) + ')'} />
      <path d={d} fill="none" stroke={color} strokeWidth="2.3" strokeLinecap="round" />
    </svg>
  )
}
function Stats({ days }: { days: Day[] }) {
  const t = useText()
  const items = [
    ['total', t('Total employees', 'បុគ្គលិកសរុប'), Users, '#3568f6'],
    ['present', t('Present today', 'វត្តមានថ្ងៃនេះ'), UserCheck, '#0ab695'],
    ['leave', t('On leave'), CalendarOff, '#f59b21'],
    ['absent', t('Absent today', 'អវត្តមានថ្ងៃនេះ'), UserMinus, '#ef6078'],
  ] as const
  return (
    <div className="stats">
      {items.map(([key, label, Icon, color]) => {
        const value = days[13][key],
          delta = value - days[6][key],
          good = ['total', 'present'].includes(key) ? delta > 0 : delta < 0
        return (
          <section key={key} className="stat">
            <div className="row">
              <span className="symbol" style={{ background: color + '17', color }}>
                <Icon size={20} />
              </span>
              {label}
            </div>
            <div className="split">
              <b>{value}</b>
              <Spark color={color} points={days.map((d) => d[key])} />
            </div>
            <small>
              <span className={delta ? (good ? 'positive' : 'negative') : ''}>
                {delta > 0 ? <ArrowUpRight /> : delta < 0 ? <ArrowDownRight /> : null}
                {Math.abs(delta)}
              </span>{' '}
              {t('vs last week', 'ធៀបនឹងសប្ដាហ៍មុន')}
            </small>
          </section>
        )
      })}
    </div>
  )
}
function Attendance({ days }: { days: Day[] }) {
  const t = useText(),
    kh = useContext(Khmer)
  const [week, setWeek] = useState('7')
  const series = week === '7' ? days.slice(7) : days.slice(0, 7)
  const max = Math.max(
    5,
    Math.ceil(Math.max(...series.map((d) => d.present + d.leave + d.absent)) / 25) * 25,
  )
  const keys = ['present', 'leave', 'absent'] as const
  const labels = [t('Present'), t('On leave'), t('Absent')]
  const shades = [colors[0], colors[3], '#f77b91']
  return (
    <section className="attendance">
      <div className="split">
        <h2>{t('Attendance overview', 'ទិដ្ឋភាពវត្តមាន')}</h2>
        <div className="select">
          <select value={week} onChange={(e) => setWeek(e.target.value)} aria-label="Week">
            <option value="7">{t('Last 7 days', '៧ ថ្ងៃចុងក្រោយ')}</option>
            <option value="14">{t('Previous 7 days', '៧ ថ្ងៃមុន')}</option>
          </select>
          <ChevronDown size={14} />
        </div>
      </div>
      <div className="legend">
        {keys.map((key, i) => (
          <span key={key}>
            <i style={{ background: shades[i] }} />
            {labels[i]}
          </span>
        ))}
      </div>
      <div className="plot">
        {[0, 1, 2, 3, 4, 5].map((n) => (
          <div key={n} className="gridline" style={{ bottom: n * 20 + '%' }}>
            <span>{(max * n) / 5}</span>
          </div>
        ))}
        {series.map((day) => (
          <div className="bar" key={day.day} tabIndex={0}>
            <div
              className="barfill"
              style={{ height: ((day.present + day.leave + day.absent) / max) * 100 + '%' }}
            >
              {keys.map((k, i) => (
                <div key={k} style={{ flex: day[k], background: shades[i] }} />
              ))}
            </div>
            <span>{weekday(day.day, kh)}</span>
            <div className="tip">
              <strong>{date(day.day, false, kh)}</strong>
              {keys.map((k, i) => (
                <div key={k}>
                  {labels[i]} · {day[k]}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
export default function Dashboard({
  data,
  go,
  review,
}: {
  data: Overview
  go: (page: Section, filter?: string) => void
  review: (r: Row) => void
}) {
  const t = useText(),
    kh = useContext(Khmer)
  const groups = data.departments.filter((d) => d.count)
  const total = groups.reduce((s, g) => s + g.count, 0)
  const parts =
    groups.length > 6
      ? [
          ...groups.slice(0, 5),
          { id: 0, name: t('Other', 'ផ្សេងៗ'), count: groups.slice(5).reduce((s, g) => s + g.count, 0) },
        ]
      : groups
  const view = (page: Section, filter?: string) => (
    <button className="link" onClick={() => go(page, filter)}>
      {t('View all')} <ArrowRight size={15} />
    </button>
  )
  return (
    <>
      <Stats days={data.days} />
      <div className="panels">
        <Attendance days={data.days} />
        <section>
          <div className="split">
            <h2>{t('By department', 'បុគ្គលិកតាមផ្នែក')}</h2>
            {view('departments')}
          </div>
          <div className="breakdown">
            <div className="donut">
              <svg viewBox="0 0 120 120">
                <circle cx="60" cy="60" r="49" stroke="#f2f5f9" strokeWidth="17" fill="none" />
                {parts.map((d, i) => {
                  const pct = (d.count / total) * 100,
                    offset = (parts.slice(0, i).reduce((s, g) => s + g.count, 0) / total) * 100
                  return (
                    <circle
                      key={d.id}
                      cx="60"
                      cy="60"
                      r="49"
                      pathLength="100"
                      stroke={colors[i]}
                      strokeWidth="17"
                      fill="none"
                      strokeDasharray={Math.max(pct * 0.8, pct - (parts.length > 1 ? 0.65 : 0)) + ' 100'}
                      strokeDashoffset={-offset}
                      transform="rotate(-90 60 60)"
                    >
                      <title>
                        {d.name} · {d.count}
                      </title>
                    </circle>
                  )
                })}
              </svg>
              <div>
                <b>{total}</b>
                <small>{t('Employees')}</small>
              </div>
            </div>
            <div className="deptlist">
              {parts.map((d, i) => (
                <button key={d.id} onClick={() => go(d.id && data.actions.includes('view:employees') ? 'employees' : 'departments', String(d.id))}>
                  <i style={{ background: colors[i] }} />
                  <span>{d.name}</span>
                  <strong>{d.count}</strong>
                </button>
              ))}
            </div>
          </div>
        </section>
        {data.actions.includes('view:leaves') && <section className="list leave-list">
          <div className="split">
            <h2>
              {t('Leave requests')} <em>{data.request_total}</em>
            </h2>
            {view('leaves')}
          </div>
          {data.requests.length === 0 && <Empty />}
          {data.requests.map((r) => (
            <button key={r.id} className="listrow" onClick={() => review(r)}>
              <Person name={r.name} sub={t(r.type)} />
              <small>
                {date(r.start, false, kh)}
                {r.end !== r.start && ' – ' + date(r.end, false, kh)}
              </small>
              <Badge status={r.status} />
            </button>
          ))}
        </section>}
        {data.actions.includes('view:employees') && <section className="list">
          <div className="split">
            <h2>{t('Recent hires', 'បុគ្គលិកថ្មី')}</h2>
            {view('employees')}
          </div>
          {data.recent.length === 0 && <Empty />}
          {data.recent.map((r) => (
            <div key={r.id} className="listrow">
              <Person name={r.name} sub={r.position} />
              <small>{date(r.joined, false, kh)}</small>
            </div>
          ))}
        </section>}
      </div>
    </>
  )
}
