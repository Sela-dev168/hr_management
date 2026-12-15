import type { FormValues } from '@/types'

export async function getPunchLocation(): Promise<FormValues> {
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
