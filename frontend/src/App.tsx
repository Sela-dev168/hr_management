import { useContext, useEffect, useRef, useState } from 'react'
import {
  Bell,
  CalendarDays,
  CalendarRange,
  ChartNoAxesCombined,
  Check,
  CircleDollarSign,
  Clock3,
  LayoutDashboard,
  Menu,
  Network,
  Plus,
  Search,
  Settings,
  UserCog,
  Users,
  X,
} from 'lucide-react'
import {
  api,
  date,
  Khmer,
  prefix,
  useText,
  type DialogState,
  type FormValues,
  type Overview,
  type Section,
  type Session,
} from './data'
import { AccountMenu, Brand, Language } from './Common'
import Dashboard from './Dashboard'
import Directory from './Directory'
import SettingsPage from './Settings'
import Modal from './Modal'
import { EmployeePortal } from './EmployeePortal'
import './App.css'
import './employee.css'

const pages = {
  dashboard: ['Dashboard', LayoutDashboard],
  employees: ['Employees', Users],
  departments: ['Departments', Network],
  attendance: ['Attendance', Clock3],
  leaves: ['Leave requests', CalendarRange],
  payroll: ['Payroll', CircleDollarSign],
  users: ['User Management', UserCog],
  reports: ['Reports', ChartNoAxesCombined],
  settings: ['Settings', Settings],
} as const

