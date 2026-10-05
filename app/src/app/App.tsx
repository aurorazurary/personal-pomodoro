import { createBrowserRouter, Navigate, RouterProvider } from "react-router";
import { MODES } from "@/features/timer/modes";
import { useTimerStore } from "@/features/timer/timerStore";
import { AppLayout } from "./AppLayout";
import { RouteError } from "./RouteError";
import FocusPage from "@/pages/FocusPage";
import ShortBreakPage from "@/pages/ShortBreakPage";
import LongBreakPage from "@/pages/LongBreakPage";
import HistoryPage from "@/pages/HistoryPage";

/** "/" (and unknown URLs) go to whichever timer mode is current. */
function CurrentModeRedirect() {
  const mode = useTimerStore((s) => s.mode);
  return <Navigate to={MODES[mode].path} replace />;
}

// To add a page: create it in src/pages, add a route here and (optionally) a link in AppLayout's NAV_LINKS.
const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      {
        // Errors in any page render inside the layout, so the header and nav stay usable.
        errorElement: <RouteError />,
        children: [
          { index: true, element: <CurrentModeRedirect /> },
          { path: MODES.focus.path, element: <FocusPage /> },
          { path: MODES.short.path, element: <ShortBreakPage /> },
          { path: MODES.long.path, element: <LongBreakPage /> },
          { path: "/history", element: <HistoryPage /> },
          // Loaded on demand: the map library is large and only this page needs it.
          { path: "/places", lazy: () => import("@/pages/PlacesPage").then((m) => ({ Component: m.default })) },
          { path: "*", element: <CurrentModeRedirect /> },
        ],
      },
    ],
  },
]);

export function App() {
  return <RouterProvider router={router} />;
}
