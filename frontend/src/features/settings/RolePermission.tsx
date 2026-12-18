import { LockKeyhole, RotateCcw, Save } from 'lucide-react'
import { useState } from 'react'
import { api, prefix } from '@/api/client'
import { roleName, useText } from '@/i18n/useText'
import type { Company, Overview } from '@/types'
import PermissionFields from './PermissionFields'
import RoleIcon from './RoleIcon'

type Props = {
  initialRole?: string
  company: Company
  data: Overview
  token: string
  saved: (role: string, permissions: string[]) => void
}

function sameSet(a: string[], b: string[]) {
  return a.length === b.length && a.every((item) => b.includes(item))
}

export default function RolePermission({ initialRole, company, data, token, saved }: Props) {
  const t = useText()
  const [saving, setSaving] = useState(false)
  const [selectedRole, setRole] = useState(initialRole ?? data.editable_roles[0] ?? data.role)
  const role = Object.hasOwn(data.role_permissions, selectedRole) ? selectedRole : data.role
  const [drafts, setDrafts] = useState<Record<string, string[]>>({})
  const [error, setError] = useState('')
  const current = data.role_permissions[role]
  const departments = new Map(data.departments.map((d) => [d.id, d.name]))
  const departmentScoped = Object.hasOwn(data.role_departments, role) || (role === data.role && data.department_id != null)
  const selected = Object.hasOwn(drafts, role) ? drafts[role] : current
  const editable = !company.demo && data.editable_roles.includes(role)
  const profileOverride = role === data.role && current.includes('editProfile') !== data.actions.includes('editProfile')
  const dirty = !sameSet(selected, current)

  function change(next: string[]) {
    setError('')
    setDrafts((previous) => {
      const copy = { ...previous }
      if (sameSet(next, current)) delete copy[role]
      else copy[role] = next
      return copy
    })
  }

  async function save() {
    setSaving(true)
    setError('')
    try {
      await api(prefix(company.id) + 'role-permissions', { role, permissions: selected }, token)
      change(current)
      saved(role, selected)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="permissions">
      <section className="role-list">
        <h2>{t('System roles')}</h2>
        <div>
          {Object.keys(data.role_permissions).map((name) => (
            <button
              key={name}
              disabled={saving}
              aria-pressed={name === role}
              onClick={() => { setRole(name); setError('') }}
            >
              <RoleIcon role={name} />
              <span>
                {roleName(name)}{Object.hasOwn(drafts, name) && ' *'}
                {Object.hasOwn(data.role_departments, name) && <small>{departments.get(data.role_departments[name])}</small>}
              </span>
              {!data.editable_roles.includes(name) || company.demo
                ? <LockKeyhole size={14} />
                : <span className="badge">{data.members.filter((m) => m.role === name).length}</span>}
            </button>
          ))}
        </div>
      </section>
      <section className="permission-editor">
        <div className="split">
          <h2>{roleName(role)}</h2>
          {editable ? (
            <button className="primary" disabled={!dirty || saving} onClick={save}>
              <Save size={16} />
              {saving ? '…' : t('Save permissions', 'រក្សាទុកសិទ្ធិ')}
            </button>
          ) : (
            <span className="badge"><LockKeyhole size={13} />{t('Read only', 'មើលបានតែប៉ុណ្ណោះ')}</span>
          )}
        </div>
        <p>
          {editable ? t(
            'These permissions apply to this role. Individual profile settings take priority. Required permissions are selected automatically.',
            'សិទ្ធិទាំងនេះអនុវត្តតាមតួនាទី។ សិទ្ធិកែប្រវត្តិរូបដែលកំណត់តាមគណនីមានអាទិភាព។ ប្រព័ន្ធនឹងជ្រើសសិទ្ធិចាំបាច់ដោយស្វ័យប្រវត្តិ។',
          ) : data.actions.includes('settings') ? t(
            'SuperAdmin and Admin have full access. Only the SuperAdmin can grant or revoke admin access.',
            'SuperAdmin និង Admin មានសិទ្ធិពេញលេញ។ មានតែ SuperAdmin អាចផ្ដល់ ឬដកសិទ្ធិ Admin។',
          ) : t('SuperAdmin and Admin manage system permissions.', 'SuperAdmin និង Admin ជាអ្នកកំណត់សិទ្ធិប្រើប្រាស់ប្រព័ន្ធ។')}
        </p>
        {profileOverride && (
          <p className="notice">
            {data.actions.includes('editProfile')
              ? t('Your account can also edit its name and photo.', 'គណនីរបស់អ្នកមានសិទ្ធិបន្ថែមក្នុងការកែឈ្មោះ និងរូបភាពផ្ទាល់ខ្លួន។')
              : t('Profile editing is disabled for your account.', 'គណនីរបស់អ្នកមិនមានសិទ្ធិកែឈ្មោះ និងរូបភាពផ្ទាល់ខ្លួនទេ។')}
          </p>
        )}
        <PermissionFields rules={data.permission_dependencies} selected={selected} departmentScoped={departmentScoped}
          disabled={saving || !editable} change={change} />
        <small>{t(
          'Permissions, dashboard totals and reports are limited to the departments the user can access.',
          'សិទ្ធិ ទិន្នន័យលើផ្ទាំងគ្រប់គ្រង និងរបាយការណ៍ អនុវត្តតែចំពោះផ្នែកដែលអ្នកប្រើប្រាស់មានសិទ្ធិចូលមើល។',
        )}</small>
        {error && <p className="error" role="alert">{t(error)}</p>}
        {editable && (
          <div className="split permission-tools">
            <button className="link" disabled={saving || sameSet(selected, data.permission_defaults[role])}
              onClick={() => change(data.permission_defaults[role])}>
              <RotateCcw size={14} />{t('Restore defaults', 'ស្ដារសិទ្ធិលំនាំដើម')}
            </button>
            {dirty && <button className="secondary" disabled={saving} onClick={() => change(current)}>
              {t('Discard changes', 'បោះបង់ការកែប្រែ')}
            </button>}
          </div>
        )}
      </section>
    </div>
  )
}
