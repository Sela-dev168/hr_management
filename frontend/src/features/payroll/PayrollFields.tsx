import { useState } from 'react'
import { useText } from '@/i18n/useText'
import { money } from '@/utils/format'

export default function PayrollFields({ salary, day }: { salary: number; day: string }) {
  const t = useText()
  const [bonus, setBonus] = useState(0)
  const [deductions, setDeductions] = useState(0)

  return (
    <>
      <p className="wide">
        {day.slice(0, 7)} · {t('Base salary')} {money(salary)}
      </p>
      <label>
        {t('Bonus')}
        <input
          type="number"
          min="0"
          step=".01"
          required
          name="bonus"
          defaultValue={0}
          onChange={(e) => setBonus(Number(e.target.value))}
        />
      </label>
      <label>
        {t('Deductions')}
        <input
          type="number"
          min="0"
          step=".01"
          required
          name="deductions"
          defaultValue={0}
          onChange={(e) => setDeductions(Number(e.target.value))}
        />
      </label>
      <strong className="wide">
        {t('Net pay')} · {money(Number(salary) + bonus - deductions)}
      </strong>
      <small className="wide">
        {t(
          'Final record only. No automatic tax calculation or payment.',
          'កត់ត្រាចុងក្រោយតែប៉ុណ្ណោះ។ មិនគណនាពន្ធ ឬផ្ទេរប្រាក់ស្វ័យប្រវត្តិទេ។',
        )}
      </small>
    </>
  )
}
