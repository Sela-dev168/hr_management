import { useText } from '@/i18n/useText'

export function Avatar({ name, photo }: { name: string; photo?: string }) {
  if (photo) return <img className="avatar" src={photo} alt="" loading="lazy" />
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
export function Person({ name, sub, photo }: { name: string; sub?: string; photo?: string }) {
  return (
    <div className="person">
      <Avatar name={name} photo={photo} />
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
