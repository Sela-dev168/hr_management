import { KeyRound, LockKeyhole, Pencil, Search, ShieldCheck, ShieldPlus, Trash2, UserPlus, Users } from 'lucide-react'
import { useState } from 'react'
import { photoUrl } from '@/api/client'
import { Person } from '@/components/ui'
import RoleIcon from '@/features/settings/RoleIcon'
import { roleName, useText } from '@/i18n/useText'
import type { Company, DialogState, Overview, Session } from '@/types'

type Props = {
  company: Company
  user: NonNullable<Session['user']>
  data: Overview
  open: (dialog: DialogState) => void
}

export function UserManagementActions({ company, data, open }: Omit<Props, 'user'>) {
  const t = useText()
  if (company.demo) return null
  return (
    <>
      {data.actions.includes('createRole') && (
        <button className="primary" onClick={() => open({ kind: 'role' })}>
          <ShieldPlus size={17} />{t('Add user role', 'បន្ថែមតួនាទីអ្នកប្រើប្រាស់')}
        </button>
      )}
      {data.actions.includes('createUser') && data.assignable_roles.length > 0 && (
        <button className="primary" onClick={() => open({ kind: 'user' })}>
          <UserPlus size={17} />{t('Create user')}
        </button>
      )}
    </>
  )
}

export default function UserManagement({ company, user, data, open }: Props) {
  const t = useText()
  const [roles, setRoles] = useState(false)
  const canManageRoles = !company.demo && data.actions.includes('createRole')
  return (
    <>
      {canManageRoles && (
        <div className="access-switch row">
          <button aria-pressed={!roles} onClick={() => setRoles(false)}>
            <Users size={17} />{t('User accounts', 'គណនីអ្នកប្រើប្រាស់')}
          </button>
          <button aria-pressed={roles} onClick={() => setRoles(true)}>
            <ShieldCheck size={17} />{t('System roles')}
          </button>
        </div>
      )}
      {canManageRoles && roles ? <SystemRoles data={data} open={open} />
        : <Accounts company={company} user={user} data={data} open={open} />}
    </>
  )
}

