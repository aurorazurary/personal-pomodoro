import { useEffect, useRef } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
// MapLibre computes its worker's URL at runtime, so bundlers don't emit the file and production
// builds can't draw tiles. Bundling it explicitly as a worker and passing its URL fixes that.
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { useColorScheme } from "@/lib/useColorScheme";
import { TIERS, type PlaceTime } from "../placeStats";
import { formatHours } from "../formatHours";
import styles from "./PlaceMap.module.css";

maplibregl.setWorkerUrl(workerUrl);

/** Zoom level the map moves to when placing a pin by clicking, so it can be positioned precisely. */
const PRECISE_ZOOM = 17;

/** Used when no place has a position yet. */
const DEFAULT_CENTER: [number, number] = [103.8198, 1.3521]; // Singapore (lon, lat)
const DEFAULT_ZOOM = 10.5;

// OpenFreeMap: free vector tiles, no key or account. Positron (light) and Dark are its plainest styles.
const STYLES = {
  light: "https://tiles.openfreemap.org/styles/positron",
  dark: "https://tiles.openfreemap.org/styles/dark",
};

/** Matches --bg in styles/tokens.css so the dark map blends into the page. */
const DARK_BACKGROUND = "#161d23";
/** The Dark style paints motorways and airports pure black, which looks harsh on our background. */
const DARK_SOFTEN: Record<string, string> = {
  highway_motorway_inner: "#2b3741",
  "aeroway-runway": "#2b3741",
  "aeroway-area": "#1d262d",
};

/**
 * Fetch a basemap style and strip it down before the map sees it: hide every label except
 * area names (suburbs, towns), so only roads, water, parks and the coloured pins remain.
 * In dark mode the background is matched to the page.
 */
async function loadSimplifiedStyle(scheme: "light" | "dark"): Promise<maplibregl.StyleSpecification> {
  const res = await fetch(STYLES[scheme]);
  if (!res.ok) throw new Error(`Map style failed to load (${res.status})`);
  const style = (await res.json()) as maplibregl.StyleSpecification;
  style.layers = style.layers.map((layer) => {
    if (layer.type === "symbol" && layer["source-layer"] !== "place") {
      return { ...layer, layout: { ...layer.layout, visibility: "none" } };
    }
    if (scheme === "dark") {
      if (layer.type === "background") {
        return { ...layer, paint: { ...layer.paint, "background-color": DARK_BACKGROUND } };
      }
      const soft = DARK_SOFTEN[layer.id];
      if (soft && layer.type === "line") return { ...layer, paint: { ...layer.paint, "line-color": soft } };
      if (soft && layer.type === "fill") return { ...layer, paint: { ...layer.paint, "fill-color": soft } };
    }
    return layer;
  });
  return style;
}

/** Empty style so the map can start before the real one has been fetched. */
const BLANK_STYLE: maplibregl.StyleSpecification = { version: 8, sources: {}, layers: [] };

const PIN_PATH =
  "M15 1.5C7.5 1.5 1.5 7.4 1.5 14.8 1.5 25 15 38.5 15 38.5S28.5 25 28.5 14.8C28.5 7.4 22.5 1.5 15 1.5z";

/**
 * Location pin filled with the place's band colour. The pin being placed is drawn
 * "picked up": larger, lifted off the map, with a shadow on the ground under its tip.
 */
function pinElement(tier: number, lifted: boolean): HTMLElement {
  const el = document.createElement("div");
  el.className = `${styles.pin} ${lifted ? styles.pinLifted : ""}`;
  const shadow = lifted ? `<span class="${styles.groundShadow}"></span>` : "";
  el.innerHTML = `${shadow}<svg class="${styles.pinSvg}" viewBox="0 0 30 40" aria-hidden="true">
    <path d="${PIN_PATH}" fill="var(--tier-${tier + 1})" stroke="var(--pin-outline)" stroke-width="2"/>
    <circle cx="15" cy="14.5" r="4.5" fill="var(--card)"/>
  </svg>`;
  return el;
}

/** Tooltip content, built with textContent so place names can't inject HTML. */
function tooltipContent(row: PlaceTime): HTMLElement {
  const root = document.createElement("div");
  const name = document.createElement("strong");
  name.textContent = row.name;
  const detail = document.createElement("div");
  detail.textContent = `${row.sessions} session${row.sessions === 1 ? "" : "s"} · ${formatHours(row.hours)}`;
  const band = document.createElement("div");
  band.className = styles.band;
  band.textContent = `${TIERS[row.tier].label} sessions band`;
  root.append(name, detail, band);
  return root;
}

export interface MapTarget {
  lat: number;
  lon: number;
  /** Changes each request so the same spot can be flown to twice. */
  nonce: number;
}

interface Props {
  rows: PlaceTime[];
  /** Place currently being positioned: map clicks set its position and its pin is draggable. */
  placingId: string | null;
  onPlace: (lat: number, lon: number) => void;
  flyTo: MapTarget | null;
}

