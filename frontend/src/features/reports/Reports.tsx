import { Download } from 'lucide-react'
import { useText } from '@/i18n/useText'
import type { Day } from '@/types'
import { csv } from '@/utils/csv'

export default function Reports({ days }: { days: Day[] }) {
  const t = useText()
  const columns = ['Date', 'Employees', 'Present', 'Late', 'On leave', 'Absent'].map((v) => t(v))
  const values = days
    .slice()
    .reverse()
    .map((d) => [d.day, d.total, d.present, d.late, d.leave, d.absent])
  return (
    <section>
      <div className="split">
        <h2>{t('Last 14 days', '១៤ ថ្ងៃចុងក្រោយ')}</h2>
        <button className="secondary" onClick={() => csv([columns, ...values], 'attendance')}>
          <Download size={16} /> CSV
        </button>
      </div>
      <p>
        {t(
          'Present includes late arrivals. Unmarked attendance is excluded.',
          'វត្តមានរួមទាំងអ្នកមកយឺត ហើយមិនរាប់អ្នកដែលមិនទាន់កត់ត្រាទេ។',
        )}
      </p>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c}>{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {values.map((row) => (
              <tr key={row[0]}>
                {row.map((cell, i) => (
                  <td key={i}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
