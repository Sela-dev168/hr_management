import { useState } from 'react'
import { useText } from '@/i18n/useText'
import type { Row } from '@/types'

type Props = { today: string; joined?: string; request?: Pick<Row, 'start' | 'end' | 'type' | 'reason'> }

export default function LeaveFields({ today, joined, request }: Props) {
  const t = useText()
  const initial = joined && joined > today ? joined : today
  const [start, setStart] = useState(request?.start ?? initial)
  const [end, setEnd] = useState(request?.end ?? initial)
  return (
    <>
      <label className="wide">
        {t('Leave type', 'ប្រភេទច្បាប់')}
        <select name="type" required defaultValue={request?.type}>
          {['Annual', 'Sick', 'Personal', 'Unpaid', 'Parental'].map((type) => (
            <option value={type} key={type}>
              {t(type)}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t('Start date')}
        <input
          name="start"
          type="date"
          required
          min={joined}
          value={start}
          onChange={(e) => {
            const next = e.target.value
            setStart(next)
            if (next && (next > end || start === end)) setEnd(next)
          }}
        />
      </label>
      <label>
        {t('End date')}
        <input
          name="end"
          type="date"
          required
          min={start || joined}
          value={end}
          onChange={(e) => setEnd(e.target.value)}
        />
      </label>
      <label className="wide">
        {t('Reason (optional)', 'មូលហេតុ (មិនបាច់បំពេញក៏បាន)')}
        <input name="reason" maxLength={250} defaultValue={request?.reason ?? ''} />
      </label>
    </>
  )
}
