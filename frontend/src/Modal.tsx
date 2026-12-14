import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import {
  api,
  money,
  prefix,
  useText,
  type Company,
  type DialogState,
  type FormValues,
  type List,
  type Overview,
  type Row,
  type Session,
} from './data'
import { Person } from './Common'
import LeaveFields from './LeaveFields'

type Account = { name: string; email: string; role?: string }

function AccountPicker({ company, data, selected, busy, choose }: {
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

function EmployeePicker({ company }: { company: number }) {
  const t = useText(),
    [q, setQ] = useState(''),
    [items, setItems] = useState<Row[]>([]),
    [selected, setSelected] = useState<Row>()
  useEffect(() => {
    let active = true
    const timer = setTimeout(
      () =>
        api<List>(prefix(company) + 'employees?q=' + encodeURIComponent(q))
          .then((r) => {
            if (active) setItems(r.data)
          })
          .catch(() => {
            if (active) setItems([])
          }),
      180,
    )
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [company, q])
  return (
    <div className="wide">
      {selected ? (
        <div className="split">
          <Person name={selected.name} sub={selected.email} />
          <button className="link" type="button" onClick={() => setSelected(undefined)}>
            {t('Edit')}
          </button>
        </div>
      ) : (
        <>
          <input
            type="search"
            placeholder={t('Search employees…')}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <div className="choices">
            {items.map((r) => (
              <button type="button" key={r.id} onClick={() => setSelected(r)}>
                <Person name={r.name} sub={r.email} />
              </button>
            ))}
            {!items.length && <p>{t('No results')}</p>}
          </div>
        </>
      )}
      <input type="hidden" name="employee_id" value={selected?.id || ''} />
    </div>
  )
}

type Props = {
  modal: DialogState
  company: Company
  data: Overview
  token: string
  day: string
  close: () => void
  open: (m: DialogState) => void
  saved: (s?: Session, decision?: string) => void
}
export default function Modal({ modal, company, data, token, day, close, open, saved }: Props) {
  const t = useText(),
    { kind, row: r, dept, member } = modal
  const ref = useRef<HTMLDialogElement>(null)
  const [changingPassword, setChangingPassword] = useState(false)
  const [removing, setRemoving] = useState(false)
  const [account, setAccount] = useState<Account | undefined>(member)
  const [selectedRole, setSelectedRole] = useState(member?.role ?? 'Viewer')
  const canSelectRole = kind === 'user' || !!account
  const awaitingSelection = kind === 'member' && !removing && (!account || account.role === selectedRole)
  const roleAccess = data.role_permissions[selectedRole] ?? []
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [bonus, setBonus] = useState(0),
    [deductions, setDeductions] = useState(0)
  const [attendance, setAttendance] = useState(r?.status === 'Unmarked' ? 'Present' : r?.status)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  const today = data.days[13].day
  const title = {
    employee: r ? 'Edit employee' : 'Add employee',
    department: dept ? 'Edit department' : 'Add department',
    attendance: 'Attendance',
    leaves: 'New request',
    payroll: 'Record pay',
    decision: 'Review',
    archive: 'Archive',
    settings: 'Rename company',
    user: 'Create user',
    member: account?.role ? 'Edit access' : 'Grant access',
  }[kind]
  const field = (
    name: string,
    label: string,
    value: string | number = '',
    type = 'text',
    optional = false,
  ) => (
    <label>
      {t(label)}
      <input
        name={name}
        type={type}
        defaultValue={value ?? ''}
        maxLength={name === 'name' ? 100 : name === 'email' ? 200 : undefined}
        autoComplete={kind === 'user' && name === 'email' ? 'username' : undefined}
        required={!optional}
        max={name === 'joined' ? today : undefined}
        min={type === 'number' ? 0 : undefined}
        step={type === 'number' ? 0.01 : type === 'time' ? 1 : undefined}
      />
    </label>
  )
  const select = (name: string, label: string, values: string[], value?: string) => (
    <label>
      {t(label)}
      <select
        name={name}
        defaultValue={value}
        onChange={(e) => {
          if (name === 'status') setAttendance(e.target.value)
        }}
      >
        {values.map((v) => (
          <option value={v} key={v}>
            {t(v)}
          </option>
        ))}
      </select>
    </label>
  )
  return (
    <dialog ref={ref} onCancel={(e) => (busy ? e.preventDefault() : close())}>
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          if (busy) return
          const values = Object.fromEntries(new FormData(e.currentTarget)) as FormValues
          if (kind === 'member') {
            if (!account || awaitingSelection) return
            values.email = account.email
            values.previous_role = account.role ?? ''
            values.role = removing ? 'Remove' : selectedRole
          }
          if (kind === 'decision')
            values.status = ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement).value
          if (kind === 'department' && dept) values.id = dept.id
          if (kind === 'employee' || kind === 'user') {
            if (r) values.id = r.id
            if (values.password !== values.password_confirmation) {
              setError(t('Passwords do not match.', 'ពាក្យសម្ងាត់ទាំងពីរមិនដូចគ្នាទេ។'))
              return
            }
            if (new TextEncoder().encode(String(values.password)).length > 72) {
              setError(t('Password must be at most 72 bytes.'))
              return
            }
          }
          if (kind === 'decision' && r) {
            values.id = r.id
            values.employee_id = r.employee_id
          }
          if (kind === 'attendance') {
            values.day = r?.day || day
            if (r?.attendance_id) values.attendance_id = r.attendance_id
          }
          if (kind === 'payroll') values.month = day.slice(0, 7)
          if (['attendance', 'payroll', 'archive'].includes(kind) && r) values.employee_id = r.id
          if (kind === 'leaves' && !values.employee_id) {
            setError(t('Select an employee', 'សូមជ្រើសបុគ្គលិក'))
            return
          }
          setBusy(true)
          try {
            await api(prefix(company.id) + (kind === 'member' ? 'settings' : kind), values, token)
            if (kind === 'decision') saved(undefined, String(values.status))
            else saved(kind === 'settings' ? await api<Session>('session') : undefined)
          } catch (e) {
            setError(t((e as Error).message))
            setBusy(false)
          }
        }}
      >
        <div className="split">
          <h2>{t(title)}</h2>
          <button className="icon" type="button" disabled={busy} onClick={close} aria-label="Close">
            <X />
          </button>
        </div>
        {company.demo && (
          <p className="notice">
            {t('Shared demo · Use sample data only', 'គណនីសាកល្បងរួម · សូមប្រើតែទិន្នន័យគំរូ')}
          </p>
        )}
        {r && kind !== 'employee' && <Person name={r.name} sub={r.position} />}
        <div className="formgrid">
          {kind === 'employee' && (
            <>
              {field('name', 'Name', r?.name)}
              {field('position', 'Position', r?.position)}
              {field('email', 'Email', r?.email, 'email')}
              {field('phone', 'Phone', r?.phone, 'tel', true)}
              <label>
                {t('Department')}
                <select name="department_id" defaultValue={r?.department_id}>
                  {data.departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </label>
              {field('joined', 'Start date', r?.joined || today, 'date')}
              {data.actions.includes('payroll') &&
                field('salary', t('Base salary') + ' (USD)', r?.salary ?? 0, 'number')}
              <div className="wide login-note">
                <small>{t('Employee login link', 'តំណចូលគណនីបុគ្គលិក')}</small>
                <strong>{window.location.origin}/</strong>
              </div>
            </>
          )}
          {kind === 'user' && (
            <>
              {field('name', 'Name')}
              {field('email', 'Email', '', 'email')}
            </>
          )}
          {(kind === 'employee' || kind === 'user') && (
            <>
              <label>
                {r?.login_status === 'Active' ? t('New password', 'ពាក្យសម្ងាត់ថ្មី') : t('Password')}
                <input
                  type="password"
                  name="password"
                  autoComplete="new-password"
                  minLength={10}
                  maxLength={72}
                  required={!r}
                  onChange={(e) => setChangingPassword(Boolean(e.target.value))}
                  placeholder={t('At least 10 characters', 'យ៉ាងតិច ១០ តួ')}
                />
              </label>
              <label>
                {t('Confirm password', 'បញ្ជាក់ពាក្យសម្ងាត់')}
                <input
                  type="password"
                  name="password_confirmation"
                  autoComplete="new-password"
                  minLength={10}
                  maxLength={72}
                  required={!r || changingPassword}
                />
              </label>
              {kind === 'employee' && <small className="wide">
                {r?.login_status === 'Active'
                  ? t(
                      'Leave both fields blank to keep the current password.',
                      'ទុកប្រអប់ទាំងពីរឱ្យទទេ ដើម្បីរក្សាពាក្យសម្ងាត់ចាស់។',
                    )
                  : t(
                      'Set a password for employee login and share it privately with the employee.',
                      'កំណត់ពាក្យសម្ងាត់សម្រាប់ចូលគណនី ហើយផ្ដល់ឱ្យបុគ្គលិកជាឯកជន។',
                    )}
              </small>}
            </>
          )}
          {kind === 'department' && field('name', 'Name', dept?.name)}
          {kind === 'settings' && (
            <label>
              {t('Company name')}
              <input name="name" defaultValue={company.name} required maxLength={100} />
            </label>
          )}
          {kind === 'member' && (
            <>
              {member ? (
                <div className="wide">
                  <Person name={member.name} sub={member.email} />
                </div>
              ) : (
                <AccountPicker company={company.id} data={data} selected={account} busy={busy} choose={(next) => {
                  setAccount(next)
                  setSelectedRole(next.role ?? 'Viewer')
                  setError('')
                }} />
              )}
            </>
          )}
          {(kind === 'member' || kind === 'user') && (
            <>
              {removing ? (
                <p className="wide notice" role="alert">
                  {t(
                    'This user will lose access to the company. Their account and records will be kept.',
                    'អ្នកប្រើនេះនឹងបាត់បង់សិទ្ធិចូលប្រើប្រព័ន្ធក្រុមហ៊ុន។ គណនី និងទិន្នន័យរបស់គាត់នឹងនៅរក្សាដដែល។',
                  )}
                </p>
              ) : (
                <label className="wide">
                  {t('Role', 'តួនាទី')}
                  <select name="role" disabled={!canSelectRole || busy} value={selectedRole} onChange={(e) => setSelectedRole(e.target.value)}>
                    {data.assignable_roles.map((role) => (
                      <option key={role} value={role}>{t(role)}</option>
                    ))}
                  </select>
                </label>
              )}
              {canSelectRole && !removing && (roleAccess.includes('view:payroll') || roleAccess.includes('locations')) && (
                <p className="wide notice" role="status">
                  {roleAccess.includes('view:payroll') && (roleAccess.includes('payroll')
                    ? t('This role can manage payroll.', 'តួនាទីនេះអាចគ្រប់គ្រងបញ្ជីប្រាក់ខែ។')
                    : t('This role can view salaries.', 'តួនាទីនេះអាចមើលប្រាក់ខែ។'))}{' '}
                  {roleAccess.includes('locations') && t('This role can view attendance locations.', 'តួនាទីនេះអាចមើលទីតាំងចុះវត្តមាន។')}{' '}
                  {roleAccess.includes('settings') && t('This role can manage staff access.', 'តួនាទីនេះអាចគ្រប់គ្រងសិទ្ធិអ្នកប្រើប្រាស់។')}
                </p>
              )}
            </>
          )}
          {kind === 'archive' && (
            <p className="wide">
              {t(
                'Remove this employee from the active directory? Records will be retained.',
                'ដកបុគ្គលិកនេះពីបញ្ជីសកម្ម? កំណត់ត្រានឹងនៅរក្សាទុក។',
              )}
            </p>
          )}
          {kind === 'attendance' && (
            <>
              <p className="wide">
                {r?.day || day} {r?.check_in && ' · ' + t('Session') + ' ' + r.number}
              </p>
              {!!r?.attendance_id && (
                <small className="wide">
                  {t(
                    'Clearing a time removes its saved location. Status applies to the whole day.',
                    'ការលុបម៉ោងនឹងលុបទីតាំងនៃម៉ោងនោះ។ ស្ថានភាពអនុវត្តសម្រាប់ថ្ងៃទាំងមូល។',
                  )}
                </small>
              )}
              {select(
                'status',
                'Status',
                (r?.session_count || 0) > 1 ? ['Present', 'Late'] : ['Present', 'Late', 'Absent'],
                attendance,
              )}
              {attendance !== 'Absent' && (
                <>
                  {field('check_in', 'Check in', r?.check_in, 'time', (r?.session_count || 0) < 2)}
                  {field('check_out', 'Check out', r?.check_out, 'time', true)}
                </>
              )}
            </>
          )}
          {kind === 'leaves' && (
            <>
              <EmployeePicker company={company.id} />
              <LeaveFields today={today} />
            </>
          )}
          {kind === 'decision' && r && (
            <div className="wide">
              <strong>{t(r.type)}</strong>
              <p>
                {r.start} – {r.end}
              </p>
              {r.reason}
            </div>
          )}
          {kind === 'payroll' && r && (
            <>
              <p className="wide">
                {day.slice(0, 7)} · {t('Base salary')} {money(r.salary)}
              </p>
              <label>
                {t('Bonus')}
                <input
                  type="number"
                  min="0"
                  step=".01"
                  required
                  name="bonus"
                  defaultValue={0}
                  onChange={(e) => setBonus(Number(e.target.value))}
                />
              </label>
              <label>
                {t('Deductions')}
                <input
                  type="number"
                  min="0"
                  step=".01"
                  required
                  name="deductions"
                  defaultValue={0}
                  onChange={(e) => setDeductions(Number(e.target.value))}
                />
              </label>
              <strong className="wide">
                {t('Net pay')} · {money(Number(r.salary) + bonus - deductions)}
              </strong>
              <small className="wide">
                {t(
                  'Final record only. No automatic tax calculation or payment.',
                  'កត់ត្រាចុងក្រោយតែប៉ុណ្ណោះ។ មិនគណនាពន្ធ ឬផ្ទេរប្រាក់ស្វ័យប្រវត្តិទេ។',
                )}
              </small>
            </>
          )}
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <footer>
          {member && !removing && (
            <button type="button" className="danger" disabled={busy} onClick={() => {
              setError('')
              setRemoving(true)
            }}>
              {t('Remove')}
            </button>
          )}
          {kind === 'employee' && r && data.actions.includes('archive') && (
            <button type="button" className="danger" onClick={() => open({ kind: 'archive', row: r })}>
              {t('Archive')}
            </button>
          )}
          <button className="secondary" type="button" disabled={busy} onClick={close}>
            {t('Cancel')}
          </button>
          {removing ? (
            <button className="primary confirm-removal" disabled={busy}>
              {t('Confirm removal', 'បញ្ជាក់ការដកសិទ្ធិ')}
            </button>
          ) : kind === 'decision' ? (
            <>
              <button className="danger" disabled={busy} value="Rejected">
                {t('Reject', 'បដិសេធ')}
              </button>
              <button disabled={busy} className="primary" value="Approved">
                {t('Approve', 'អនុម័ត')}
              </button>
            </>
          ) : (
            <button className="primary" disabled={busy || awaitingSelection}>
              {busy ? '…' : t(kind === 'user' ? 'Create user' : kind === 'archive' ? 'Archive' : 'Save')}
            </button>
          )}
        </footer>
      </form>
    </dialog>
  )
}
