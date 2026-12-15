import {
  CalendarCheck, Clock3, Crown, Eye, LockKeyhole, RotateCcw, Save, ShieldCheck, UserCog, Users, Wallet,
} from 'lucide-react'
import { useState } from 'react'
import { api, prefix } from '@/api/client'
import { useText } from '@/i18n/useText'
import type { Company, Overview } from '@/types'

const icons = { SuperAdmin: Crown, Admin: ShieldCheck, HR: Users, Manager: CalendarCheck, 'Attendance Officer': Clock3, Viewer: Eye }

type Props = {
  company: Company
  data: Overview
  token: string
  saved: (role: string, permissions: string[]) => void
}

function sameSet(a: string[], b: string[]) {
  return a.length === b.length && a.every((item) => b.includes(item))
}

export default function RolePermission({ company, data, token, saved }: Props) {
  const t = useText()
  const [saving, setSaving] = useState(false)
  const [role, setRole] = useState(data.editable_roles[0] ?? data.role)
  const [drafts, setDrafts] = useState<Record<string, string[]>>({})
  const [error, setError] = useState('')
  const current = data.role_permissions[role]
  const selected = drafts[role] ?? current
  const editable = !company.demo && data.editable_roles.includes(role)
  const dirty = !sameSet(selected, current)
  const rules = data.permission_dependencies
  const groups = [
    {
      name: t('User Management'), icon: UserCog,
      options: [
        ['view:users', t('View all company accounts, emails and roles', 'មើលគណនី អ៊ីមែល និងតួនាទីទាំងអស់ក្នុងក្រុមហ៊ុន')],
      ],
    },
    {
      name: t('Employees and departments', 'បុគ្គលិក និងផ្នែក'), icon: Users,
      options: [
        ['view:employees', t('View employee profiles', 'មើលព័ត៌មានបុគ្គលិក')],
        ['employee', t('Add and edit employees and logins', 'បន្ថែម កែបុគ្គលិក និងគណនីបុគ្គលិក')],
        ['archive', t('Archive employees', 'ដាក់បុគ្គលិកក្នុងបណ្ណសារ')],
        ['department', t('Add and edit departments', 'បន្ថែម និងកែផ្នែក')],
      ],
    },
    {
      name: t('Attendance'), icon: Clock3,
      options: [
        ['view:attendance', t('View attendance', 'មើលវត្តមាន')],
        ['attendance', t('Record and edit attendance', 'កត់ត្រា និងកែវត្តមាន')],
        ['locations', t('View check-in and check-out locations', 'មើលទីតាំងចុះម៉ោងចូល និងចេញ')],
      ],
    },
    {
      name: t('Leave requests'), icon: CalendarCheck,
      options: [
        ['view:leaves', t('View leave requests', 'មើលសំណើសុំច្បាប់')],
        ['leaves', t('Request leave for employees', 'ស្នើសុំច្បាប់ជំនួសបុគ្គលិក')],
        ['decision', t('Approve and reject requests', 'អនុម័ត និងបដិសេធសំណើ')],
      ],
    },
    {
      name: t('Payroll'), icon: Wallet,
      options: [
        ['view:payroll', t('View salaries and payroll', 'មើលប្រាក់ខែ និងបញ្ជីប្រាក់ខែ')],
        ['payroll', t('Record pay and set salaries when editing employees', 'កត់ត្រាប្រាក់បើក និងកំណត់ប្រាក់ខែពេលកែបុគ្គលិក')],
      ],
    },
  ]

  function change(next: string[]) {
    setError('')
    setDrafts((previous) => {
      const copy = { ...previous }
      if (sameSet(next, current)) delete copy[role]
      else copy[role] = next
      return copy
    })
  }

  function toggle(key: string, enabled: boolean) {
    const next = new Set(selected)
    function update(permission: string) {
      if (next.has(permission) === enabled) return
      if (enabled) {
        next.add(permission)
        rules[permission].forEach(update)
      } else {
        next.delete(permission)
        for (const [item, dependencies] of Object.entries(rules)) {
          if (dependencies.includes(permission)) update(item)
        }
      }
    }
    update(key)
    change([...next])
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
        <h2>{t('Roles', 'តួនាទី')}</h2>
        <div>
          {Object.keys(data.role_permissions).map((name) => {
            const Icon = icons[name as keyof typeof icons] ?? Users
            return (
              <button
                key={name}
                disabled={saving}
                aria-pressed={name === role}
                onClick={() => { setRole(name); setError('') }}
              >
                <span className="symbol" data-role={name}><Icon size={18} /></span>
                <span>{t(name)}{drafts[name] && ' *'}</span>
                {!data.editable_roles.includes(name) || company.demo
                  ? <LockKeyhole size={14} />
                  : <span className="badge">{data.members.filter((m) => m.role === name).length}</span>}
              </button>
            )
          })}
        </div>
      </section>
      <section className="permission-editor">
        <div className="split">
          <h2>{t(role)}</h2>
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
            'Changes apply to everyone with this role. Required permissions are selected automatically.',
            'ការកែប្រែមានប្រសិទ្ធភាពលើគ្រប់គណនីដែលមានតួនាទីនេះ។ ប្រព័ន្ធនឹងជ្រើសសិទ្ធិដែលចាំបាច់ឱ្យដោយស្វ័យប្រវត្តិ។',
          ) : data.actions.includes('settings') ? t(
            'SuperAdmin and Admin have full access. Only the SuperAdmin can grant or revoke admin access.',
            'SuperAdmin និង Admin មានសិទ្ធិពេញលេញ។ មានតែ SuperAdmin អាចផ្ដល់ ឬដកសិទ្ធិ Admin។',
          ) : t('Your permissions are managed by the SuperAdmin or an Admin.', 'SuperAdmin ឬ Admin ជាអ្នកកំណត់សិទ្ធិរបស់អ្នក។')}
        </p>
        <div className="permission-grid">
          {groups.map(({ name, icon: Icon, options }) => (
            <fieldset key={name} disabled={saving || !editable}>
              <legend><span className="row"><Icon size={17} />{name}</span></legend>
              {options.map(([key, label]) => (
                <label key={key}>
                  <input type="checkbox" value={key} checked={selected.includes(key)}
                    onChange={(e) => toggle(key, e.target.checked)} />
                  {label}
                </label>
              ))}
            </fieldset>
          ))}
        </div>
        <small>{t(
          'All roles can see dashboard totals, department names and summary reports.',
          'គ្រប់តួនាទីអាចមើលចំនួនសរុបលើផ្ទាំងគ្រប់គ្រង ឈ្មោះផ្នែក និងរបាយការណ៍សង្ខេប។',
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
