import { ChevronDown, type LucideIcon } from 'lucide-react'
import type { ComponentPropsWithoutRef } from 'react'

type Props = ComponentPropsWithoutRef<'select'> & {
  label: string
  icon: LucideIcon
  placeholder: string
}

export default function SelectField({ label, icon: Icon, placeholder, children, ...props }: Props) {
  return (
    <label className="select-field">
      {label}
      <span className="select-control">
        <Icon aria-hidden="true" size={17} />
        <select {...props}>
          <option value="" disabled hidden>{placeholder}</option>
          {children}
        </select>
        <ChevronDown aria-hidden="true" size={16} />
      </span>
    </label>
  )
}
