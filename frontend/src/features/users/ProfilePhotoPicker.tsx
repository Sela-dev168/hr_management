import { Camera, UserRound } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Avatar } from '@/components/ui'
import { useText } from '@/i18n/useText'

// Undefined keeps the current photo. Null explicitly removes it.
export type PhotoSelection = { file: File; url: string } | null | undefined

type Props = {
  name?: string
  current?: string
  value: PhotoSelection
  busy: boolean
  onChange: (selection: PhotoSelection) => void
  onError: (message: string) => void
}

export default function ProfilePhotoPicker({ name, current, value, busy, onChange, onError }: Props) {
  const t = useText()
  const picker = useRef<HTMLInputElement>(null)
  const photo = value === null ? undefined : value?.url ?? current
  const hint = t('JPG, PNG or WebP · Up to 2 MB', 'JPG, PNG ឬ WebP · ទំហំអតិបរមា 2 MB')

  useEffect(() => () => {
    if (value) URL.revokeObjectURL(value.url)
  }, [value])

  function choose(file?: File) {
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 2 * 1024 * 1024) {
      onError(hint)
      return
    }
    onError('')
    onChange({ file, url: URL.createObjectURL(file) })
  }

  return (
    <div className="wide row profile-photo">
      {photo || name ? <Avatar name={name ?? ''} photo={photo} /> : (
        <span className="avatar"><UserRound size={32} /></span>
      )}
      <div>
        <input ref={picker} hidden type="file" accept="image/jpeg,image/png,image/webp"
          onChange={(e) => {
            choose(e.target.files?.[0])
            e.target.value = ''
          }} />
        <div className="row">
          <button type="button" className="secondary" disabled={busy} onClick={() => picker.current?.click()}>
            <Camera size={16} />{t('Choose photo', 'ជ្រើសរើសរូបភាព')}
          </button>
          {photo && (
            <button type="button" className="danger" disabled={busy} onClick={() => {
              onChange(current ? null : undefined)
              onError('')
            }}>{t('Remove photo', 'ដករូបភាព')}</button>
          )}
          {value === null && <button type="button" className="link" disabled={busy} onClick={() => onChange(undefined)}>{t('Undo', 'ដាក់វិញ')}</button>}
        </div>
        <small>{hint} · ≤ 4096 × 4096 px</small>
      </div>
    </div>
  )
}