function SystemRoles({ data, open }: Pick<Props, 'data' | 'open'>) {
  const t = useText()
  const departments = new Map(data.departments.map((d) => [d.id, d.name]))
  return (
    <section className="access system-roles">
      <div className="split">
        <h2>{t('System roles')}</h2>
      </div>
      <table>
        <thead>
          <tr>
            <th scope="col">{t('System role')}</th>
            <th scope="col">{t('Department access', 'ផ្នែកដែលអាចចូលប្រើ')}</th>
            <th scope="col">{t('User accounts', 'គណនីអ្នកប្រើប្រាស់')}</th>
            <th scope="col">{t('Permissions', 'សិទ្ធិ')}</th>
            <th scope="col">{t('Action', 'សកម្មភាព')}</th>
          </tr>
        </thead>
        <tbody>
          {Object.entries(data.role_permissions).map(([role, permissions]) => {
            const editable = data.editable_roles.includes(role) && data.actions.includes('updateRole')
            const count = data.members.filter((m) => m.role === role).length
            return (
              <tr key={role}>
                <td><strong className="row"><RoleIcon role={role} />{roleName(role)}</strong></td>
                <td className="account-email">{Object.hasOwn(data.role_departments, role)
                  ? departments.get(data.role_departments[role]) : t('All departments')}</td>
                <td className="account-department">{count} {t(count === 1 ? 'user' : 'users', 'អ្នកប្រើប្រាស់')}</td>
                <td><span className="badge">{permissions.includes('settings') ? t('Full access', 'សិទ្ធិពេញលេញ')
                  : permissions.length + ' ' + t(permissions.length === 1 ? 'permission' : 'permissions', 'សិទ្ធិ')}</span></td>
                <td>
                  {editable ? (
                    <>
                      <button className="icon" title={t('Edit system role')} aria-label={t('Edit system role') + ' · ' + role}
                        onClick={() => open({ kind: 'role', role })}><Pencil size={16} /></button>
                      {data.actions.includes('deleteRole') && (
                        <button className="icon danger" title={t('Delete system role')} aria-label={t('Delete system role') + ' · ' + role}
                          onClick={() => open({ kind: 'delete-role', role })}><Trash2 size={16} /></button>
                      )}
                    </>
                  ) : <LockKeyhole size={15} aria-label={t('Locked', 'ចាក់សោ')} />}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </section>
  )
}

function Accounts({ company, user, data, open }: Props) {
  const t = useText()
  const [search, setSearch] = useState('')
  const [role, setRole] = useState('')
  const assignableRoles = data.assignable_roles
  const manage = assignableRoles.length > 0 && !company.demo
  const canViewUsers = data.actions.includes('view:users')
  const members = canViewUsers ? data.members : [{ ...user, user_id: user.id, role: data.role, department_id: data.department_id }]
  const query = search.trim().toLowerCase()
  const filtered = members.filter((m) =>
    (!role || m.role === role) && [m.name, m.email, m.role, roleName(m.role)]
      .some((v) => v.toLowerCase().includes(query)),
  )
  const roles = manage ? Object.keys(data.role_permissions) : [...new Set(members.map((member) => member.role))]

  function accountAction(member: Overview['members'][number]) {
    if (member.user_id === user.id && data.actions.includes('editProfile') && !company.demo) {
      return (
        <button className="link" onClick={() => open({ kind: 'profile' })}>
          <Pencil size={14} />
          {t('Edit profile', 'កែប្រវត្តិរូប')}
        </button>
      )
    }
    if (manage && assignableRoles.includes(member.role)) {
      return (
        <button
          className="link"
          aria-label={t('Edit access') + ' · ' + member.name}
          onClick={() => open({ kind: 'member', member })}
        >
          <Pencil size={14} />
          {t('Edit access')}
        </button>
      )
    }
    const reason = !manage ? t('Read only', 'មើលបានតែប៉ុណ្ណោះ') : t(member.role === 'SuperAdmin'
      ? 'SuperAdmin access cannot be changed.'
      : 'Only the SuperAdmin can manage admins.')
    return (
      <span className="locked" title={reason}>
        <LockKeyhole size={15} />
        {t('Locked', 'ចាក់សោ')}
      </span>
    )
  }

  return (
    <section className="access">
      <div className="split">
        <h2 className="row" id="access-title">
          {canViewUsers ? t('User accounts', 'គណនីអ្នកប្រើប្រាស់') : t('My account', 'គណនីរបស់ខ្ញុំ')}
          <span className="badge">{members.length}</span>
        </h2>
      </div>
      {canViewUsers && (
        <div className="user-filters">
          <label className="search">
            <Search size={17} />
            <input
              type="search"
              placeholder={t('Name, email or role…', 'ឈ្មោះ អ៊ីមែល ឬតួនាទី…')}
              aria-label={t('Search users', 'ស្វែងរកអ្នកប្រើប្រាស់')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          {manage && (
            <button className="secondary" onClick={() => open({ kind: 'member' })}>
              <KeyRound size={16} />
              {t('Grant access')}
            </button>
          )}
          <select aria-label={t('Role')} value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="">{t('All roles', 'គ្រប់តួនាទី')}</option>
            {roles.map((r) => <option key={r} value={r}>{roleName(r)}</option>)}
          </select>
        </div>
      )}
      <table aria-labelledby="access-title">
        <thead>
          <tr>
            <th scope="col">{t('Account', 'គណនី')}</th>
            <th scope="col">Gmail</th>
            <th scope="col">{t('System role')}</th>
            <th scope="col">{t('Action', 'សកម្មភាព')}</th>
          </tr>
        </thead>
        <tbody>
          {filtered.map((member) => (
            <tr key={member.user_id}>
              <td><Person name={member.name} photo={photoUrl(company.id, member.profile_photo)} /></td>
              <td className="account-email" dir="ltr">{member.email}</td>
              <td><span className="badge" data-role={member.role}>{roleName(member.role)}</span></td>
              <td>{accountAction(member)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!filtered.length && <p className="empty">{t('No results')}</p>}
    </section>
  )
}
