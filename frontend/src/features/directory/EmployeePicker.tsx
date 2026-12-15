import { useEffect, useState } from 'react'
import { api, prefix } from '@/api/client'
import { Person } from '@/components/ui'
import { useText } from '@/i18n/useText'
import type { List, Row } from '@/types'

export default function EmployeePicker({ company }: { company: number }) {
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
