import { useContext, useEffect, useState } from 'react'
import {
  Bell,
  CalendarDays,
  CalendarRange,
  Clock3,
  LogIn,
  LogOut,
  MapPin,
  RefreshCw,
} from 'lucide-react'
import { api, date, Khmer, useText, type EmployeeProfile, type FormValues, type Session } from './data'
import { AccountMenu, Badge, Brand, Language } from './Common'
import AttendanceDetails from './AttendanceDetails'
import EmployeeLeaves from './EmployeeLeaves'
import LeaveNotifications from './LeaveNotifications'

async function getPunchLocation(): Promise<FormValues> {
  if (!window.isSecureContext) {
    throw new Error('Time not recorded. Open the site over HTTPS or localhost to share your location.')
  }
  if (!navigator.geolocation) {
    throw new Error('Time not recorded. Use a browser that supports location sharing.')
  }
  const { coords } = await new Promise<GeolocationPosition>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 0,
    })
  }).catch((error: GeolocationPositionError) => {
    if (error.code === 1) {
      throw new Error('Time not recorded. Allow location access for this site and try again.')
    }
    throw new Error('Time not recorded. Turn on location services and try again.')
  })
  return { latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy }
}

type Props = { session: Session; update: (s: Session) => void; toggle: () => void }
export function EmployeePortal({ session, update, toggle }: Props) {
  const t = useText(),
    kh = useContext(Khmer)
  const [profile, setProfile] = useState(session.employee!)
  const [showLeave, setShowLeave] = useState(false)
  const [showNotifications, setShowNotifications] = useState(false)
  const unread = profile.notifications.length
  const [detail, setDetail] = useState<number>()
  const [locating, setLocating] = useState(false)
  const [punchSaved, setPunchSaved] = useState(false)
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  const [clock, setClock] = useState(Date.parse(profile.now))
  const today = profile.history.find((r) => r.day === profile.day)
  const blocked = profile.on_leave || today?.status === 'Absent'
  const done = !!today?.check_out
  const started = !!today?.check_in && !done
  const status = profile.on_leave ? 'On leave' : today?.status || 'Unmarked'
  const localClock = new Date(clock).toLocaleTimeString('en-GB', {
    timeZone: 'Asia/Phnom_Penh',
    hour12: false,
  })
  useEffect(() => {
    const base = performance.now()
    const tick = setInterval(() => setClock(Date.parse(profile.now) + performance.now() - base), 1000)
    return () => clearInterval(tick)
  }, [profile.now])
  useEffect(() => {
    const sync = async () => {
      try {
        const next = await api<Session>('session')
        if (!next.employee) {
          location.reload()
          return
        }
        setProfile(next.employee)
      } catch (e) {
        setError((e as Error).message)
      }
    }
    const timer = setInterval(sync, 30000)
    window.addEventListener('focus', sync)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', sync)
    }
  }, [])
  async function act(action: string) {
    setBusy(true)
    setError('')
    setPunchSaved(false)
    try {
      if (action === 'logout') {
        update(await api<Session>('logout', {}, session.token))
      } else if (action === 'refresh') {
        const next = await api<Session>('session')
        if (next.employee) setProfile(next.employee)
        else update(next)
      } else {
        setLocating(true)
        const coordinates = await getPunchLocation()
        setLocating(false)
        const next = await api<{ employee: EmployeeProfile }>(
          'employee/' + action,
          coordinates,
          session.token,
        )
        if (!next.employee) {
          location.reload()
          return
        }
        setProfile(next.employee)
        setPunchSaved(true)
      }
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLocating(false)
      setBusy(false)
    }
  }
  return (
    <div className="staff-page">
      {showNotifications && (
        <LeaveNotifications
          notifications={profile.notifications}
          token={session.token}
          update={setProfile}
          close={() => setShowNotifications(false)}
          viewRequests={() => {
            setShowNotifications(false)
            setShowLeave(true)
          }}
        />
      )}
      {detail && (
        <AttendanceDetails
          path={'employee/attendance/' + detail}
          name={profile.name}
          close={() => setDetail(undefined)}
        />
      )}
      <header>
        <Brand />
        <Language toggle={toggle} />
        <button
          className="bell icon"
          disabled={busy}
          onClick={() => setShowNotifications(true)}
          aria-label={t('Notifications', 'ការជូនដំណឹង') + ' (' + unread + ')'}
        >
          <Bell size={20} />
          {unread > 0 && <span className="unread-count">{unread}</span>}
        </button>
        <AccountMenu
          name={profile.name}
          sub={profile.position + ' · ' + profile.company}
          disabled={busy}
          signOut={() => act('logout')}
        >
          <button disabled={busy} onClick={() => act('refresh')}>
            <RefreshCw size={16} />
            {t('Refresh', 'ផ្ទុកឡើងវិញ')}
          </button>
        </AccountMenu>
      </header>
      <main>
        {unread > 0 && (
          <div role="status">
            <button
              className="leave-alert split"
              disabled={busy}
              onClick={() => setShowNotifications(true)}
            >
              <span>
                {t('Leave request', 'សំណើសុំច្បាប់')} · {profile.notifications[0].start}
              </span>
              <Badge status={profile.notifications[0].status} />
            </button>
          </div>
        )}
        <div className="staff-tabs" role="group" aria-label={t('Employee services', 'សេវាបុគ្គលិក')}>
          <button aria-pressed={!showLeave} disabled={busy} onClick={() => setShowLeave(false)}>
            <Clock3 size={17} />
            {t('Attendance')}
          </button>
          <button aria-pressed={showLeave} disabled={busy} onClick={() => setShowLeave(true)}>
            <CalendarRange size={17} />
            {t('Leave requests')}
          </button>
        </div>
        {showLeave ? (
          <EmployeeLeaves profile={profile} token={session.token} busy={busy} setBusy={setBusy} />
        ) : (
          <>
            <section className="timecard">
              <div className="split">
                <h2>{t('My attendance', 'វត្តមានរបស់ខ្ញុំ')}</h2>
                <Badge status={status} />
              </div>
              <div className="today">
                <CalendarDays size={16} />
                {date(profile.day, true, kh)}
              </div>
              <div className="digits">{localClock}</div>
              <small>Phnom Penh · GMT+7</small>
              <div className="times">
                <div>
                  <small>{t('Check in')}</small>
                  <b>{today?.check_in || '—'}</b>
                </div>
                <div>
                  <small>{t('Check out')}</small>
                  <b>{today?.check_out || '—'}</b>
                </div>
              </div>
              {!blocked && (
                <>
                  <strong className="location-sharing">
                    <MapPin size={16} />
                    {t('Location required for check-in and check-out', 'ត្រូវភ្ជាប់ទីតាំងរាល់ពេលកត់ម៉ោងចូល និងចេញ')}
                  </strong>
                  <p className="location-caption">
                    {profile.demo
                      ? t(
                          'Shared demo. Anyone with demo access can see this location.',
                          'គណនីសាកល្បងរួម។ អ្នកប្រើគណនីសាកល្បងនេះទាំងអស់អាចមើលទីតាំងបាន។',
                        )
                      : t(
                          'Only when you check in or out. You and users with location access can view it.',
                          'កត់ទីតាំងតែពេលចុះម៉ោងចូល ឬចេញ។ អ្នក និងអ្នកប្រើដែលមានសិទ្ធិមើលទីតាំងអាចមើលបាន។',
                        )}
                  </p>
                </>
              )}
              {blocked ? (
                <p>{t('Attendance is unavailable today.')}</p>
              ) : (
                <button
                  disabled={busy}
                  className={'primary punch ' + (started ? 'out' : '')}
                  onClick={() => act(started ? 'check-out' : 'check-in')}
                >
                  {started ? <LogOut size={19} /> : <LogIn size={19} />}
                  {locating
                    ? t('Getting location…', 'កំពុងស្វែងរកទីតាំង…')
                    : t(started ? 'Check out now' : 'Check in now', started ? 'កត់ម៉ោងចេញ' : 'កត់ម៉ោងចូល')}
                </button>
              )}
              {punchSaved && (
                <p className="location-result" role="status">
                  {t('Time and location saved.', 'បានកត់ម៉ោង និងទីតាំង។')}
                </p>
              )}
              {done && !blocked && !error && (
                <p className="positive" role="status">
                  {t(
                    'Checked out. You can check in again today.',
                    'បានកត់ម៉ោងចេញ។ អ្នកអាចកត់ម៉ោងចូលម្ដងទៀតនៅថ្ងៃនេះ។',
                  )}
                </p>
              )}
              {started && (
                <p>
                  {t(
                    'Signing out does not record your check-out.',
                    'ការចាកចេញពីគណនី មិនកត់ម៉ោងចេញពីការងារទេ។',
                  )}
                </p>
              )}
              {error && (
                <p role="alert" className="error">
                  {t(error)}
                </p>
              )}
            </section>
            <section>
              <h2 className="row">
                <Clock3 size={18} />
                {t('Recent attendance', 'ប្រវត្តិវត្តមានថ្មីៗ')}
              </h2>
              {!profile.history.length ? (
                <p>{t('No attendance yet', 'មិនទាន់មានកំណត់ត្រាវត្តមាន')}</p>
              ) : (
                <div className="scroll">
                  <table>
                    <thead>
                      <tr>
                        {['Date', 'Session', 'Check in', 'Check out', 'Status'].map((k) => (
                          <th key={k}>{t(k)}</th>
                        ))}
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {profile.history.map((r) => (
                        <tr key={r.attendance_id}>
                          <td>{r.day}</td>
                          <td>{r.check_in ? r.number : '—'}</td>
                          <td>{r.check_in || '—'}</td>
                          <td>{r.check_out || '—'}</td>
                          <td>
                            <Badge status={r.status} />
                          </td>
                          <td>
                            <button className="link" onClick={() => setDetail(r.attendance_id)}>
                              <MapPin size={15} />
                              {t('View details')}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  )
}
