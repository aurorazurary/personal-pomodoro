import { useEffect, useState } from "react";
import { NavLink, Outlet } from "react-router";
import { BackupBanner } from "@/features/backup/components/BackupBanner";
import { useAutoBackup } from "@/features/backup/useAutoBackup";
import { SettingsDialog } from "@/features/settings/components/SettingsDialog";
import { DocumentTitle } from "@/features/timer/components/DocumentTitle";
import { useModeRouteSync } from "@/features/timer/hooks/useModeRouteSync";
import { useTimerTicker } from "@/features/timer/hooks/useTimerTicker";
import { MODES } from "@/features/timer/modes";
import { useTimerStore } from "@/features/timer/timerStore";
import styles from "./AppLayout.module.css";

export function AppLayout() {
  useTimerTicker();
  useModeRouteSync();
  useAutoBackup();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const mode = useTimerStore((s) => s.mode);

  // Theme colours follow the current mode.
  useEffect(() => {
    document.documentElement.dataset.mode = mode;
  }, [mode]);

  const navLinks = [
    { to: MODES[mode].path, label: "Timer", end: false },
    { to: "/history", label: "History", end: true },
    { to: "/places", label: "Places", end: true },
  ];

  return (
    <div className={styles.shell}>
      <DocumentTitle />
      <header className={styles.header}>
        <span className={styles.brand}>
          <span className={styles.logo} aria-hidden="true" />
          Pomodoro
        </span>
        <nav className={styles.nav}>
          {navLinks.map((l) => (
            <NavLink
              key={l.label}
              to={l.to}
              end={l.end}
              className={({ isActive }) => (isActive ? styles.active : undefined)}
            >
              {l.label}
            </NavLink>
          ))}
          <button className={styles.settings} onClick={() => setSettingsOpen(true)}>
            Settings
          </button>
        </nav>
      </header>

      <BackupBanner />

      <main className={styles.main}>
        <Outlet />
      </main>

      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
