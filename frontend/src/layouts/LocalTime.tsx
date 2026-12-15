import { useEffect, useState } from 'react'

export default function LocalTime() {
  const [now, setNow] = useState(new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 15000)
    return () => clearInterval(id)
  }, [])
  return (
    <div className="clock">
      <small>Phnom Penh · GMT+7</small>
      <strong>
        {now.toLocaleTimeString('en-US', {
          timeZone: 'Asia/Phnom_Penh',
          hour: '2-digit',
          minute: '2-digit',
        })}
      </strong>
      <svg viewBox="0 0 200 86" preserveAspectRatio="none" aria-hidden="true">
        <circle cx="147" cy="31" r="16" fill="#ffcf78" />
        <path d="M0 43L36 23 54 35 86 14 124 43 164 23 200 42V86H0" fill="#c5dbff" />
        <path d="M0 27L36 52 80 31 123 54 167 34 200 26V86H0" fill="#92bafb" />
        <path d="M0 48Q28 29 74 54T200 40V86H0" fill="#558bef" />
        <path d="M0 57Q62 81 113 67T200 56V86H0" fill="#3161c7" />
        <path d="M0 60Q69 55 129 86H0" fill="#214aab" />
        {[5, 17, 32, 49, 65, 155, 168, 182, 194].map((x, i) => (
          <path
            key={x}
            transform={
              'translate(' + x + ' ' + (i > 4 ? 58 : 66) + ') scale(' + (0.5 + Math.cos(i) * 0.21) + ')'
            }
            d="M0 -62L-9 -40H-5L-13 -24H-7L-16 -5H-2V3H2V-5H16L7 -24H13L5 -40H9Z"
            fill={i > 4 ? '#3161c7' : '#214aab'}
          />
        ))}
        <path
          d="M97 5q3 0 5 3q2 -3 5 -3M112 14q2 0 4 2q2 -2 4 -2"
          stroke="#587cb9"
          strokeWidth="1.2"
          fill="none"
        />
      </svg>
    </div>
  )
}
