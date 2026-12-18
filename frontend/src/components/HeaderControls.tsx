import { Bell, ChevronDown, Globe2, LogOut } from 'lucide-react'
import { useContext, type ReactNode } from 'react'
import { usePopup } from '@/hooks/usePopup'
import { Khmer, useText } from '@/i18n/useText'
import { NotificationPanel, type NotificationProps } from './NotificationPanel'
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
  photo?: string
  sub: string
  children: ReactNode
  signOut: () => void
  disabled?: boolean
}

export function Notifications({ refresh, ...props }: NotificationProps & { refresh: () => void }) {
  const t = useText()
  const { data } = props
  const { open, setOpen, popup, trigger } = usePopup()
  const title = t('Notifications', 'ការជូនដំណឹង')
  const pending = t('Pending') + ' · ' + data.pending

  function close() {
    setOpen(false)
    trigger.current?.focus()
  }

  return (
    <div ref={popup} className="popup notifications">
      <button
        ref={trigger}
        className="bell icon"
        aria-label={title + ' · ' + pending}
        aria-expanded={open}
        aria-controls={open ? 'notification-panel' : undefined}
        onClick={() => {
          if (!open) refresh()
          setOpen(!open)
        }}
      >
        <Bell size={20} />
        {data.pending > 0 && <span className="unread-count">{data.pending > 99 ? '99+' : data.pending}</span>}
      </button>
      {open && <NotificationPanel {...props} title={title} close={close} />}
    </div>
  )
}

export function AccountMenu({ name, sub, photo, children, signOut, disabled }: AccountMenuProps) {
  const t = useText()
  const { open, setOpen, popup, trigger } = usePopup()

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
        <Person name={name} sub={sub} photo={photo} />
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
