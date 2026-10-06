import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface Settings {
  /** Durations in minutes. */
  focus: number;
  short: number;
  long: number;
  /** A long break replaces the short one after every N focus sessions. */
  longBreakInterval: number;
  autoStartBreaks: boolean;
  autoStartFocus: boolean;
  sound: boolean;
  notifications: boolean;
  /** Also attach GPS coordinates to each session (asks for permission). */
  recordCoordinates: boolean;
  /** Desktop app: closing the window hides it to the system tray instead of quitting. */
  closeToTray: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  focus: 25,
  short: 5,
  long: 15,
  longBreakInterval: 4,
  autoStartBreaks: false,
  autoStartFocus: false,
  sound: true,
  notifications: false,
  recordCoordinates: false,
  closeToTray: true,
};

interface SettingsStore {
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
}

export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set) => ({
      settings: DEFAULT_SETTINGS,
      update: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
    }),
    {
      name: "pomodoro.settings",
      version: 1,
      merge: (persisted, current) => ({
        ...current,
        settings: { ...DEFAULT_SETTINGS, ...(persisted as Partial<SettingsStore>)?.settings },
      }),
    },
  ),
);

export const getSettings = () => useSettingsStore.getState().settings;
