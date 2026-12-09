import { useEffect, useState } from "react";

// Leva a tela para o topo: a janela e qualquer área com rolagem própria (ex.: .page).
export function scrollToTop() {
  const reset = () => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    document.querySelectorAll<HTMLElement>("*").forEach(el => {
      if (el.scrollTop > 0 || el.scrollLeft > 0) {
        const style = getComputedStyle(el);
        if (/(auto|scroll)/.test(style.overflowY + style.overflowX)) { el.scrollTop = 0; el.scrollLeft = 0; }
      }
    });
  };
  reset();
  requestAnimationFrame(() => { reset(); requestAnimationFrame(reset); });
  window.setTimeout(reset, 120);
}

export function navigate(path: string) {
  if (window.location.pathname + window.location.search === path) return;
  window.history.pushState({}, "", path);
  window.dispatchEvent(new PopStateEvent("popstate"));
  scrollToTop();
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
