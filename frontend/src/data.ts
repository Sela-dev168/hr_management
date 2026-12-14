import { createContext, useContext } from 'react'

export type Section =
  | 'dashboard'
  | 'employees'
  | 'departments'
  | 'attendance'
  | 'leaves'
  | 'payroll'
  | 'users'
  | 'reports'
  | 'settings'
export type Company = { id: number; name: string; demo: boolean; role: string }
export type EmployeeProfile = {
  demo: boolean
  joined: string
  name: string
  position: string
  company: string
  company_id: number
  day: string
  now: string
  on_leave: boolean
  notifications: {
    id: number
    type: string
    start: string
    end: string
    status: 'Approved' | 'Rejected'
    decided_at: string
  }[]
  history: {
    attendance_id: number
    day: string
    number: number
    check_in: string | null
    check_out: string | null
    status: string
  }[]
}
export type Session = {
  employee?: EmployeeProfile
  user?: { id: number; name: string; email: string }
  companies: Company[]
  token: string
  demo: boolean
}
export type Dept = { id: number; name: string; count: number }
export type Row = {
  login_status?: 'Active' | 'None'
  id: number
  name: string
  position: string
  department: string
  email: string
  phone: string
  joined: string
  department_id: number
  archived?: string
  salary: number
  status: string
  check_in?: string
  check_out?: string
  attendance_id?: number
  number?: number
  session_count?: number
  day?: string
  type: string
  start: string
  end: string
  reason: string
  employee_id: number
  bonus: number
  base: number
  net: number
  deductions: number
}
export type List<T = Row> = { data: T[]; total: number; last_page: number; current_page: number }
export type Day = {
  day: string
  total: number
  present: number
  absent: number
  leave: number
  late: number
}
export type Overview = {
  role: string
  actions: string[]
  assignable_roles: string[]
  editable_roles: string[]
  role_permissions: Record<string, string[]>
  permission_defaults: Record<string, string[]>
  permission_dependencies: Record<string, string[]>
  departments: Dept[]
  days: Day[]
  pending: number
  request_total: number
  requests: Row[]
  recent: Row[]
  members: { name: string; email: string; role: string; user_id: number }[]
}
export type DialogState = {
  kind:
    | 'department'
    | 'employee'
    | 'attendance'
    | 'leaves'
    | 'payroll'
    | 'decision'
    | 'archive'
    | 'member'
    | 'user'
    | 'settings'
  row?: Row
  search?: string
  dept?: Dept
  member?: Overview['members'][number]
}
export type FormValues = Record<string, string | number>
export const Khmer = createContext(false)
export function useText() {
  const kh = useContext(Khmer)
  return (en: string, km?: string) => (kh ? km || words[en] || en : en)
}
const words: Record<string, string> = {
  'Check your name, email and password.': 'សូមពិនិត្យឈ្មោះ អ៊ីមែល និងពាក្យសម្ងាត់។',
  'Password must be at most 72 bytes.': 'ពាក្យសម្ងាត់មិនអាចលើសពី ៧២ បៃបានទេ។',
  'Attendance is unavailable today.': 'មិនអាចកត់វត្តមាននៅថ្ងៃនេះបានទេ។',
  'Attendance already recorded.': 'បានកត់ត្រាវត្តមានរួចហើយ។',
  'Time not recorded. Open the site over HTTPS or localhost to share your location.':
    'មិនបានកត់ម៉ោងទេ។ សូមបើកគេហទំព័រតាម HTTPS ឬ localhost ដើម្បីភ្ជាប់ទីតាំង។',
  'Time not recorded. Use a browser that supports location sharing.':
    'មិនបានកត់ម៉ោងទេ។ សូមប្រើកម្មវិធីរុករកដែលអាចចែករំលែកទីតាំងបាន។',
  'Time not recorded. Allow location access for this site and try again.':
    'មិនបានកត់ម៉ោងទេ។ សូមអនុញ្ញាតឱ្យគេហទំព័រនេះប្រើទីតាំង រួចសាកល្បងម្ដងទៀត។',
  'Time not recorded. Turn on location services and try again.':
    'មិនបានកត់ម៉ោងទេ។ សូមបើកសេវាទីតាំងលើឧបករណ៍ រួចសាកល្បងម្ដងទៀត។',
  'Check in cannot precede the previous check-out.': 'ម៉ោងចូលថ្មីមិនអាចមុនម៉ោងចេញលើកមុនទេ។',
  'Times must not overlap another session.': 'ម៉ោងចូលចេញមិនអាចជាន់គ្នាជាមួយលើកផ្សេងទេ។',
  'View details': 'មើលលម្អិត',
  Session: 'លើកទី',
  'Check out requires an earlier open check-in today.': 'ម៉ោងចេញត្រូវនៅក្រោយម៉ោងចូលថ្ងៃនេះ។',
  Dashboard: 'ផ្ទាំងគ្រប់គ្រង',
  Employees: 'បុគ្គលិក',
  Departments: 'ផ្នែក',
  Attendance: 'វត្តមាន',
  'Leave requests': 'សំណើសុំច្បាប់',
  'Leave dates overlap another request.': 'កាលបរិច្ឆេទនេះជាន់គ្នានឹងសំណើដែលកំពុងរង់ចាំ ឬបានអនុម័តរួច។',
  'Attendance conflicts with leave dates.': 'បុគ្គលិកបានកត់វត្តមានក្នុងអំឡុងថ្ងៃសុំច្បាប់នេះ។',
  Payroll: 'បញ្ជីប្រាក់ខែ',
  Reports: 'របាយការណ៍',
  'User Management': 'គ្រប់គ្រងអ្នកប្រើប្រាស់',
  Settings: 'ការកំណត់',
  Present: 'វត្តមាន',
  Late: 'យឺត',
  Absent: 'អវត្តមាន',
  'On leave': 'សម្រាកច្បាប់',
  Unmarked: 'មិនទាន់កត់ត្រា',
  Approved: 'បានអនុម័ត',
  Rejected: 'បានបដិសេធ',
  Pending: 'រង់ចាំ',
  Active: 'កំពុងធ្វើការ',
  Archived: 'បានរក្សាទុក',
  Recorded: 'បានកត់ត្រា',
  Annual: 'ប្រចាំឆ្នាំ',
  Sick: 'ឈឺ',
  Personal: 'ផ្ទាល់ខ្លួន',
  Unpaid: 'ឥតប្រាក់ខែ',
  Parental: 'មាតុបិតា',
  Owner: 'ម្ចាស់ក្រុមហ៊ុន',
  Admin: 'អ្នកគ្រប់គ្រងប្រព័ន្ធ',
  Viewer: 'អ្នកមើល',
  HR: 'ធនធានមនុស្ស',
  Manager: 'អ្នកគ្រប់គ្រង',
  'Attendance Officer': 'អ្នកគ្រប់គ្រងវត្តមាន',
  Remove: 'ដកសិទ្ធិ',
  'Add employee': 'បន្ថែមបុគ្គលិក',
  'Add department': 'បន្ថែមផ្នែក',
  'New request': 'ស្នើសុំច្បាប់',
  'View all': 'មើលទាំងអស់',
  Name: 'ឈ្មោះ',
  'Company name': 'ឈ្មោះក្រុមហ៊ុន',
  Email: 'អ៊ីមែល',
  Password: 'ពាក្យសម្ងាត់',
  Department: 'ផ្នែក',
  Position: 'តួនាទី',
  Phone: 'ទូរស័ព្ទ',
  'Start date': 'ថ្ងៃចាប់ផ្ដើម',
  'End date': 'ថ្ងៃបញ្ចប់',
  Employee: 'បុគ្គលិក',
  Status: 'ស្ថានភាព',
  Type: 'ប្រភេទ',
  Reason: 'មូលហេតុ',
  Date: 'កាលបរិច្ឆេទ',
  Dates: 'កាលបរិច្ឆេទ',
  'Check in': 'ម៉ោងចូល',
  'Check out': 'ម៉ោងចេញ',
  'Base salary': 'ប្រាក់ខែគោល',
  Bonus: 'ប្រាក់បន្ថែម',
  Deductions: 'ប្រាក់កាត់',
  'Net pay': 'ប្រាក់សុទ្ធ',
  Review: 'ពិនិត្យ',
  Edit: 'កែប្រែ',
  Save: 'រក្សាទុក',
  Cancel: 'បោះបង់',
  Archive: 'រក្សាទុកក្នុងបណ្ណសារ',
  'Sign in': 'ចូលគណនី',
  'Sign out': 'ចាកចេញ',
  'Search employees…': 'ស្វែងរកបុគ្គលិក…',
  'No results': 'គ្មានទិន្នន័យ',
  'Record pay': 'កត់ត្រាប្រាក់ខែ',
  'All departments': 'គ្រប់ផ្នែក',
  'All statuses': 'គ្រប់ស្ថានភាព',
  Role: 'សិទ្ធិ',
  'Loading…': 'កំពុងផ្ទុក…',
  'Edit employee': 'កែប្រែបុគ្គលិក',
  'Edit department': 'កែប្រែផ្នែក',
  'Grant access': 'ផ្ដល់សិទ្ធិ',
  'Create user': 'បង្កើតអ្នកប្រើប្រាស់',
  'User created': 'បានបង្កើតអ្នកប្រើប្រាស់',
  'This email already has a management account. Use Grant access instead.': 'អ៊ីមែលនេះមានគណនីគ្រប់គ្រងរួចហើយ។ សូមប្រើ «ផ្ដល់សិទ្ធិ»។',
  'Edit access': 'កែសិទ្ធិ',
  'Rename company': 'កែឈ្មោះក្រុមហ៊ុន',
  'Choose another registered account.': 'សូមប្រើអ៊ីមែលគណនីផ្សេងដែលមានក្នុងប្រព័ន្ធរួចហើយ។',
  'Access changed. Reopen the account list and try again.': 'សិទ្ធិបានផ្លាស់ប្ដូរ។ សូមបើកបញ្ជីគណនីឡើងវិញ ហើយសាកម្ដងទៀត។',
  'Owner access cannot be changed.': 'មិនអាចកែ ឬដកសិទ្ធិម្ចាស់ក្រុមហ៊ុនបានទេ។',
  'Only the owner can manage admins.': 'មានតែម្ចាស់ក្រុមហ៊ុនទេដែលអាចគ្រប់គ្រងសិទ្ធិ Admin បាន។',
}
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
export const money = (n: number) =>
  Number(n).toLocaleString('en-US', { style: 'currency', currency: 'USD' })
export const colors = ['#3568f6', '#19bfad', '#9567ed', '#ffb345', '#fb788f', '#55abc8']
export async function api<T>(path: string, body?: FormValues | { role: string; permissions: string[] }, token?: string): Promise<T> {
  const response = await fetch('/api/' + path, {
    method: body ? 'POST' : 'GET',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'X-CSRF-TOKEN': token || '',
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  if (response.status === 419 || (response.status === 401 && path !== 'login')) location.reload()
  const result = await response.json()
  if (!response.ok)
    throw Error(
      response.status >= 500
        ? 'Server error. Please try again.'
        : (Object.values(result.errors || {}).flat()[0] as string) || result.message,
    )
  return result
}
export const prefix = (id: number) => 'companies/' + id + '/'
export function csv(rows: (number | string)[][], filename: string) {
  const output = rows
    .map((row) =>
      row
        .map(
          (v) =>
            '"' +
            String(v ?? '')
              .replace(/^[=+@\-\t\r]/, "'$&")
              .replaceAll('"', '""') +
            '"',
        )
        .join(','),
    )
    .join('\r\n')
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob(['\uFEFF', output], { type: 'text/csv;charset=utf-8' }))
  link.download = filename + '.csv'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