export function PlaceMap({ rows, placingId, onPlace, flyTo }: Props) {
  const scheme = useColorScheme();
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markers = useRef(new Map<string, maplibregl.Marker>());
  const userMoved = useRef(false);
  const currentScheme = useRef(scheme);
  // Latest props for map event handlers that are registered once.
  const latest = useRef({ rows, placingId, onPlace });
  latest.current = { rows, placingId, onPlace };

  const placed = rows.filter((r) => r.lat !== undefined && r.lon !== undefined);

  // Create the map once; it lives for the component's lifetime (theme changes swap its style below).
  useEffect(() => {
    const map = new maplibregl.Map({
      container: container.current!,
      style: BLANK_STYLE,
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
      attributionControl: { compact: true },
      dragRotate: false,
      pitchWithRotate: false,
    });
    map.touchZoomRotate.disableRotation();
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-left");
    mapRef.current = map;

    const fitToPins = () => {
      const pins = latest.current.rows.filter((r) => r.lat !== undefined && r.lon !== undefined);
      if (userMoved.current || pins.length === 0) return;
      const bounds = new maplibregl.LngLatBounds();
      pins.forEach((r) => bounds.extend([r.lon!, r.lat!]));
      map.fitBounds(bounds, { padding: 56, maxZoom: 15.5, duration: 0 });
    };

    loadSimplifiedStyle(currentScheme.current)
      .then((style) => mapRef.current === map && map.setStyle(style))
      .catch((err) => console.error(err));
    map.on("load", fitToPins);
    // Re-frame when the box changes size, until the user pans or zooms themselves.
    map.on("resize", fitToPins);
    const el = map.getContainer();
    const markMoved = () => (userMoved.current = true);
    el.addEventListener("pointerdown", markMoved);
    el.addEventListener("wheel", markMoved, { passive: true });

    map.on("click", (e: maplibregl.MapMouseEvent) => {
      if (!latest.current.placingId) return;
      latest.current.onPlace(e.lngLat.lat, e.lngLat.lng);
      // A click when zoomed out is coarse (one pixel can be tens of metres): zoom in on the spot so
      // the pin can be fine-tuned by dragging.
      if (map.getZoom() < PRECISE_ZOOM) map.flyTo({ center: e.lngLat, zoom: PRECISE_ZOOM, duration: 600 });
    });

    const observer = new ResizeObserver(() => map.resize());
    observer.observe(el);

    const markerMap = markers.current;
    return () => {
      observer.disconnect();
      el.removeEventListener("pointerdown", markMoved);
      el.removeEventListener("wheel", markMoved);
      markerMap.clear();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Swap the basemap with the theme.
  useEffect(() => {
    if (currentScheme.current === scheme) return;
    currentScheme.current = scheme;
    loadSimplifiedStyle(scheme)
      .then((style) => mapRef.current?.setStyle(style))
      .catch((err) => console.error(err));
  }, [scheme]);

  // Keep markers in sync with the data (rebuilt only when positions, bands or the placing state change).
  const markerKey = placed.map((r) => `${r.key}:${r.lat},${r.lon}:${r.tier}:${r.sessions}:${r.hours}:${r.name}`).join("|");
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    for (const marker of markers.current.values()) marker.remove();
    markers.current.clear();

    for (const row of placed) {
      const isPlacing = row.placeId === placingId;
      const element = pinElement(row.tier, isPlacing);
      element.style.zIndex = String(isPlacing ? 1000 : row.tier + 1);

      const popup = new maplibregl.Popup({ offset: [0, isPlacing ? -66 : -36], closeButton: false, className: styles.tooltip })
        .setDOMContent(tooltipContent(row));
      element.addEventListener("mouseenter", () => popup.setLngLat([row.lon!, row.lat!]).addTo(map));
      element.addEventListener("mouseleave", () => popup.remove());

      const marker = new maplibregl.Marker({ element, anchor: "bottom", draggable: isPlacing })
        .setLngLat([row.lon!, row.lat!])
        .addTo(map);
      marker.on("dragend", () => {
        const { lat, lng } = marker.getLngLat();
        latest.current.onPlace(lat, lng);
      });
      markers.current.set(row.key, marker);
    }
    // markerKey captures everything about `placed` that affects the pins.
  }, [markerKey, placingId]);

  useEffect(() => {
    const map = mapRef.current;
    if (flyTo && map) map.flyTo({ center: [flyTo.lon, flyTo.lat], zoom: Math.max(map.getZoom(), 15.5) });
  }, [flyTo]);

  // MapLibre adds its own classes to the element it renders into, so give it an inner element that
  // React never re-renders; React-controlled classes (placing mode) go on the wrapper.
  return (
    <div className={`${styles.wrap} ${placingId ? styles.placing : ""}`}>
      <div ref={container} className={styles.host} />
    </div>
  );
}
