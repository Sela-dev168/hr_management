import { KeyRound, LockKeyhole, Pencil, Search, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { Person } from '@/components/ui'
import { useText } from '@/i18n/useText'
import type { Company, DialogState, Overview, Session } from '@/types'

type Props = {
  company: Company
  user: NonNullable<Session['user']>
  data: Overview
  open: (dialog: DialogState) => void
}

export default function UserManagement({ company, user, data, open }: Props) {
  const t = useText()
  const [search, setSearch] = useState('')
  const [role, setRole] = useState('')
  const assignableRoles = data.assignable_roles
  const manage = assignableRoles.length > 0 && !company.demo
  const canViewUsers = data.actions.includes('view:users')
  const members = canViewUsers ? data.members : [{ ...user, user_id: user.id, role: data.role }]
  const query = search.trim().toLowerCase()
  const filtered = members.filter((m) =>
    (!role || m.role === role) && [m.name, m.email, m.role, t(m.role)].some((v) => v.toLowerCase().includes(query)),
  )
  const roles = manage ? Object.keys(data.role_permissions) : [...new Set(members.map((member) => member.role))]
  return (
    <section className="access">
      <div className="split">
        <h2 className="row" id="access-title">
          {canViewUsers ? t('User accounts', 'គណនីអ្នកប្រើប្រាស់') : t('My account', 'គណនីរបស់ខ្ញុំ')}
          <span className="badge">{members.length}</span>
        </h2>
        {manage && (
          <div className="row account-actions">
            <button className="secondary" onClick={() => open({ kind: 'member' })}>
              <KeyRound size={16} />
              {t('Grant access')}
            </button>
            {data.actions.includes('createUser') && (
              <button className="primary" onClick={() => open({ kind: 'user' })}>
                <UserPlus size={17} />
                {t('Create user')}
              </button>
            )}
          </div>
        )}
      </div>
      {canViewUsers && (
        <div className="user-filters">
          <label className="search">
            <Search size={17} />
            <input
              type="search"
              placeholder={t('Search by name or email…', 'ស្វែងរកតាមឈ្មោះ ឬអ៊ីមែល…')}
              aria-label={t('Search users', 'ស្វែងរកអ្នកប្រើប្រាស់')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <select aria-label={t('Role')} value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="">{t('All roles', 'គ្រប់តួនាទី')}</option>
            {roles.map((r) => <option key={r} value={r}>{t(r)}</option>)}
          </select>
        </div>
      )}
      <table aria-labelledby="access-title">
        <thead>
          <tr>
            <th scope="col">{t('Account', 'គណនី')}</th>
            <th scope="col">Gmail</th>
            <th scope="col">{t('Role', 'តួនាទី')}</th>
            <th scope="col">{t('Action', 'សកម្មភាព')}</th>
          </tr>
        </thead>
        <tbody>
          {filtered.map((member) => (
            <tr key={member.user_id}>
              <td><Person name={member.name} /></td>
              <td className="account-email" dir="ltr">{member.email}</td>
              <td><span className="badge" data-role={member.role}>{t(member.role)}</span></td>
              <td>
                {!manage || !assignableRoles.includes(member.role) ? (
                  <span
                    className="locked"
                    title={!manage ? t('Read only', 'មើលបានតែប៉ុណ្ណោះ') : t(member.role === 'SuperAdmin'
                      ? 'SuperAdmin access cannot be changed.'
                      : 'Only the SuperAdmin can manage admins.')}
                  >
                    <LockKeyhole size={15} />
                    {t('Locked', 'ចាក់សោ')}
                  </span>
                ) : (
                  <button
                    className="link"
                    aria-label={t('Edit access') + ' · ' + member.name}
                    onClick={() => open({ kind: 'member', member })}
                  >
                    <Pencil size={14} />
                    {t('Edit access')}
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!filtered.length && <p className="empty">{t('No results')}</p>}
    </section>
  )
}
