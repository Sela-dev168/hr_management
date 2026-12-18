import { Building2, Pencil } from 'lucide-react'
import UserManagement from '@/features/users/UserManagement'
import { roleName, useText } from '@/i18n/useText'
import type { Company, DialogState, Overview, Session } from '@/types'
import RolePermission from './RolePermission'

type Props = {
  section: 'users' | 'settings'
  initialRole?: string
  company: Company
  user: NonNullable<Session['user']>
  data: Overview
  token: string
  open: (dialog: DialogState) => void
  saved: (role: string, permissions: string[]) => void
}

export default function Settings({ section, initialRole, company, user, data, token, open, saved }: Props) {
  const t = useText()
  return (
    <div className="settings">
      {company.demo && (
        <p className="notice">
          {t('Shared demo · Use sample data only', 'គណនីសាកល្បងរួម · សូមប្រើតែទិន្នន័យគំរូ')}
        </p>
      )}
      {section === 'settings' && (
        <section className="company-info split">
          <div className="row">
            <span className="symbol"><Building2 size={23} /></span>
            <div>
              <small>{t('Company name')}</small>
              <h2>{company.name}</h2>
            </div>
          </div>
          <div className="row my-role">
            {t('Your role', 'តួនាទីរបស់អ្នក')}
            <span className="badge" data-role={data.role}>{roleName(data.role)}</span>
            {data.department_id != null && <span>· {data.departments[0]?.name}</span>}
          </div>
          {data.actions.includes('settings') && (
            <button className="secondary" onClick={() => open({ kind: 'settings' })}>
              <Pencil size={15} />
              {t('Rename', 'កែឈ្មោះ')}
            </button>
          )}
        </section>
      )}
      <div hidden={section !== 'settings'}>
        <RolePermission initialRole={initialRole} company={company} data={data} token={token} saved={saved} />
      </div>
      {section === 'users' && (
        <UserManagement company={company} user={user} data={data} open={open} />
      )}
    </div>
  )
}
