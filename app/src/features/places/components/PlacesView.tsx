import { useState } from "react";
import { useSessions } from "@/features/history/useSessions";
import { formatHours } from "../formatHours";
import { usePlacesStore } from "../placesStore";
import { TIERS, timeByPlace } from "../placeStats";
import { PlaceMap, type MapTarget } from "./PlaceMap";
import { PlaceNameEditor } from "./PlaceNameEditor";
import { PlacePositioner } from "./PlacePositioner";
import styles from "./PlacesView.module.css";

/** Map of study places, each pin shaded by total focus hours, plus a list (also the accessible view). */
export function PlacesView() {
  const { sessions, loading } = useSessions();
  const places = usePlacesStore((s) => s.places);
  const setPosition = usePlacesStore((s) => s.setPosition);
  const restorePosition = usePlacesStore((s) => s.restorePosition);
  const [placingId, setPlacingId] = useState<string | null>(null);
  /** Where the place was before this edit, so Cancel can put it back. */
  const [original, setOriginal] = useState<{ lat?: number; lon?: number }>({});
  const [flyTo, setFlyTo] = useState<MapTarget | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);

  const rows = timeByPlace(sessions, places);
  const totalSessions = rows.reduce((n, r) => n + r.sessions, 0);
  const placing = places.find((p) => p.id === placingId) ?? null;
  const unplaced = rows.filter((r) => r.placeId && r.lat === undefined);

  const place = (lat: number, lon: number) => {
    if (placingId) setPosition(placingId, lat, lon);
  };
  const jumpTo = (lat: number, lon: number) => setFlyTo({ lat, lon, nonce: Date.now() });

  const startPlacing = (id: string) => {
    const p = places.find((x) => x.id === id);
    setOriginal({ lat: p?.lat, lon: p?.lon });
    setPlacingId(id);
    if (p?.lat !== undefined && p.lon !== undefined) jumpTo(p.lat, p.lon);
  };
  const cancelPlacing = () => {
    if (placingId) restorePosition(placingId, original);
    setPlacingId(null);
  };

  return (
    <section className="card">
      <div className={styles.head}>
        <h2>Places</h2>
        <span className={styles.total}>
          {totalSessions} session{totalSessions === 1 ? "" : "s"} in total
        </span>
      </div>

      <ul className={styles.legend} aria-label="Pin colours by completed focus sessions">
        <li className={styles.legendTitle}>Sessions:</li>
        {TIERS.map((t, i) => (
          <li key={t.label}>
            <PinGlyph tier={i} />
            {t.label}
          </li>
        ))}
      </ul>

      {placing && (
        <PlacePositioner
          place={placing}
          onPick={(lat, lon) => {
            place(lat, lon);
            jumpTo(lat, lon);
          }}
          onDone={() => setPlacingId(null)}
          onCancel={cancelPlacing}
        />
      )}

      <PlaceMap rows={rows} placingId={placingId} onPlace={place} flyTo={flyTo} />

      {!loading && unplaced.length > 0 && !placing && (
        <p className={styles.hint}>
          {unplaced.length === 1 ? "1 place isn't" : `${unplaced.length} places aren't`} on the map yet. Use{" "}
          <strong>Set on map</strong> below.
        </p>
      )}

      {loading ? null : rows.length === 0 ? (
        <p className={styles.empty}>
          No places yet. Add one with the location pin on the timer page, then come back here to put it on the map.
        </p>
      ) : (
        <ul className={styles.rows}>
          {rows.map((r) => {
            const onMap = r.lat !== undefined;
            if (r.placeId && r.placeId === renamingId) {
              return (
                <li key={r.key} className={styles.row}>
                  <PinGlyph tier={r.tier} />
                  <PlaceNameEditor id={r.placeId} name={r.name} onDone={() => setRenamingId(null)} />
                </li>
              );
            }
            return (
              <li key={r.key} className={`${styles.row} ${r.placeId === placingId ? styles.rowActive : ""}`}>
                <PinGlyph tier={r.tier} />
                <button
                  className={styles.name}
                  onClick={() => onMap && jumpTo(r.lat!, r.lon!)}
                  disabled={!onMap}
                  title={onMap ? "Show on map" : "Not on the map yet"}
                >
                  {r.name}
                </button>
                <span className={styles.value}>
                  {r.sessions} session{r.sessions === 1 ? "" : "s"}
                  <span className={styles.meta}> · {formatHours(r.hours)}</span>
                </span>
                {!r.placeId ? (
                  <span className={styles.meta} title="This place was deleted; its sessions still count">
                    deleted
                  </span>
                ) : (
                  <span className={styles.rowActions}>
                    <button className="btn-link" onClick={() => setRenamingId(r.placeId)} disabled={placingId !== null}>
                      Rename
                    </button>
                    <button
                      className="btn-link"
                      onClick={() => startPlacing(r.placeId!)}
                      disabled={placingId !== null && placingId !== r.placeId}
                    >
                      {onMap ? "Move" : "Set on map"}
                    </button>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function PinGlyph({ tier }: { tier: number }) {
  return (
    <svg className={styles.glyph} width="14" height="18" viewBox="0 0 30 40" aria-hidden="true">
      <path
        d="M15 1.5C7.5 1.5 1.5 7.4 1.5 14.8 1.5 25 15 38.5 15 38.5S28.5 25 28.5 14.8C28.5 7.4 22.5 1.5 15 1.5z"
        fill={`var(--tier-${tier + 1})`}
      />
      <circle cx="15" cy="14.5" r="5" fill="var(--card)" />
    </svg>
  );
}
