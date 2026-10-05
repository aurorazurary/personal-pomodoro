import { useEffect, useState } from "react";

const query = "(prefers-color-scheme: dark)";

export function useColorScheme(): "light" | "dark" {
  const [dark, setDark] = useState(() => typeof matchMedia !== "undefined" && matchMedia(query).matches);
  useEffect(() => {
    const mq = matchMedia(query);
    const onChange = () => setDark(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return dark ? "dark" : "light";
}
