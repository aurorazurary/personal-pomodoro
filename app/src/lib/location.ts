export interface Coordinates {
  lat: number;
  lon: number;
  accuracyM: number;
}

/** Best-effort GPS fix. Resolves null if denied, unsupported or slow. */
export function getCoordinates(timeoutMs = 5000): Promise<Coordinates | null> {
  if (typeof navigator === "undefined" || !navigator.geolocation) return Promise.resolve(null);
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          lat: Number(pos.coords.latitude.toFixed(5)),
          lon: Number(pos.coords.longitude.toFixed(5)),
          accuracyM: Math.round(pos.coords.accuracy),
        }),
      () => resolve(null),
      { timeout: timeoutMs, maximumAge: 10 * 60 * 1000 },
    );
  });
}
