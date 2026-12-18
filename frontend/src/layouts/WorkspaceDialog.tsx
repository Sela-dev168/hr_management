import { BriefcaseBusiness, Info, KeyRound, Network, ShieldCheck, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { api, photoUrl, prefix } from '@/api/client'
import SelectField from '@/components/SelectField'
import { Person } from '@/components/ui'
import EmployeePicker from '@/features/directory/EmployeePicker'
import LeaveFields from '@/features/leaves/LeaveFields'
import PayrollFields from '@/features/payroll/PayrollFields'
import PermissionFields from '@/features/settings/PermissionFields'
import AccountPicker, { type Account } from '@/features/users/AccountPicker'
import ProfilePhotoPicker, { type PhotoSelection } from '@/features/users/ProfilePhotoPicker'
import { roleName, useText } from '@/i18n/useText'
import type { Company, DialogState, FormValues, Overview, Session } from '@/types'

export type SaveResult = { departmentId: number } | { decision: string }

type Props = {
  modal: DialogState & { kind: Exclude<DialogState['kind'], 'profile'> }
  company: Company
  data: Overview
  token: string
  day: string
  close: () => void
  open: (m: DialogState) => void
  saved: (s?: Session, result?: SaveResult) => void
}
export default function WorkspaceDialog({ modal, company, data, token, day, close, open, saved }: Props) {
  const t = useText(),
    { kind, row: r, dept, position, member, role: originalRole } = modal
  const initialRoleName = originalRole ? roleName(originalRole) : ''
  const roleDepartment = originalRole && Object.hasOwn(data.role_departments, originalRole)
    ? data.role_departments[originalRole] : null
  const roleInUse = !!originalRole && data.members.some((m) => m.role === originalRole)
  const ref = useRef<HTMLDialogElement>(null)
  const [changingPassword, setChangingPassword] = useState(false)
  const [upload, setUpload] = useState<PhotoSelection>()
  const [removing, setRemoving] = useState(false)
  const [account, setAccount] = useState<Account | undefined>(member)
  const employeeForm = kind === 'employee'
  const [selectedRole, setSelectedRole] = useState(employeeForm ? r?.position ?? '' : member?.role ?? '')
  const [permissions, setPermissions] = useState<string[]>(() => originalRole ? data.role_permissions[originalRole] : [])
  const [department, setDepartment] = useState(String(employeeForm ? r?.department_id ?? '' :
    dept?.id ?? member?.department_id ?? (member ? 'all' : '')))
  const canSelectDepartment = employeeForm || !!account
  const roleOptions = !department ? [] : employeeForm
    ? data.employee_positions.filter((p) => p.department_id === Number(department))
        .map(({ name }) => ({ role: name, label: name, assignable: true }))
    : department === 'all' ? data.all_department_user_roles
    : data.assignable_roles.filter((role) => role !== 'Admin' &&
        (!Object.hasOwn(data.role_departments, role) || data.role_departments[role] === Number(department)))
        .map((role) => ({ role, label: roleName(role), assignable: true }))
  const availableRoles = roleOptions.filter((option) => option.assignable).map((option) => option.role)
  // Keep a previous free-text job title when editing the same employee.
  const previousPosition = employeeForm && r && String(r.department_id) === department &&
    !availableRoles.includes(r.position) ? r.position : undefined
  const awaitingSelection = kind === 'user' ? !data.assignable_roles.includes(selectedRole) : employeeForm
    ? !department || (!availableRoles.includes(selectedRole) && selectedRole !== previousPosition)
    : kind === 'member' && !removing && (
    !canSelectDepartment || !availableRoles.includes(selectedRole) ||
    (account?.role === selectedRole && String(account.department_id ?? 'all') === department)
  )
  const roleAccess = kind === 'user' ? data.role_permissions[selectedRole] ?? [] : []
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  const [attendance, setAttendance] = useState(r?.status === 'Unmarked' ? 'Present' : r?.status)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  const today = data.days[13].day
  const title = {
    employee: r ? 'Edit employee' : 'Add employee',
    department: dept ? 'Edit department' : 'Add department',
    'delete-department': 'Delete department',
    position: position ? 'Edit employee role' : 'Create employee role',
    'delete-position': 'Delete employee role',
    role: originalRole ? 'Edit system role' : 'Create system role',
    'delete-role': 'Delete system role',
    attendance: 'Attendance',
    leaves: 'New request',
    editLeave: 'Edit leave request',
    payroll: 'Record pay',
    decision: 'Review',
    archive: 'Archive',
    settings: 'Rename company',
    user: 'Create user',
    'user-password': 'Reset password',
    member: account?.role ? 'Edit access' : 'Grant access',
  }[kind]
  const noRoles = !!department && !roleOptions.length && !previousPosition
  const departmentAndRole = (
    <>
      <SelectField label={t('Department')} icon={Network} placeholder={t('Select department', 'ជ្រើសរើសផ្នែក')}
        name="department_id" required disabled={busy || !canSelectDepartment} value={department}
        onChange={(e) => {
          setDepartment(e.target.value)
          setSelectedRole('')
          setError('')
        }}>
        {data.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        {!employeeForm && <option value="all">{t('All departments')}</option>}
      </SelectField>
      <SelectField label={t(employeeForm ? 'Employee role' : 'System role')} icon={employeeForm ? BriefcaseBusiness : ShieldCheck}
        placeholder={noRoles ? t('No roles yet', 'មិនទាន់មានតួនាទី') : t('Select role', 'ជ្រើសរើសតួនាទី')}
        name={employeeForm ? (selectedRole === previousPosition ? 'position' : 'position_role') : 'role'}
        required disabled={busy || !canSelectDepartment || !department || noRoles} value={selectedRole}
        onChange={(e) => setSelectedRole(e.target.value)}>
        {previousPosition && <option value={previousPosition}>{previousPosition}</option>}
        {roleOptions.map(({ role, label, assignable }) => (
          <option key={role} value={role} disabled={!assignable}>{label}</option>
        ))}
      </SelectField>
      {department && !availableRoles.length && !previousPosition && (
        <small className="wide select-hint" role="status">
          <Info size={16} aria-hidden="true" />
          {department === 'all'
            ? t('Only SuperAdmin can assign Administrator. Select a specific department for other roles.',
              'មានតែ SuperAdmin អាចផ្ដល់តួនាទី Administrator បាន។ សូមជ្រើសផ្នែកជាក់លាក់សម្រាប់តួនាទីផ្សេងទៀត។')
            : !company.demo && data.actions.includes(employeeForm ? 'createPosition' : 'createRole')
              ? employeeForm ? t('Create an employee role in Departments & Roles first.',
                'សូមបង្កើតតួនាទីបុគ្គលិកនៅ «ផ្នែក និងតួនាទី» ជាមុន។')
                : t('Create a system role in User Management first.', 'សូមបង្កើតតួនាទីប្រព័ន្ធនៅ «គ្រប់គ្រងអ្នកប្រើប្រាស់» ជាមុន។')
              : t('No roles available in this department.', 'មិនទាន់មានតួនាទីក្នុងផ្នែកនេះទេ។')}
        </small>
      )}
    </>
  )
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
    <dialog className={kind === 'role' ? 'create-role' : undefined} ref={ref}
      aria-labelledby="workspace-dialog-title" onCancel={(e) => (busy ? e.preventDefault() : close())}>
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          if (busy || awaitingSelection) return
          const form = new FormData(e.currentTarget)
          if (kind === 'member' && form.get('department_id') === 'all') {
            form.set('department_id', '')
          }
          const values = Object.fromEntries(form) as FormValues
          if (kind === 'member') {
            if (!account) return
            values.email = account.email
            values.previous_role = account.role ?? ''
            values.previous_department_id = account.department_id ?? ''
            values.role = removing ? 'Remove' : selectedRole
          }
          if (kind === 'decision')
            values.status = ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement).value
          if (kind === 'department' && dept) values.id = dept.id
          if (kind === 'user-password' && member) values.user_id = member.user_id
          if (kind === 'employee' || kind === 'user' || kind === 'user-password') {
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
          if ((kind === 'decision' || kind === 'editLeave') && r) {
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
          if (kind === 'delete-role' && (!originalRole || roleInUse)) return
          if (kind === 'delete-department' && (!dept || dept.count > 0)) return
          setBusy(true)
          try {
            if (kind === 'position') {
              const departmentId = position?.department_id ?? Number(department)
              const path = position ? 'positions/update' : 'positions'
              await api(prefix(company.id) + path, {
                ...(position && { id: position.id }), department_id: departmentId, name: values.name,
              }, token)
              saved(undefined, { departmentId })
              return
            }
            if (kind === 'delete-position' && position) {
              await api(prefix(company.id) + 'positions/delete', { id: position.id }, token)
              saved()
              return
            }
            if (kind === 'delete-department' && dept) {
              await api(prefix(company.id) + 'departments/delete', { id: dept.id }, token)
              saved()
              return
            }
            if (kind === 'delete-role' && originalRole) {
              await api(prefix(company.id) + 'roles/delete', { role: originalRole }, token)
              saved()
              return
            }
            if (kind === 'role') {
              const name = String(values.role).trim()
              const path = originalRole ? 'roles/update' : 'roles'
              await api(prefix(company.id) + path, {
                original_role: originalRole,
                role: originalRole && name === initialRoleName ? originalRole : name,
                department_id: roleDepartment,
                permissions,
              }, token)
              saved()
              return
            }
            if (kind === 'user' && upload) form.set('photo', upload.file)
            await api(prefix(company.id) + (kind === 'member' ? 'settings' : kind), kind === 'user' ? form : values, token)
            if (kind === 'decision') saved(undefined, { decision: String(values.status) })
            else saved(kind === 'settings' ? await api<Session>('session') : undefined)
          } catch (e) {
            setError(t((e as Error).message))
            setBusy(false)
          }
        }}
      >
        <div className="split">
          <h2 id="workspace-dialog-title">{t(title)}</h2>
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
              {field('email', 'Email', r?.email, 'email')}
              {departmentAndRole}
              {field('phone', 'Phone', r?.phone, 'tel', true)}
              {field('joined', 'Start date', r?.joined || today, 'date')}
              {data.actions.includes('payroll') && (
                <div className="wide">
                  {field('salary', t('Base salary') + ' (USD)', r?.salary ?? 0, 'number')}
                </div>
              )}
            </>
          )}
          {kind === 'user' && (
            <>
              <ProfilePhotoPicker value={upload} busy={busy} onChange={setUpload} onError={setError} />
              {field('name', 'Name')}
              {field('email', 'Email', '', 'email')}
            </>
          )}
          {kind === 'user-password' && member && (
            <>
              <div className="wide">
                <Person name={member.name} sub={member.email} photo={photoUrl(company.id, member.profile_photo)} />
              </div>
              <label className="wide">
                {t('Your current password', 'ពាក្យសម្ងាត់បច្ចុប្បន្នរបស់អ្នក')} · {roleName(data.role)}
                <input type="password" name="current_password" autoComplete="current-password" minLength={8} required />
              </label>
              <small className="wide">
                {t('Set a new password for', 'កំណត់ពាក្យសម្ងាត់ថ្មីសម្រាប់')} {member.email}
              </small>
            </>
          )}
          {(kind === 'employee' || kind === 'user' || kind === 'user-password') && (
            <>
              <label>
                {kind === 'user-password' || r?.login_status === 'Active' ? t('New password', 'ពាក្យសម្ងាត់ថ្មី') : t('Password')}
                <input
                  type="password"
                  name="password"
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={72}
                  required={!r}
                  onChange={(e) => setChangingPassword(Boolean(e.target.value))}
                  placeholder={t('At least 8 characters', 'យ៉ាងតិច ៨ តួអក្សរ')}
                />
              </label>
              <label>
                {t('Confirm password', 'បញ្ជាក់ពាក្យសម្ងាត់')}
                <input
                  type="password"
                  name="password_confirmation"
                  autoComplete="new-password"
                  minLength={8}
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
          {kind === 'department' && (
            <>
              <div className="wide">{field('name', 'Name', dept?.name)}</div>
              {!dept && data.department_id != null && (
                <small className="wide">
                  {t('Creating a department does not give you access to it. An administrator can assign access.',
                    'បន្ទាប់ពីបង្កើតផ្នែកថ្មី អ្នកត្រូវទទួលសិទ្ធិពី Admin ដើម្បីចូលមើលផ្នែកនោះ។')}
                </small>
              )}
            </>
          )}
          {kind === 'position' && (
            <>
              <SelectField label={t('Department')} icon={Network} placeholder={t('Select department', 'ជ្រើសរើសផ្នែក')}
                name="department_id" required disabled={busy || !!position} value={department}
                onChange={(e) => setDepartment(e.target.value)}>
                {data.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </SelectField>
              <label>{t('Employee role')}
                <input required name="name" maxLength={100} defaultValue={position?.name} disabled={busy} />
              </label>
              <small className="wide">{position
                ? t('Renaming updates employee records in this department.', 'ការប្ដូរឈ្មោះនឹងកែតួនាទីក្នុងប្រវត្តិបុគ្គលិកនៃផ្នែកនេះ។')
                : t('Employee roles describe jobs and grant no system access.', 'តួនាទីបុគ្គលិកបញ្ជាក់ពីការងារ និងមិនផ្ដល់សិទ្ធិចូលគ្រប់គ្រងប្រព័ន្ធទេ។')}</small>
            </>
          )}
          {kind === 'delete-position' && position && (
            <div className="wide">
              <strong>{dept?.name} · {position.name}</strong>
              <p>{position.count > 0 ? t('This role is assigned to active or archived employees.')
                : t('Delete this employee role?', 'តើចង់លុបតួនាទីបុគ្គលិកនេះមែនទេ?')}</p>
            </div>
          )}
          {kind === 'delete-department' && dept && (
            <div className="wide">
              <strong>{dept.name}</strong>
              <p className={dept.count ? 'notice' : undefined}>
                {dept.count ? t('Move employees to another department first.', 'សូមផ្លាស់បុគ្គលិកទៅផ្នែកផ្សេងជាមុនសិន។')
                  : t('Delete this department? This cannot be undone.', 'តើអ្នកចង់លុបផ្នែកនេះមែនទេ? ការលុបនេះមិនអាចត្រឡប់វិញបានទេ។')}
              </p>
            </div>
          )}
          {kind === 'delete-role' && originalRole && (
            <div className="wide">
              <strong>{initialRoleName}</strong>
              <p className={roleInUse ? 'notice' : undefined}>
                {roleInUse ? t('Reassign users before deleting this role.') :
                  roleDepartment === null ? t('Delete this role and its permissions from all departments?',
                    'លុបតួនាទីនេះ និងសិទ្ធិរបស់វាចេញពីគ្រប់ផ្នែកមែនទេ?') :
                  t('Delete this role and its permissions? Employee records will be kept.',
                    'លុបតួនាទីនេះ និងសិទ្ធិរបស់វា? ប្រវត្តិបុគ្គលិកនឹងនៅរក្សាដដែល។')}
              </p>
            </div>
          )}
          {kind === 'role' && (
            <>
              <label className="wide">
                {t('Role name', 'ឈ្មោះតួនាទី')}
                <input required maxLength={60} name="role" disabled={busy}
                  defaultValue={initialRoleName}
                  placeholder={t('e.g. Team Lead', 'ឧទាហរណ៍ ប្រធានក្រុម')} />
              </label>
              <div className="wide">
                <div className="row">
                  <strong>{t('Role permissions', 'សិទ្ធិតាមតួនាទី')}</strong>
                  <span className="badge">{permissions.length} / {Object.keys(data.permission_dependencies).length}</span>
                </div>
                <PermissionFields rules={data.permission_dependencies} selected={permissions} departmentScoped={roleDepartment !== null}
                  disabled={busy} change={setPermissions} />
              </div>
            </>
          )}
          {kind === 'settings' && (
            <label>
              {t('Company name')}
              <input name="name" defaultValue={company.name} required maxLength={100} />
            </label>
          )}
          {kind === 'member' && (
            <>
              {member ? (
                <div className="wide split member-identity">
                  <Person name={member.name} sub={member.email} photo={photoUrl(company.id, member.profile_photo)} />
                  {!removing && data.actions.includes('resetUserPassword') && (
                    <button type="button" className="link" disabled={busy}
                      onClick={() => open({ kind: 'user-password', member })}>
                      <KeyRound size={15} /> {t('Reset password')}
                    </button>
                  )}
                </div>
              ) : (
                <AccountPicker company={company.id} data={data} selected={account} busy={busy} choose={(next) => {
                  setAccount(next)
                  setSelectedRole(next.role ?? '')
                  setDepartment(String(next.department_id ?? (next.role ? 'all' : '')))
                  setError('')
                }} />
              )}
              {removing ? (
                <p className="wide notice" role="alert">
                  {t(
                    'This user will lose access to the company. Their account and records will be kept.',
                    'អ្នកប្រើនេះនឹងបាត់បង់សិទ្ធិចូលប្រើប្រព័ន្ធក្រុមហ៊ុន។ គណនី និងទិន្នន័យរបស់គាត់នឹងនៅរក្សាដដែល។',
                  )}
                </p>
              ) : departmentAndRole}
            </>
          )}
          {kind === 'user' && (
            <>
              <div className="wide">
                <SelectField label={t('System user role', 'តួនាទីអ្នកប្រើប្រាស់ប្រព័ន្ធ')} icon={ShieldCheck}
                  name="role" required value={selectedRole} disabled={busy || !data.assignable_roles.length}
                  placeholder={t('Select role', 'ជ្រើសរើសតួនាទី')}
                  onChange={(e) => setSelectedRole(e.target.value)}>
                  {data.assignable_roles.map((role) => <option key={role} value={role}>{roleName(role)}</option>)}
                </SelectField>
              </div>
              {selectedRole && (
                <small className="wide select-hint" role="status">
                  <Info size={16} aria-hidden="true" />
                  {t('Access scope', 'វិសាលភាពសិទ្ធិ')} · {Object.hasOwn(data.role_departments, selectedRole)
                    ? data.departments.find((d) => d.id === data.role_departments[selectedRole])?.name ?? '—'
                    : t('All departments')}
                </small>
              )}
              {(roleAccess.includes('view:payroll') || roleAccess.includes('locations')) && (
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
          {kind === 'editLeave' && r && <LeaveFields today={today} request={r} />}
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
          {kind === 'payroll' && r && <PayrollFields day={day} salary={r.salary} />}
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <footer>
          {kind === 'member' && member && !removing && (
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
          {kind === 'delete-position' ? (
            <button className="primary confirm-removal" disabled={busy || !position || position.count > 0}>{t('Delete employee role')}</button>
          ) : kind === 'delete-department' ? (
            <button className="primary confirm-removal" disabled={busy || !dept || dept.count > 0}>{t('Delete department')}</button>
          ) : kind === 'delete-role' ? (
            <button className="primary confirm-removal" disabled={busy || roleInUse}>{t('Delete role')}</button>
          ) : removing ? (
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
              {busy ? '…' : t(['user', 'user-password', 'archive', 'role'].includes(kind) && !originalRole ? title : 'Save')}
            </button>
          )}
        </footer>
      </form>
    </dialog>
  )
}