function LocalTime() {
  const [now, setNow] = useState(new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 15000)
    return () => clearInterval(id)
  }, [])
  return (
    <div className="clock">
      <small>Phnom Penh · GMT+7</small>
      <strong>
        {now.toLocaleTimeString('en-US', {
          timeZone: 'Asia/Phnom_Penh',
          hour: '2-digit',
          minute: '2-digit',
        })}
      </strong>
      <svg viewBox="0 0 200 86" preserveAspectRatio="none" aria-hidden="true">
        <circle cx="147" cy="31" r="16" fill="#ffcf78" />
        <path d="M0 43L36 23 54 35 86 14 124 43 164 23 200 42V86H0" fill="#c5dbff" />
        <path d="M0 27L36 52 80 31 123 54 167 34 200 26V86H0" fill="#92bafb" />
        <path d="M0 48Q28 29 74 54T200 40V86H0" fill="#558bef" />
        <path d="M0 57Q62 81 113 67T200 56V86H0" fill="#3161c7" />
        <path d="M0 60Q69 55 129 86H0" fill="#214aab" />
        {[5, 17, 32, 49, 65, 155, 168, 182, 194].map((x, i) => (
          <path
            key={x}
            transform={
              'translate(' + x + ' ' + (i > 4 ? 58 : 66) + ') scale(' + (0.5 + Math.cos(i) * 0.21) + ')'
            }
            d="M0 -62L-9 -40H-5L-13 -24H-7L-16 -5H-2V3H2V-5H16L7 -24H13L5 -40H9Z"
            fill={i > 4 ? '#3161c7' : '#214aab'}
          />
        ))}
        <path
          d="M97 5q3 0 5 3q2 -3 5 -3M112 14q2 0 4 2q2 -2 4 -2"
          stroke="#587cb9"
          strokeWidth="1.2"
          fill="none"
        />
      </svg>
    </div>
  )
}
type ShellProps = {
  session: Session
  update: (s: Session) => void
  toggle: () => void
}
function Workspace({ session, update, toggle }: ShellProps) {
  const t = useText(),
    kh = useContext(Khmer)
  const company = session.companies[0]
  const [selectedSection, setSection] = useState<Section>('dashboard'),
    [filter, setFilter] = useState(''),
    [query, setQuery] = useState(''),
    [search, setSearch] = useState(''),
    [reviewedLeave, setReviewedLeave] = useState<number>(),
    [sequence, setSequence] = useState(0)
  const [mobile, setMobile] = useState(false),
    [data, setData] = useState<Overview>(),
    [error, setError] = useState(''),
    [day, setDay] = useState(''),
    [refresh, setRefresh] = useState(0),
    [modal, setModal] = useState<DialogState>(),
    [notice, setNotice] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const lastAccess = useRef('')
  const visible = (page: Section) =>
    !['employees', 'attendance', 'leaves', 'payroll'].includes(page) || data?.actions.includes('view:' + page)
  const section = visible(selectedSection) ? selectedSection : 'dashboard'
  useEffect(() => {
    const reload = () => setRefresh((n) => n + 1)
    window.addEventListener('focus', reload)
    const timer = setInterval(reload, 60000)
    return () => {
      window.removeEventListener('focus', reload)
      clearInterval(timer)
    }
  }, [])
  useEffect(() => {
    let active = true
    api<Overview>(prefix(company.id) + 'dashboard')
      .then((d) => {
        if (active) {
          const access = [d.role, ...d.actions].join('|')
          if (lastAccess.current && lastAccess.current !== access) {
            setModal(undefined)
            setSection('dashboard')
            setSequence((n) => n + 1)
          }
          lastAccess.current = access
          setData(d)
          setError('')
        }
      })
      .catch((e) => {
        if (active) setError(e.message)
      })
    return () => {
      active = false
    }
  }, [company.id, refresh])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobile(false)
      }
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        input.current?.focus()
      }
    }
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('keydown', key)
    }
  }, [])
  useEffect(() => {
    if (notice) {
      const id = setTimeout(() => setNotice(''), 2500)
      return () => clearTimeout(id)
    }
  }, [notice])
  function go(page: Section, field = '', q = '', reviewedId?: number) {
    setSection(page)
    setReviewedLeave(reviewedId)
    setFilter(field)
    setSearch(q)
    setQuery('')
    setMobile(false)
    setDay('')
    setSequence((n) => n + 1)
    window.scrollTo(0, 0)
  }
  function saved(s?: Session, decision?: string) {
    if (s) update(s)
    setModal(undefined)
    setRefresh((n) => n + 1)
    if (decision && modal?.row) {
      go('leaves', '', modal.search, modal.row.id)
      setNotice(modal.row.name + ' · ' + t(decision))
    } else {
      setNotice(modal?.kind === 'user' ? t('User created') : t('Changes saved', 'បានរក្សាទុក'))
    }
  }
  const action: Partial<Record<Section, ['employee' | 'department' | 'leaves', string]>> = {
    dashboard: ['employee', 'Add employee'],
    employees: ['employee', 'Add employee'],
    departments: ['department', 'Add department'],
    leaves: ['leaves', 'New request'],
  }
  const button = action[section]
  const nav = (keys: Section[]) =>
    keys.map((k) => {
      if (!visible(k)) return null
      const [label, Icon] = pages[k]
      return (
        <button key={k} className={section === k ? 'active' : ''} onClick={() => go(k)}>
          <Icon />
          {t(label)}
          {k === 'leaves' && !!data?.pending && <em>{data.pending}</em>}
        </button>
      )
    })
  const today = data?.days[13].day || ''
  return (
    <div className="shell">
      {mobile && <div className="shade" onClick={() => setMobile(false)} />}
      <aside className={mobile ? 'visible' : ''}>
        <div className="split">
          <Brand />
          <button className="icon mobile" aria-label="Close" onClick={() => setMobile(false)}>
            <X />
          </button>
        </div>
        <nav>
          <h4>{t('Workspace', 'ការងារ')}</h4>
          {nav(['dashboard', 'employees', 'departments', 'attendance', 'leaves', 'payroll'])}
          <h4>{t('Management', 'ការគ្រប់គ្រង')}</h4>
          {nav(['users', 'reports', 'settings'])}
        </nav>
        <LocalTime />
      </aside>
      <div className="content">
        <header>
          <button className="icon mobile" onClick={() => setMobile(true)} aria-label="Menu">
            <Menu />
          </button>
          <Brand />
          {visible('employees') ? <form
            className="search"
            onSubmit={(e) => {
              e.preventDefault()
              go('employees', '', query)
            }}
          >
            <Search size={19} />
            <input
              ref={input}
              type="search"
              value={query}
              placeholder={t('Search employees…')}
              onChange={(e) => setQuery(e.target.value)}
            />
            <kbd>Ctrl K</kbd>
          </form> : <span style={{ marginRight: 'auto' }} />}
          <Language toggle={toggle} />
          {visible('leaves') && <button
            className="bell icon"
            aria-label={t('Leave requests')}
            onClick={() => go('leaves', data?.pending ? 'Pending' : '')}
          >
            <Bell size={20} />
            {!!data?.pending && <i />}
          </button>}
          <AccountMenu
            name={session.user!.name}
            sub={t(data?.role ?? company.role)}
            signOut={async () => {
              try {
                update(await api<Session>('logout', {}, session.token))
              } catch (e) {
                setError((e as Error).message)
              }
            }}
          >
            <button onClick={() => go('settings')}>
              <Settings size={16} />
              {t('Settings')}
            </button>
          </AccountMenu>
        </header>
        <main>
          <div className="heading split">
            <div>
              <h1>{t(pages[section][0])}</h1>
              {section === 'settings' ? (
                <small>{t('Company information and role permissions', 'ព័ត៌មានក្រុមហ៊ុន និងសិទ្ធិតាមតួនាទី')}</small>
              ) : section !== 'users' && today && (
                <small>
                  <CalendarDays size={15} />
                  {date(today, true, kh)}
                </small>
              )}
            </div>
            {button && data?.actions.includes(button[0]) && (
              <button className="primary" onClick={() => setModal({ kind: button[0] })}>
                <Plus size={18} />
                {t(button[1])}
              </button>
            )}
          </div>
          {error && <p className="error">{error}</p>}
          {data ? (
            section === 'dashboard' ? (
              <Dashboard
                data={data}
                go={go}
                review={(row) =>
                  data.actions.includes('decision') && row.status === 'Pending'
                    ? setModal({ kind: 'decision', row })
                    : go('leaves', '', '', row.id)
                }
              />
            ) : section === 'settings' || section === 'users' ? (
              <SettingsPage
                key={data.role}
                section={section}
                company={company}
                user={session.user!}
                data={data}
                token={session.token}
                open={setModal}
                saved={(role, permissions) => {
                  setData((current) => current && ({
                    ...current,
                    role_permissions: { ...current.role_permissions, [role]: permissions },
                  }))
                  saved()
                }}
              />
            ) : (
              <Directory
                key={sequence}
                section={section}
                data={data}
                company={company}
                go={go}
                filter={filter}
                search={search}
                reviewedLeave={reviewedLeave}
                open={setModal}
                day={day || today}
                setDay={setDay}
              />
            )
          ) : (
            !error && <p>{t('Loading…')}</p>
          )}
        </main>
      </div>
      {modal && data && (
        <Modal
          key={modal.kind}
          modal={modal}
          company={company}
          data={data}
          token={session.token}
          day={day || today}
          close={() => setModal(undefined)}
          open={setModal}
          saved={saved}
        />
      )}
      {notice && (
        <div className="toast" role="status">
          <Check size={18} />
          {notice}
        </div>
      )}
    </div>
  )
}
let initial: Promise<Session> | undefined
async function bootstrap() {
  return api<Session>('session')
}
function Account({ toggle }: { toggle: () => void }) {
  const params = new URLSearchParams(location.search)
  const t = useText(),
    [session, setSession] = useState<Session>(),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  useEffect(() => {
    initial ??= bootstrap()
    initial.then(setSession).catch((e) => setError(e.message))
  }, [])
  function update(s: Session) {
    window.scrollTo(0, 0)
    setSession(s)
    setError('')
  }
  async function authenticate(path: 'login' | 'demo', values: FormValues) {
    setBusy(true)
    setError('')
    try {
      update(await api<Session>(path, values, session!.token))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  if (session?.employee) return <EmployeePortal session={session} update={update} toggle={toggle} />
  if (session?.user) return <Workspace session={session} update={update} toggle={toggle} />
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

export default function App() {
  const [kh, setKh] = useState(localStorage.lang !== 'en')
  useEffect(() => {
    document.documentElement.lang = kh ? 'km' : 'en'
    localStorage.lang = kh ? 'km' : 'en'
  }, [kh])
  return (
    <Khmer.Provider value={kh}>
      <Account toggle={() => setKh(!kh)} />
    </Khmer.Provider>
  )
}
