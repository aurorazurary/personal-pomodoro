import { useEffect } from "react";
import { onSessionsChanged } from "@/features/history/sessionRepository";
import { onPhotosChanged } from "@/features/photos/photoRepository";
import { usePlacesStore } from "@/features/places/placesStore";
import { useSettingsStore } from "@/features/settings/settingsStore";
import { useTasksStore } from "@/features/tasks/tasksStore";
import { useBackupStore } from "./backupStore";

/**
 * Mounted once in the app layout: restores the backup file on startup and re-writes it
 * (debounced) whenever saved data changes: sessions, photos, tasks, places or settings.
 * The running timer itself isn't backed up; finished sessions are.
 */
export function useAutoBackup(): void {
  useEffect(() => {
    void useBackupStore.getState().init();
    const schedule = () => useBackupStore.getState().schedule();
    const unsubscribers = [
      onSessionsChanged(schedule),
      onPhotosChanged(schedule),
      useTasksStore.subscribe(schedule),
      usePlacesStore.subscribe(schedule),
      useSettingsStore.subscribe(schedule),
    ];
    return () => unsubscribers.forEach((off) => off());
  }, []);
}
