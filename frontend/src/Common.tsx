import { useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronDown, Globe2, LogOut } from 'lucide-react'
import { Khmer, useText } from './data'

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

export function Brand() {
  return (
    <div className="brand">
      <svg width="36" height="36" viewBox="0 0 40 40" fill="none" aria-hidden="true">
        <circle cx="20" cy="20" r="13" stroke="#2e60ed" strokeWidth="7" />
        <path d="M30 6C48 4 19 38 5 33Q-1 31 9 19" stroke="#fff" strokeWidth="5" />
        <path
          d="M30 5C51 1 18 39 5 33Q-1 30 8 21"
          stroke="#4886ff"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <circle cx="34" cy="8" r="4.2" fill="#18c1b4" />
      </svg>
      Orbit<span>HR</span>
    </div>
  )
}
export function Avatar({ name }: { name: string }) {
  const index = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 6
  return (
    <span className={'avatar a' + index}>
      {name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((s) => s[0])
        .join('')
        .toUpperCase()}
    </span>
  )
}
export function Person({ name, sub }: { name: string; sub?: string }) {
  return (
    <div className="person">
      <Avatar name={name} />
      <div>
        <strong>{name}</strong>
        {sub && <small>{sub}</small>}
      </div>
    </div>
  )
}
export function Badge({ status }: { status: string }) {
  const t = useText()
  return <span className={'badge ' + status.replace(' ', '')}>{t(status)}</span>
}
export function Empty() {
  const t = useText()
  return <p className="empty">{t('No results')}</p>
}
