import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router";
import { MODES, modeFromPath } from "../modes";
import { useTimerStore } from "../timerStore";

/**
 * Keeps the URL and the timer mode in step, without ever stopping a session just because the user
 * looked at another timer page:
 *
 * - Opening a timer page while **nothing has been started** switches the timer to that mode
 *   (no work is lost, and the page you see is the timer you'll start).
 * - Opening another timer page while a session is **in progress** (running or paused) only
 *   previews it; the session keeps going. Start on that page switches (`startMode`).
 * - When the mode changes by itself (session completed, skipped, or started elsewhere) and you're
 *   on a timer page, the app follows it to the new mode's page.
 */
export function useModeRouteSync(): void {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const mode = useTimerStore((s) => s.mode);
  const pathRef = useRef(pathname);
  pathRef.current = pathname;
  const previousMode = useRef(mode);

  // Browsing: adopt the page's mode only if no session is in progress.
  useEffect(() => {
    const routeMode = modeFromPath(pathname);
    if (routeMode === null) return;
    const { mode: current, startedAt, setMode } = useTimerStore.getState();
    if (routeMode !== current && startedAt === null) setMode(routeMode);
  }, [pathname]);

  // Timer moved on by itself: follow it if a timer page is open.
  useEffect(() => {
    if (previousMode.current === mode) return;
    previousMode.current = mode;
    const routeMode = modeFromPath(pathRef.current);
    if (routeMode !== null && routeMode !== mode) navigate(MODES[mode].path, { replace: true });
  }, [mode, navigate]);
}
