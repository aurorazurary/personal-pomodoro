import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router";
import { MODES, modeFromPath } from "../modes";
import { useTimerStore } from "../timerStore";

/**
 * Keeps the URL and the timer mode in step. The store is the source of truth:
 * when a session ends and the mode changes, the app navigates to that mode's page.
 * Exception: on first load, a URL like /long-break is honoured if no timer is running.
 */
export function useModeRouteSync(): void {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const mode = useTimerStore((s) => s.mode);
  const initialised = useRef(false);

  useEffect(() => {
    const routeMode = modeFromPath(pathname);
    if (routeMode === null) return; // not a timer page (e.g. History)

    const firstVisit = !initialised.current;
    initialised.current = true;
    if (routeMode === mode) return;

    const { endAt, startedAt, setMode } = useTimerStore.getState();
    if (firstVisit && endAt === null && startedAt === null) setMode(routeMode);
    else navigate(MODES[mode].path, { replace: true });
  }, [pathname, mode, navigate]);
}
