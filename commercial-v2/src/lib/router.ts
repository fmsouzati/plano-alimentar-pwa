import { useEffect, useState } from "react";

export function navigate(path: string) {
  if (window.location.pathname + window.location.search === path) return;
  window.history.pushState({}, "", path);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

export function usePath() {
  const [location, setLocation] = useState(window.location.pathname + window.location.search);
  useEffect(() => {
    const handler = () => setLocation(window.location.pathname + window.location.search);
    window.addEventListener("popstate", handler);
    return () => window.removeEventListener("popstate", handler);
  }, []);
  return location.split("?")[0];
}
