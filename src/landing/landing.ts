import "./landing.css";

// Partie légère de l'accueil : navigation, annonce, apparition au défilement. Le 3D et le catalogue se chargent après le premier affichage.
document.documentElement.classList.add("js");

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T | null;

// Annonce fermable (mémorisée pour la session)
const announce = $("announce");
if (announce) {
  try {
    if (sessionStorage.getItem("spatial.announce") === "x") announce.hidden = true;
  } catch { /* stockage indisponible : l'annonce reste affichée */ }
  $("announce-x")?.addEventListener("click", () => {
    announce.hidden = true;
    try { sessionStorage.setItem("spatial.announce", "x"); } catch { /* ignoré */ }
  });
}

// Menu mobile
const burger = $<HTMLButtonElement>("burger");
const nav = $("nav");
if (burger && nav) {
  const set = (open: boolean) => {
    nav.classList.toggle("open", open);
    burger.setAttribute("aria-expanded", String(open));
    burger.setAttribute("aria-label", open ? "Fermer le menu" : "Ouvrir le menu");
  };
  burger.addEventListener("click", () => set(!nav.classList.contains("open")));
  nav.addEventListener("click", (e) => (e.target as HTMLElement).closest("a") && set(false));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && nav.classList.contains("open")) {
      set(false);
      burger.focus();
    }
  });
  window.matchMedia("(min-width: 1080px)").addEventListener("change", (m) => m.matches && set(false));
}

// Apparition au défilement
const items = document.querySelectorAll<HTMLElement>(".reveal");
if ("IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          e.target.classList.add("in");
          io.unobserve(e.target);
        }
      }
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
  );
  items.forEach((i) => io.observe(i));
} else {
  items.forEach((i) => i.classList.add("in"));
}

// Catalogue et aperçu 3D : après le premier affichage, pour ne pas retarder le texte et les boutons.
const later = (fn: () => void) => ("requestIdleCallback" in window ? (window as unknown as { requestIdleCallback: (f: () => void, o: object) => void }).requestIdleCallback(fn, { timeout: 1500 }) : setTimeout(fn, 200));
window.addEventListener("load", () => later(() => void import("./live").then((m) => m.start())));
