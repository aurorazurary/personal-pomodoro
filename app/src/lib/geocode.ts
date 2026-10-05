export interface GeocodeResult {
  name: string;
  lat: number;
  lon: number;
}

/**
 * Address search via OpenStreetMap Nominatim. Only called when the user presses Search
 * (their usage policy allows light, user-initiated use; max ~1 request/second).
 */
export async function searchAddress(query: string, signal?: AbortSignal): Promise<GeocodeResult[]> {
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.search = new URLSearchParams({ q: query, format: "jsonv2", limit: "5" }).toString();
  const res = await fetch(url, { signal, headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`Search failed (${res.status})`);
  const data = (await res.json()) as { display_name: string; lat: string; lon: string }[];
  return data.map((d) => ({ name: d.display_name, lat: Number(d.lat), lon: Number(d.lon) }));
}
