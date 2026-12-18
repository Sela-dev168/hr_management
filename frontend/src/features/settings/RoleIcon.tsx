import { CalendarCheck, Clock3, Crown, Eye, Pencil, ShieldCheck, Users } from 'lucide-react'

const icons = { SuperAdmin: Crown, Admin: ShieldCheck, HR: Users, Manager: CalendarCheck, 'Attendance Officer': Clock3, Editor: Pencil, Viewer: Eye }

export default function RoleIcon({ role }: { role: string }) {
  const Icon = Object.hasOwn(icons, role) ? icons[role as keyof typeof icons] : ShieldCheck
  return <span className="symbol" data-role={role}><Icon size={18} /></span>
}
