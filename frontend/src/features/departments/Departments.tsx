import { ChevronRight, Pencil, Users } from 'lucide-react'
import { colors } from '@/config/chartColors'
import { useText } from '@/i18n/useText'
import type { DialogState, Overview, Section } from '@/types'

type Props = {
  data: Overview
  open: (dialog: DialogState) => void
  go: (section: Section, filter: string) => void
}

export default function Departments({ data, open, go }: Props) {
  const t = useText()
  return (
    <div className="tiles">
      {data.departments.map((d, i) => (
        <section key={d.id}>
          <div className="split">
            <span
              className="symbol"
              style={{ background: colors[i % colors.length] + '18', color: colors[i % colors.length] }}
            >
              <Users size={20} />
            </span>
            {data.actions.includes('department') && (
              <button
                className="icon"
                aria-label={t('Edit')}
                onClick={() => open({ kind: 'department', dept: d })}
              >
                <Pencil size={17} />
              </button>
            )}
          </div>
          <h2>{d.name}</h2>
          {data.actions.includes('view:employees') ? (
            <button className="link" onClick={() => go('employees', String(d.id))}>
              {d.count} {t('Employees')} <ChevronRight size={15} />
            </button>
          ) : <small>{d.count} {t('Employees')}</small>}
        </section>
      ))}
    </div>
  )
}
