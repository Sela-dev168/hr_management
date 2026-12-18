const weekdays = ['អាទិត្យ', 'ចន្ទ', 'អង្គារ', 'ពុធ', 'ព្រហស្បតិ៍', 'សុក្រ', 'សៅរ៍']
const months = [
  'មករា',
  'កុម្ភៈ',
  'មីនា',
  'មេសា',
  'ឧសភា',
  'មិថុនា',
  'កក្កដា',
  'សីហា',
  'កញ្ញា',
  'តុលា',
  'វិច្ឆិកា',
  'ធ្នូ',
]

export function weekday(value: string, kh: boolean) {
  const d = new Date(value + 'T12:00')
  return kh ? weekdays[d.getDay()] : d.toLocaleDateString('en-US', { weekday: 'short' })
}

export function date(value: string, long = false, kh = false) {
  const d = new Date(value + 'T12:00')
  if (kh) {
    const short = d.getDate() + ' ' + months[d.getMonth()]
    return long ? 'ថ្ងៃ' + weekdays[d.getDay()] + ' ទី' + short + ' ' + d.getFullYear() : short
  }
  return d.toLocaleDateString(
    'en-US',
    long
      ? { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }
      : { month: 'short', day: 'numeric' },
  )
}

export function dateRangeWithYear(start: string, end: string, kh: boolean) {
  const format = (value: string) => date(value, false, kh) + (kh ? ' ' : ', ') + value.slice(0, 4)
  return start === end ? format(start) : format(start) + ' – ' + format(end)
}

export const money = (n: number) =>
  Number(n).toLocaleString('en-US', { style: 'currency', currency: 'USD' })
