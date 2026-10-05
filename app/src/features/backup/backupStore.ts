import { create } from "zustand";
import { persist } from "zustand/middleware";
import { deleteMeta, getMeta, setMeta } from "@/lib/db";
import { requestPersistentStorage } from "@/lib/persistentStorage";
import { buildExportFile } from "@/features/history/exportImport";

/**
 * Automatic backup to a file the user picks once (File System Access API; Edge/Chrome only).
 * The file is a normal export, so restoring is History → Import.
 *
 * The file handle is stored in IndexedDB (handles can't go in localStorage). Browsers forget the
 * write permission between browser sessions, so on startup the status may be "needs-permission"
 * until the user clicks Allow (permission requests need a click).
 */

export type BackupStatus = "unsupported" | "off" | "ok" | "needs-permission" | "error";

interface BackupState {
  status: BackupStatus;
  fileName: string | null;
  lastBackupAt: string | null;
  error: string | null;
  saving: boolean;
  /** Changes made since the last successful write (e.g. while permission was missing). */
  pending: boolean;
  includePhotos: boolean;
  /** Whether the browser agreed to keep site storage permanently; null = unknown/unsupported. */
  persistentStorage: boolean | null;
}

interface BackupActions {
  init: () => Promise<void>;
  /** Must be called from a click: opens the save-file dialog. */
  chooseFile: () => Promise<void>;
  /** Must be called from a click: re-grants write access after a browser restart. */
  allowAgain: () => Promise<void>;
  backupNow: () => Promise<void>;
  /** Debounced backup after a change. */
  schedule: () => void;
  stop: () => Promise<void>;
  setIncludePhotos: (on: boolean) => void;
}

const HANDLE_KEY = "backupFileHandle";
const DEBOUNCE_MS = 2000;

let handle: FileSystemFileHandle | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;

export const backupSupported = () => typeof window !== "undefined" && typeof window.showSaveFilePicker === "function";

async function hasWriteAccess(h: FileSystemFileHandle): Promise<PermissionState> {
  return h.queryPermission ? h.queryPermission({ mode: "readwrite" }) : "granted";
}

function describe(err: unknown): string {
  if (err instanceof DOMException && err.name === "NotFoundError") {
    return "The backup file was moved or deleted. Choose a file again.";
  }
  if (err instanceof DOMException && err.name === "NotAllowedError") return "Permission to write the file was denied.";
  return err instanceof Error ? err.message : String(err);
}

export const useBackupStore = create<BackupState & BackupActions>()(
  persist(
    (set, get) => ({
      status: "off",
      fileName: null,
      lastBackupAt: null,
      error: null,
      saving: false,
      pending: false,
      includePhotos: true,
      persistentStorage: null,

      init: async () => {
        void requestPersistentStorage().then((granted) => set({ persistentStorage: granted }));
        if (!backupSupported()) {
          set({ status: "unsupported" });
          return;
        }
        handle = (await getMeta<FileSystemFileHandle>(HANDLE_KEY)) ?? null;
        if (!handle) {
          set({ status: "off", fileName: null });
          return;
        }
        const access = await hasWriteAccess(handle);
        set({ fileName: handle.name, status: access === "granted" ? "ok" : "needs-permission", error: null });
      },

      chooseFile: async () => {
        if (!backupSupported()) return;
        try {
          const picked = await window.showSaveFilePicker!({
            suggestedName: "pomodoro-backup.json",
            types: [{ description: "Pomodoro backup", accept: { "application/json": [".json"] } }],
            id: "pomodoro-backup",
            startIn: "documents",
          });
          handle = picked;
          await setMeta(HANDLE_KEY, picked);
          set({ fileName: picked.name, status: "ok", error: null, pending: true });
          await get().backupNow();
        } catch (err) {
          if (err instanceof DOMException && err.name === "AbortError") return; // dialog cancelled
          set({ status: "error", error: describe(err) });
        }
      },

      allowAgain: async () => {
        if (!handle) return;
        const result = handle.requestPermission ? await handle.requestPermission({ mode: "readwrite" }) : "granted";
        if (result === "granted") {
          set({ status: "ok", error: null });
          await get().backupNow();
        }
      },

      backupNow: async () => {
        if (!handle || get().saving) return;
        if ((await hasWriteAccess(handle)) !== "granted") {
          set({ status: "needs-permission", pending: true });
          return;
        }
        set({ saving: true });
        try {
          const data = await buildExportFile(get().includePhotos);
          const writable = await handle.createWritable();
          await writable.write(JSON.stringify(data));
          await writable.close();
          set({ status: "ok", lastBackupAt: new Date().toISOString(), error: null, pending: false });
        } catch (err) {
          set({ status: "error", error: describe(err), pending: true });
        } finally {
          set({ saving: false });
        }
      },

      schedule: () => {
        const { status } = get();
        if (status === "off" || status === "unsupported") return;
        set({ pending: true });
        if (status !== "ok") return; // written once permission is back (allowAgain)
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => void get().backupNow(), DEBOUNCE_MS);
      },

      stop: async () => {
        if (timer) clearTimeout(timer);
        handle = null;
        await deleteMeta(HANDLE_KEY);
        set({ status: backupSupported() ? "off" : "unsupported", fileName: null, error: null, pending: false });
      },

      setIncludePhotos: (on) => {
        set({ includePhotos: on });
        get().schedule();
      },
    }),
    {
      name: "pomodoro.backup",
      version: 1,
      // Status and handle are re-derived on startup; only preferences and the last time are kept.
      partialize: ({ lastBackupAt, includePhotos }) => ({ lastBackupAt, includePhotos }),
    },
  ),
);
