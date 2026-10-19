export interface Coordinates {
  lat: number;
  lon: number;
  /** Radius (m) the device is ~68% sure the true position is within. Laptops (Wi-Fi/IP based) are often 20–1000 m. */
  accuracyM: number;
}

interface Options {
  timeoutMs?: number;
  /**
   * Fresh, high-accuracy fix (no cached position, ask for GPS/Wi-Fi precision). Use when placing a
   * pin; the default (cached up to 10 min, normal accuracy) is fine for tagging a finished session.
   */
  precise?: boolean;
}

/** Best-effort device location. Resolves null if denied, unsupported or too slow. */
export function getCoordinates({ timeoutMs = 5000, precise = false }: Options = {}): Promise<Coordinates | null> {
  if (typeof navigator === "undefined" || !navigator.geolocation) return Promise.resolve(null);
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lon: Number(pos.coords.longitude.toFixed(6)),
          accuracyM: Math.round(pos.coords.accuracy),
        }),
      () => resolve(null),
      precise
        ? { timeout: timeoutMs, maximumAge: 0, enableHighAccuracy: true }
        : { timeout: timeoutMs, maximumAge: 10 * 60 * 1000 },
    );
  });
}
