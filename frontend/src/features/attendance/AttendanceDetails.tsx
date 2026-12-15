import { ExternalLink, MapPin, MapPinOff, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { api } from '@/api/client'
import { Person } from '@/components/ui'
import { useText } from '@/i18n/useText'

type Point = { latitude: number; longitude: number; accuracy: number | null; original_time?: string }
type Details = {
  day: string
  session_no: number
  check_in: string | null
  check_out: string | null
  check_in_location: Point | null
  check_out_location: Point | null
}

function LocationCard({
  label,
  time,
  point,
}: {
  label: string
  time: string | null
  point: Point | null
}) {
  const t = useText()
  const [show, setShow] = useState(false)
  if (!point)
    return (
      <div className="location-card">
        <div className="split">
          <strong>{label}</strong>
          <b>{time || '—'}</b>
        </div>
        <div className="missing-location">
          <MapPinOff size={22} />
          {time ? t('No location recorded', 'គ្មានទិន្នន័យទីតាំង') : t('Not recorded yet', 'មិនទាន់កត់ត្រា')}
        </div>
      </div>
    )
  const { latitude: lat, longitude: lng, accuracy } = point
  const pad = Math.min(0.15, Math.max(0.002, (accuracy || 0) / 60000))
  const bbox = [lng - pad, lat - pad, lng + pad, lat + pad].join(',')
  const query = new URLSearchParams({ bbox, layer: 'mapnik', marker: lat + ',' + lng })
  const link =
    'https://www.openstreetmap.org/?mlat=' + lat + '&mlon=' + lng + '#map=17/' + lat + '/' + lng
  return (
    <div className="location-card">
      <div className="split">
        <strong>{label}</strong>
        <b>{time}</b>
      </div>
      {point.original_time && (
        <small>
          {t('Location recorded at', 'ទីតាំងបានកត់នៅម៉ោង')} {point.original_time}
        </small>
      )}
      <div className="coordinates">
        <MapPin size={17} />{' '}
        <span>
          {lat.toFixed(6)}, {lng.toFixed(6)}
        </span>
        {accuracy !== null && <small>± {Math.round(accuracy)} m</small>}
      </div>
      {show ? (
        <>
          <iframe
            title={label}
            src={'https://www.openstreetmap.org/export/embed.html?' + query}
            referrerPolicy="no-referrer"
          />
          <a className="link row" href={link} target="_blank" rel="noreferrer">
            <ExternalLink size={15} />
            {t('Open full map', 'បើកផែនទីធំ')}
          </a>
        </>
      ) : (
        <button type="button" className="secondary" onClick={() => setShow(true)}>
          <MapPin size={16} />
          {t('View map', 'មើលផែនទី')}
        </button>
      )}
    </div>
  )
}

export default function AttendanceDetails({
  path,
  name,
  close,
}: {
  path: string
  name: string
  close: () => void
}) {
  const t = useText()
  const ref = useRef<HTMLDialogElement>(null)
  const [detail, setDetail] = useState<Details>()
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    ref.current?.showModal()
    api<Details>(path)
      .then((result) => {
        if (active) setDetail(result)
      })
      .catch((e) => {
        if (active) setError(e.message)
      })
    return () => {
      active = false
    }
  }, [path])
  return (
    <dialog ref={ref} className="attendance-detail" onCancel={close} aria-labelledby="detail-title">
      <div className="split">
        <h2 id="detail-title">{t('Attendance details', 'ព័ត៌មានលម្អិតនៃវត្តមាន')}</h2>
        <button type="button" className="icon" aria-label={t('Close', 'បិទ')} onClick={close}>
          <X />
        </button>
      </div>
      {error ? (
        <p className="error">{error}</p>
      ) : !detail ? (
        <p>{t('Loading…')}</p>
      ) : (
        <>
          <Person name={name} sub={detail.day + ' · ' + t('Session') + ' ' + detail.session_no} />
          <LocationCard label={t('Check in')} time={detail.check_in} point={detail.check_in_location} />
          <LocationCard
            label={t('Check out')}
            time={detail.check_out}
            point={detail.check_out_location}
          />
          {(detail.check_in_location || detail.check_out_location) && (
            <small>
              {t(
                'Opening a map shares the selected coordinates with OpenStreetMap.',
                'ពេលបើកផែនទី ប្រព័ន្ធនឹងផ្ញើកូអរដោនេដែលបានជ្រើសទៅ OpenStreetMap។',
              )}
            </small>
          )}
        </>
      )}
    </dialog>
  )
}
