import { ChevronDown, Globe2, LogOut } from 'lucide-react'
import { useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Khmer, useText } from '@/i18n/useText'
import { Person } from './ui'

export function Language({ toggle }: { toggle: () => void }) {
  return (
    <button className="language" onClick={toggle}>
      <Globe2 size={17} />
      {useContext(Khmer) ? 'English' : 'ខ្មែរ'}
    </button>
  )
}

type AccountMenuProps = {
  name: string
  sub: string
  children: ReactNode
  signOut: () => void
  disabled?: boolean
}

export function AccountMenu({ name, sub, children, signOut, disabled }: AccountMenuProps) {
  const t = useText()
  const [open, setOpen] = useState(false)
  const popup = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    const outside = (event: Event) => {
      if (!popup.current?.contains(event.target as Node)) setOpen(false)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        trigger.current?.focus()
      }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [open])

  return (
    <div ref={popup} className="popup">
      <button
        ref={trigger}
        className="profile"
        onClick={() => setOpen(!open)}
        aria-label={t('Account', 'គណនី') + ' · ' + name}
        aria-expanded={open}
        title={name + ' · ' + sub}
      >
        <Person name={name} sub={sub} />
        <ChevronDown size={16} />
      </button>
      {open && (
        <div className="dropdown" onClick={() => setOpen(false)}>
          <div className="account-summary">
            <strong>{name}</strong>
            <small>{sub}</small>
          </div>
          {children}
          <button disabled={disabled} onClick={signOut}>
            <LogOut size={16} />
            {t('Sign out')}
          </button>
        </div>
      )}
    </div>
  )
}
