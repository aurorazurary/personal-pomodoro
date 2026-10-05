import type { Settings } from "@/features/settings/settingsStore";

export type ModeId = "focus" | "short" | "long";

export interface ModeDefinition {
  id: ModeId;
  label: string;
  /** Route the mode's page lives at. */
  path: string;
  /** Which setting holds this mode's duration in minutes. */
  durationSetting: keyof Pick<Settings, "focus" | "short" | "long">;
  kind: "work" | "break";
}

/** Registry of timer modes. Add a mode here, then give it a page in src/pages and a route in App.tsx. */
export const MODES: Record<ModeId, ModeDefinition> = {
  focus: { id: "focus", label: "Focus", path: "/focus", durationSetting: "focus", kind: "work" },
  short: { id: "short", label: "Short break", path: "/short-break", durationSetting: "short", kind: "break" },
  long: { id: "long", label: "Long break", path: "/long-break", durationSetting: "long", kind: "break" },
};

export const MODE_ORDER: ModeId[] = ["focus", "short", "long"];

export function modeFromPath(pathname: string): ModeId | null {
  return MODE_ORDER.find((id) => MODES[id].path === pathname) ?? null;
}

export function durationMs(mode: ModeId, settings: Settings): number {
  return settings[MODES[mode].durationSetting] * 60 * 1000;
}
