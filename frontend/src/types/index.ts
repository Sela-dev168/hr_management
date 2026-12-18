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
  user?: { id: number; name: string; email: string; profile_photo?: string | null }
  companies: Company[]
  token: string
  demo: boolean
}

export type Dept = { id: number; name: string; count: number }
export type EmployeePosition = { id: number; department_id: number; name: string; count: number }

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
  department_id: number | null
  actions: string[]
  assignable_roles: string[]
  all_department_user_roles: { role: string; label: string; assignable: boolean }[]
  editable_roles: string[]
  role_permissions: Record<string, string[]>
  role_departments: Record<string, number>
  permission_defaults: Record<string, string[]>
  permission_dependencies: Record<string, string[]>
  departments: Dept[]
  employee_positions: EmployeePosition[]
  days: Day[]
  pending: number
  request_total: number
  requests: Row[]
  recent: Row[]
  members: {
    name: string
    email: string
    role: string
    user_id: number
    department_id: number | null
    profile_photo?: string | null
    profile_access?: 'allow' | 'deny' | null
  }[]
}

export type DialogState = {
  kind:
    | 'department'
    | 'delete-department'
    | 'position'
    | 'delete-position'
    | 'role'
    | 'delete-role'
    | 'employee'
    | 'attendance'
    | 'leaves'
    | 'editLeave'
    | 'payroll'
    | 'decision'
    | 'archive'
    | 'member'
    | 'user'
    | 'user-password'
    | 'profile'
    | 'settings'
  row?: Row
  role?: string
  search?: string
  dept?: Dept
  position?: EmployeePosition
  member?: Overview['members'][number]
}

export type FormValues = Record<string, string | number>
