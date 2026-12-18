import {
  BriefcaseBusiness, Building2, ChevronDown, ChevronRight, EllipsisVertical, Network, Pencil, Plus,
  Search, SearchX, Trash2, Users,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { api, prefix } from '@/api/client'
import { Avatar } from '@/components/ui'
import { usePopup } from '@/hooks/usePopup'
import { useText } from '@/i18n/useText'
import type { Company, Dept, DialogState, EmployeePosition, Overview, Section } from '@/types'
import './departments.css'

type Props = {
  data: Overview
  company: Company
  initialDepartment: number
  open: (dialog: DialogState) => void
  go: (section: Section, filter: string) => void
}

type DepartmentActionsProps = { dept: Dept; canDelete: boolean; open: Props['open'] }

function DepartmentActions({ dept, canDelete, open }: DepartmentActionsProps) {
  const t = useText()
  const { open: expanded, setOpen, popup, trigger } = usePopup()
  const [above, setAbove] = useState(false)
  const label = t('Department actions', 'សកម្មភាពផ្នែក') + ' · ' + dept.name
  const id = 'department-actions-' + dept.id

  function choose(kind: 'department' | 'delete-department') {
    setOpen(false)
    trigger.current?.focus()
    open({ kind, dept })
  }

  return (
    <div ref={popup} className="popup department-actions">
      <button ref={trigger} className="icon" title={label} aria-label={label}
        aria-expanded={expanded} aria-controls={expanded ? id : undefined}
        onClick={(event) => {
          const { top, bottom } = event.currentTarget.getBoundingClientRect()
          setAbove(window.innerHeight - bottom < 120 && top > 120)
          setOpen(!expanded)
        }}>
        <EllipsisVertical size={20} />
      </button>
      {expanded && (
        <div className={above ? 'dropdown above' : 'dropdown'} id={id}>
          <button onClick={() => choose('department')}><Pencil size={16} />{t('Edit department')}</button>
          {canDelete && (
            <button className="danger" onClick={() => choose('delete-department')}>
              <Trash2 size={16} />{t('Delete department')}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

type RoleListProps = Omit<Props, 'initialDepartment' | 'go'> & { dept: Dept; rows: EmployeePosition[] }
type Employee = { id: number; name: string; position: string }

function RoleList({ data, company, open, dept, rows }: RoleListProps) {
  const t = useText()
  const canEdit = !company.demo && data.actions.includes('updatePosition')
  const canDelete = !company.demo && data.actions.includes('deletePosition')
  const showEmployees = data.actions.includes('view:employees')
  const [employees, setEmployees] = useState<Employee[] | null>([])
  useEffect(() => {
    if (!showEmployees || !dept.count) return
    let active = true
    api<Employee[]>(prefix(company.id) + 'departments/' + dept.id + '/employees')
      .then((list) => { if (active) setEmployees(list) })
      .catch(() => { if (active) setEmployees(null) })
    return () => { active = false }
  }, [company.id, dept, showEmployees])

  if (!rows.length) {
    return (
      <div className="department-no-roles">
        <span className="row"><BriefcaseBusiness size={19} />{t('No roles in this department yet.', 'មិនទាន់មានតួនាទីក្នុងផ្នែកនេះទេ។')}</span>
        {!company.demo && data.actions.includes('createPosition') && (
          <button className="link" onClick={() => open({ kind: 'position', dept })}>
            <Plus size={16} />{t('Create employee role')}
          </button>
        )}
      </div>
    )
  }
  return (
    <table className="department-roles">
      {showEmployees && dept.count > 0 && !employees && (
        <caption className="error">{t('Unable to load employee names.', 'មិនអាចទាញយកឈ្មោះបុគ្គលិកបានទេ។')}</caption>
      )}
      <thead>
        <tr>
          <th scope="col">{t('Employee role')}</th>
          <th scope="col">{t('Employees')}</th>
          {(canEdit || canDelete) && <th scope="col" className="role-actions-cell">{t('Action', 'សកម្មភាព')}</th>}
        </tr>
      </thead>
      <tbody>
        {rows.map((position) => {
          const staff = showEmployees && dept.count && employees ? employees.filter((e) => e.position === position.name) : []
          return (
            <tr key={position.id}>
              <th scope="row">
                <span className="row"><span className="symbol"><BriefcaseBusiness size={17} /></span>{position.name}</span>
              </th>
              <td data-label={t('Employees')}>
                <div className="department-users">
                  <span className="badge">{position.count}</span>
                  {staff.map((employee) => (
                    <span key={employee.id} className="row"><Avatar name={employee.name} />{employee.name}</span>
                  ))}
                </div>
              </td>
              {(canEdit || canDelete) && (
                <td className="role-actions-cell">
                  <div className="role-actions">
                    {canEdit && (
                      <button className="icon" title={t('Edit employee role')} aria-label={t('Edit employee role') + ' · ' + position.name}
                        onClick={() => open({ kind: 'position', dept, position })}><Pencil size={16} /></button>
                    )}
                    {canDelete && (
                      <button className="icon danger" title={t('Delete employee role')} aria-label={t('Delete employee role') + ' · ' + position.name}
                        onClick={() => open({ kind: 'delete-position', dept, position })}><Trash2 size={16} /></button>
                    )}
                  </div>
                </td>
              )}
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

export default function Departments({ data, company, initialDepartment, open, go }: Props) {
  const t = useText()
  const [expanded, setExpanded] = useState<number | null>(initialDepartment || data.departments[0]?.id)
  const targetPanel = useRef<HTMLElement>(null)
  useEffect(() => {
    targetPanel.current?.scrollIntoView({ block: 'start' })
  }, [initialDepartment])
  const [query, setQuery] = useState('')
  const roles = data.employee_positions
  const canAdd = data.actions.includes('createDepartment')

  if (!data.departments.length) {
    return (
      <div className="departments">
        <section className="department-empty">
          <div className="department-tree" aria-hidden="true">
            <Building2 /><Network /><Users /><BriefcaseBusiness />
          </div>
          <h2>{t('No departments yet', 'មិនទាន់មានផ្នែកនៅឡើយទេ')}</h2>
          {canAdd && (
            <>
              <p>{t('Add your first department to organize employees and assign roles.', 'បន្ថែមផ្នែកដំបូង ដើម្បីរៀបចំបុគ្គលិក និងកំណត់តួនាទី។')}</p>
              <button className="primary" onClick={() => open({ kind: 'department' })}>
                <Plus size={17} />{t('Add department')}
              </button>
            </>
          )}
        </section>
      </div>
    )
  }

  const term = query.trim().toLowerCase()
  const departments = data.departments.map((dept) => {
    const nameMatches = dept.name.toLowerCase().includes(term)
    const rows = roles.filter((position) => position.department_id === dept.id &&
      (nameMatches || position.name.toLowerCase().includes(term)))
    return { dept, rows, nameMatches }
  }).filter(({ nameMatches, rows }) => nameMatches || rows.length)
  const active = expanded === null || departments.some(({ dept }) => dept.id === expanded) ? expanded : departments[0]?.dept.id
  const searchLabel = t('Search departments or roles', 'ស្វែងរកផ្នែក ឬតួនាទី')

  return (
    <div className="departments">
      <dl className="department-summary">
        <div><dt><Network size={21} />{t('Departments')}</dt><dd>{data.departments.length}</dd></div>
        <div><dt><BriefcaseBusiness size={21} />{t('Roles', 'តួនាទី')}</dt><dd>{roles.length}</dd></div>
        <div><dt><Users size={21} />{t('Employees')}</dt><dd>{data.departments.reduce((total, dept) => total + dept.count, 0)}</dd></div>
      </dl>
      <section className="department-directory">
        <div className="split department-toolbar">
          <h2>{t('Department list', 'បញ្ជីផ្នែក')}</h2>
          <label className="search">
            <Search size={17} />
            <input type="search" value={query} onChange={(e) => {
              setQuery(e.target.value)
              if (expanded === null) setExpanded(data.departments[0].id)
            }} aria-label={searchLabel} placeholder={searchLabel + '…'} />
          </label>
        </div>
        {!departments.length && (
          <div className="department-no-results">
            <SearchX size={28} />
            {t('No matching departments or roles', 'រកមិនឃើញផ្នែក ឬតួនាទីដែលត្រូវគ្នាទេ')}
            <button className="link" onClick={() => setQuery('')}>{t('Clear search', 'សម្អាតការស្វែងរក')}</button>
          </div>
        )}
        {departments.map(({ dept, rows }) => {
          const isOpen = active === dept.id
          const count = dept.count + ' ' + t(dept.count === 1 ? 'Employee' : 'Employees')
          return (
            <article key={dept.id} className="department-panel" ref={dept.id === initialDepartment ? targetPanel : undefined}>
              <div className="department-heading">
                <h2>
                  <button aria-expanded={isOpen} onClick={() => setExpanded(isOpen ? null : dept.id)}>
                    <span className="symbol"><Network size={21} /></span>
                    <span>{dept.name}</span>
                    <ChevronDown size={17} />
                  </button>
                </h2>
                {data.actions.includes('view:employees') ? (
                  <button className="employee-count" onClick={() => go('employees', String(dept.id))}>
                    <Users size={15} />{count}<ChevronRight size={14} />
                  </button>
                ) : <small className="employee-count"><Users size={15} />{count}</small>}
                <small className="department-role-count">
                  <BriefcaseBusiness size={15} />{rows.length} {t(rows.length === 1 ? 'Role' : 'Roles', 'តួនាទី')}
                </small>
                {data.actions.includes('department') && (
                  <DepartmentActions dept={dept} open={open}
                    canDelete={!company.demo && data.department_id == null && data.actions.includes('deleteDepartment')} />
                )}
              </div>
              {isOpen && <RoleList data={data} company={company} open={open} dept={dept} rows={rows} />}
            </article>
          )
        })}
      </section>
    </div>
  )
}
