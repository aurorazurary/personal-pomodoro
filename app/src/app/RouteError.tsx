import { isRouteErrorResponse, useRouteError } from "react-router";

/** Shown when a page fails to render or load (e.g. a stale tab after the app was updated). */
export function RouteError() {
  const error = useRouteError();
  const message = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : String(error);
  const staleBundle = /dynamically imported module|Importing a module script failed/i.test(message);

  return (
    <section className="card" style={{ textAlign: "center" }}>
      <h2>Something went wrong</h2>
      <p style={{ color: "var(--muted)" }}>
        {staleBundle
          ? "The app was updated since this tab was opened. Reload to get the latest version."
          : "This page hit an error. Your sessions and settings are safe; reloading usually fixes it."}
      </p>
      <button className="btn btn-primary" onClick={() => window.location.reload()}>
        Reload
      </button>
      <details style={{ marginTop: 16, color: "var(--muted)", fontSize: "0.85rem" }}>
        <summary>Details</summary>
        <code>{message}</code>
      </details>
    </section>
  );
}
