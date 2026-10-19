import { useRef, useState, type FormEvent } from "react";
import { searchAddress, type GeocodeResult } from "@/lib/geocode";
import { getCoordinates } from "@/lib/location";
import type { Place } from "../placesStore";
import styles from "./PlacesView.module.css";

interface Props {
  place: Place;
  onPick: (lat: number, lon: number) => void;
  onDone: () => void;
  /** Put the place back where it was before this edit. */
  onCancel: () => void;
}

/** Banner shown while positioning a place: click the map, drag the pin, search an address, or use GPS. */
export function PlacePositioner({ place, onPick, onDone, onCancel }: Props) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GeocodeResult[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);

  const search = async (e: FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    abort.current?.abort();
    abort.current = new AbortController();
    setStatus("Searching…");
    try {
      const found = await searchAddress(query.trim(), abort.current.signal);
      setResults(found);
      setStatus(found.length ? null : "No matches. Try a fuller address, or click the map.");
    } catch (err) {
      if ((err as Error).name !== "AbortError") setStatus("Search isn't available right now. Click the map instead.");
    }
  };

  const useMyLocation = async () => {
    setStatus("Getting your location…");
    const coords = await getCoordinates({ timeoutMs: 15_000, precise: true });
    if (coords) {
      onPick(coords.lat, coords.lon);
      // Laptops locate by Wi-Fi/IP, often only to within tens or hundreds of metres; say so.
      setStatus(
        coords.accuracyM <= 50
          ? `Located to within about ±${coords.accuracyM} m. Drag the pin to fine-tune.`
          : `Your device could only locate you to within about ±${coords.accuracyM} m. Drag the pin to the exact spot, or search the address.`,
      );
    } else {
      setStatus("Couldn't get your location (permission denied or unavailable).");
    }
  };

  return (
    <div className={styles.positioner}>
      <p className={styles.positionerTitle}>
        {place.lat === undefined ? "Click the map" : "Click the map or drag the lifted pin"} to set where{" "}
        <strong>{place.name}</strong> is. <strong>Done</strong> saves it; <strong>Cancel</strong> puts it back.
      </p>
      <form className={styles.search} onSubmit={search}>
        <input
          className="input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search an address or building"
          aria-label="Search an address"
        />
        <button className="btn btn-soft" type="submit">
          Search
        </button>
      </form>
      {results.length > 0 && (
        <ul className={styles.results}>
          {results.map((r) => (
            <li key={`${r.lat},${r.lon}`}>
              <button
                onClick={() => {
                  onPick(r.lat, r.lon);
                  setResults([]);
                }}
              >
                {r.name}
              </button>
            </li>
          ))}
        </ul>
      )}
      {status && <p className={styles.status}>{status}</p>}
      <div className={styles.positionerActions}>
        <button className="btn-link" onClick={useMyLocation}>
          Use my current location
        </button>
        <div className={styles.positionerButtons}>
          <button className="btn btn-soft" onClick={onCancel}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={onDone}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
