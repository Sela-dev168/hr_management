import {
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
  BriefcaseBusiness,
  UserCog,
  UserPen,
  Users,
  X,
} from 'lucide-react'
import { useContext, useEffect, useRef, useState } from 'react'
import { api, photoUrl, prefix } from '@/api/client'
import { Brand } from '@/components/Brand'
import { AccountMenu, Language, Notifications } from '@/components/HeaderControls'
import Dashboard from '@/features/dashboard/Dashboard'
import Departments from '@/features/departments/Departments'
import Directory from '@/features/directory/Directory'
import Reports from '@/features/reports/Reports'
import SettingsPage from '@/features/settings/Settings'
import ProfileDialog from '@/features/users/ProfileDialog'
import { UserManagementActions } from '@/features/users/UserManagement'
import { useRefresh } from '@/hooks/useRefresh'
import { Khmer, roleName, useText } from '@/i18n/useText'
import type { DialogState, Overview, Row, Section, Session } from '@/types'
import { date } from '@/utils/format'
import LocalTime from './LocalTime'
import WorkspaceDialog, { type SaveResult } from './WorkspaceDialog'

const pages = {
  dashboard: ['Dashboard', LayoutDashboard],
  employees: ['Employees', Users],
  departments: ['Departments & Roles', Network],
  attendance: ['Attendance', Clock3],
  leaves: ['Leave requests', CalendarRange],
  payroll: ['Payroll', CircleDollarSign],
  users: ['User Management', UserCog],
  reports: ['Reports', ChartNoAxesCombined],
  settings: ['Settings', Settings],
} as const

type ShellProps = {
  session: Session
  update: (s: Session) => void
  toggle: () => void
}
export default function Workspace({ session, update, toggle }: ShellProps) {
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
    [modal, setModal] = useState<DialogState>(),
    [notice, setNotice] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const lastAccess = useRef('')
  const visible = (page: Section) =>
    !['employees', 'attendance', 'leaves', 'payroll'].includes(page) || data?.actions.includes('view:' + page)
  const section = visible(selectedSection) ? selectedSection : 'dashboard'
  const { version, refresh } = useRefresh(60_000)
  useEffect(() => {
    let active = true
    api<Overview>(prefix(company.id) + 'dashboard')
      .then((d) => {
        if (active) {
          const access = [d.role, d.department_id, ...d.actions].join('|')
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
  }, [company.id, version])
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
  function review(row: Row) {
    if (data?.actions.includes('decision') && row.status === 'Pending') {
      setModal({ kind: 'decision', row })
    } else {
      go('leaves', '', '', row.id)
    }
  }
  function saved(s?: Session, result?: SaveResult) {
    if (s) update(s)
    setModal(undefined)
    refresh()
    if (result && 'decision' in result && modal?.row) {
      go('leaves', '', modal.search, modal.row.id)
      setNotice(modal.row.name + ' · ' + t(result.decision))
    } else if (modal?.kind === 'user-password') {
      setNotice(t('Password reset', 'បានកំណត់ពាក្យសម្ងាត់ថ្មី') + ' · ' + modal.member?.name)
    } else if (result && 'departmentId' in result) {
      go('departments', String(result.departmentId))
      setNotice(modal?.position ? t('Changes saved', 'បានរក្សាទុក') : t('Role created'))
    } else if (modal?.kind === 'delete-role' || modal?.kind === 'delete-position') {
      setNotice(t('Role deleted'))
    } else if (modal?.kind === 'department' && !modal.dept) {
      setNotice(t('Department created', 'បានបង្កើតផ្នែក'))
    } else if (modal?.kind === 'delete-department') {
      setNotice(t('Department deleted'))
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
  const button = action[section]?.[0] === 'employee' && data?.departments.length === 0
    ? action.departments
    : action[section]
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
          {data && visible('leaves') && (
            <Notifications
              companyId={company.id}
              data={data}
              refresh={refresh}
              review={review}
              viewRequests={(status) => go('leaves', status)}
            />
          )}
          <AccountMenu
            name={session.user!.name}
            photo={photoUrl(company.id, session.user!.profile_photo)}
            sub={roleName(data?.role ?? company.role)}
            signOut={async () => {
              try {
                update(await api<Session>('logout', {}, session.token))
              } catch (e) {
                setError((e as Error).message)
              }
            }}
          >
            {data?.actions.includes('editProfile') && !company.demo && (
              <button onClick={() => setModal({ kind: 'profile' })}>
                <UserPen size={16} />
                {t('Edit profile', 'កែប្រវត្តិរូប')}
              </button>
            )}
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
              ) : section === 'departments' ? (
                <small>{t('Manage employee positions by department', 'គ្រប់គ្រងតួនាទីការងាររបស់បុគ្គលិកតាមផ្នែក')}</small>
              ) : section === 'users' ? (
                <small>{t('Manage system accounts and access permissions', 'គ្រប់គ្រងគណនី និងសិទ្ធិចូលប្រើប្រព័ន្ធ')}</small>
              ) : today && (
                <small>
                  <CalendarDays size={15} />
                  {date(today, true, kh)}
                </small>
              )}
            </div>
            <div className="row heading-actions">
              {section === 'users' && data && (
                <UserManagementActions company={company} data={data} open={setModal} />
              )}
              {section === 'departments' && !company.demo && data?.actions.includes('createPosition') && data.departments.length > 0 && (
                <button className="secondary" onClick={() => setModal({ kind: 'position', dept: data.departments.find((d) => d.id === data.department_id) })}>
                  <BriefcaseBusiness size={18} />{t('Create employee role')}
                </button>
              )}
              {button && data?.actions.includes(button[0] === 'department' ? 'createDepartment' : button[0]) && (
                <button className="primary" onClick={() => setModal({ kind: button[0] })}>
                  <Plus size={18} />
                  {t(button[1])}
                </button>
              )}
            </div>
          </div>
          {error && <p className="error">{error}</p>}
          {data ? (
            section === 'dashboard' ? (
              <Dashboard data={data} go={go} review={review} />
            ) : section === 'departments' ? (
              <Departments key={sequence} data={data} company={company} initialDepartment={Number(filter)} open={setModal} go={go} />
            ) : section === 'reports' ? (
              <Reports days={data.days} />
            ) : section === 'settings' || section === 'users' ? (
              <SettingsPage
                key={data.role}
                section={section}
                initialRole={section === 'settings' ? filter : undefined}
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
      {modal?.kind === 'profile' && data?.actions.includes('editProfile') && !company.demo && (
        <ProfileDialog
          user={session.user!}
          companyId={company.id}
          token={session.token}
          close={() => setModal(undefined)}
          saved={(user) => saved({ ...session, user })}
        />
      )}
      {modal && modal.kind !== 'profile' && data && (
        <WorkspaceDialog
          key={modal.kind}
          modal={{ ...modal, kind: modal.kind }}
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
