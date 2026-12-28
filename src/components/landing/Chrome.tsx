"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { BrandMark, BrandName, BRAND } from "@/brand";
import { useAuth } from "@/lib/auth";

/** Racine de l'accueil : porte la classe qui isole les styles et fait apparaître les blocs au défilement. */
export function RevealRoot({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    el.classList.add("js");
    const items = el.querySelectorAll<HTMLElement>(".reveal");
    if (!("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      items.forEach((i) => i.classList.add("in"));
      return;
    }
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
    return () => io.disconnect();
  }, []);
  return (
    <div className="landing" ref={root}>
      {children}
    </div>
  );
}

/** Annonce fermable (mémorisée pour la session). */
export function Announce({ count, labs }: { count: number; labs: number }) {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    try {
      if (sessionStorage.getItem("ultralab.announce") === "x") setHidden(true);
    } catch {
      /* stockage indisponible : l'annonce reste affichée */
    }
  }, []);
  if (hidden) return null;
  return (
    <div className="announce" role="region" aria-label="Annonce">
      <div className="wrap announce-in">
        <p>
          <strong>Nouveau :</strong> {count} équipements dans {labs} laboratoires — pendule, circuit RLC, PCR, RSA, poutre en flexion…
        </p>
        <a className="btn btn-ghost btn-sm" href="#catalogue">Voir le catalogue</a>
        <button
          className="announce-x"
          type="button"
          aria-label="Fermer l'annonce"
          onClick={() => {
            setHidden(true);
            try {
              sessionStorage.setItem("ultralab.announce", "x");
            } catch {
              /* ignoré */
            }
          }}
        >
          ×
        </button>
      </div>
    </div>
  );
}

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const burger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) {
        setOpen(false);
        burger.current?.focus();
      }
    };
    const mq = window.matchMedia("(min-width: 1080px)");
    const onMq = (m: MediaQueryListEvent) => m.matches && setOpen(false);
    document.addEventListener("keydown", onKey);
    mq.addEventListener("change", onMq);
    return () => {
      document.removeEventListener("keydown", onKey);
      mq.removeEventListener("change", onMq);
    };
  }, [open]);
  return (
    <header className="site-header" id="top">
      <div className="wrap bar">
        <Link className="brand" href="/" aria-label={`${BRAND.full}, accueil`}>
          <BrandMark />
          <BrandName />
        </Link>
        <button
          ref={burger}
          className="burger"
          type="button"
          aria-expanded={open}
          aria-controls="nav"
          aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
          onClick={() => setOpen(!open)}
        >
          <span></span>
          <span></span>
          <span></span>
        </button>
        <nav className={`nav${open ? " open" : ""}`} id="nav" aria-label="Navigation principale" onClick={(e) => (e.target as HTMLElement).closest("a") && setOpen(false)}>
          <a href="#catalogue">Laboratoires</a>
          <a href="#pourquoi">Pourquoi</a>
          <a href="#fonctionnement">Fonctionnement</a>
          <a href="#technologie">Technologie</a>
          <a href="https://github.com/Sergio-Oracle/ultralab-frontend/tree/main/docs" rel="noopener">Documentation</a>
          <NavAccount />
          <Link href="/classes">Mes classes</Link>
          <Link className="btn btn-primary nav-cta" href="/lab">Entrer dans le laboratoire</Link>
        </nav>
      </div>
    </header>
  );
}

/** Lien de compte de l'en-tête : « Se connecter », ou le nom de la personne déjà connectée. */
function NavAccount() {
  const { state } = useAuth();
  if (state.status === "in") return <span className="nav-user" title="Compte connecté">{state.user.name}</span>;
  if (state.status === "loading") return null;
  return <Link href="/lab">Se connecter</Link>;
}
