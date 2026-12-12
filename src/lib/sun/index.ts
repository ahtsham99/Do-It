import { ZONE_PLACES } from './zones';

/*
 * Sunrise and sunset for a day and place, using NOAA's sunrise equation
 * (accurate to a minute or two, plenty for picking the card's picture).
 */

const RAD = Math.PI / 180;

export interface SunTimes {
  sunrise: Date;
  sunset: Date;
}

/**
 * Sunrise and sunset on the calendar day of `day` (local time) at lat/lon.
 * null when the sun doesn't rise or doesn't set that day (polar day/night).
 */
export function sunTimes(day: Date, lat: number, lon: number): SunTimes | null {
  // Julian day at local noon of that day.
  const noon = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 12);
  const jd = noon.getTime() / 86400000 + 2440587.5;
  const n = Math.round(jd - 2451545.0 + 0.0008);
  const meanNoon = n - lon / 360;
  const m = (357.5291 + 0.98560028 * meanNoon) % 360;
  const c = 1.9148 * Math.sin(m * RAD) + 0.02 * Math.sin(2 * m * RAD) + 0.0003 * Math.sin(3 * m * RAD);
  const lambda = (m + c + 180 + 102.9372) % 360;
  const transit = 2451545.0 + meanNoon + 0.0053 * Math.sin(m * RAD) - 0.0069 * Math.sin(2 * lambda * RAD);
  const dec = Math.asin(Math.sin(lambda * RAD) * Math.sin(23.44 * RAD));
  const cosW = (Math.sin(-0.833 * RAD) - Math.sin(lat * RAD) * Math.sin(dec)) / (Math.cos(lat * RAD) * Math.cos(dec));
  if (cosW < -1 || cosW > 1) return null;
  const w = Math.acos(cosW) / RAD;
  const toDate = (j: number) => new Date((j - 2440587.5) * 86400000);
  return { sunrise: toDate(transit - w / 360), sunset: toDate(transit + w / 360) };
}

/**
 * A rough place for the phone's time zone (its main city), so sunset can be
 * worked out without asking for location. Falls back to the UTC offset's
 * longitude at a mid-northern latitude.
 */
export function placeForZone(zone: string | null | undefined, offsetMinutes: number): [number, number] {
  const known = zone ? ZONE_PLACES[zone] : undefined;
  if (known) return known;
  return [45, Math.max(-180, Math.min(180, -offsetMinutes / 4))];
}

/** The phone's time zone name ("Europe/London"), or null. */
export function deviceZone(): string | null {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone ?? null;
  } catch {
    return null;
  }
}
