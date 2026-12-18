import { CalendarCheck, Clock3, Network, UserCog, Users, Wallet } from 'lucide-react'
import { useText } from '@/i18n/useText'
import type { Overview } from '@/types'

type Props = {
  rules: Overview['permission_dependencies']
  selected: string[]
  departmentScoped?: boolean
  disabled: boolean
  change: (permissions: string[]) => void
}

export default function PermissionFields({ rules, selected, departmentScoped, disabled, change }: Props) {
  const t = useText()
  const groups = [
    {
      name: t('User Management'), icon: UserCog,
      options: [
        ['view:users', t('View user accounts, emails and roles', 'មើលគណនី អ៊ីមែល និងតួនាទីអ្នកប្រើប្រាស់')],
        ['editProfile', t('Edit own name and profile photo', 'កែឈ្មោះ និងរូបភាពគណនីផ្ទាល់ខ្លួន')],
      ],
    },
    {
      name: t('Employees'), icon: Users,
      options: [
        ['view:employees', t('View employee profiles', 'មើលព័ត៌មានបុគ្គលិក')],
        ['employee', t('Add and edit employees and logins', 'បន្ថែម កែបុគ្គលិក និងគណនីបុគ្គលិក')],
        ['archive', t('Archive employees', 'ដាក់បុគ្គលិកក្នុងបណ្ណសារ')],
      ],
    },
    {
      name: t('Departments & Roles'), icon: Network,
      options: [
        ['createDepartment', t('Create department', 'បង្កើតផ្នែក')],
        ['department', departmentScoped
          ? t('Rename the assigned department', 'កែឈ្មោះផ្នែកដែលបានកំណត់')
          : t('Rename departments', 'កែឈ្មោះផ្នែក')],
        ['createPosition', t('Create employee role')],
        ['updatePosition', t('Edit employee role')],
        ['deletePosition', t('Delete employee role')],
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
        ['editLeave', t('Edit pending leave requests', 'កែសំណើសុំច្បាប់ដែលកំពុងរង់ចាំ')],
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

  return (
    <div className="permission-grid">
      {groups.map(({ name, icon: Icon, options }) => (
        <fieldset key={name} disabled={disabled}>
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
  )
}
