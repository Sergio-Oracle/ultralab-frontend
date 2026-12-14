"use client";

import { useEffect, useRef, useState } from "react";
import { CATALOG } from "@/labs/catalog";
import { Showcase } from "./showcase";

const KEYS = ["pendule", "pcr", "hohmann", "dosage", "poutre", "bras-robot", "molecule", "modulation"].filter((k) => CATALOG.some((s) => s.key === k));

/** Aperçu 3D en direct d'un équipement : image fixe d'abord, puis le rendu WebGL quand la page est prête. */
export function ShowcaseCard() {
  const host = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [live, setLive] = useState(false);
  const sc = useRef<Showcase | null>(null);
  const lastManual = useRef(0);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let cancelled = false;
    let timer = 0;
    const canvas = document.createElement("canvas");
    const boot = () => {
      if (cancelled) return;
      el.prepend(canvas);
      const s = Showcase.create(el, canvas);
      if (!s) {
        canvas.remove();
        return;
      }
      sc.current = s;
      s.show(KEYS[0]);
      s.start();
      setLive(true);
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        timer = window.setInterval(() => {
          if (!document.hidden && performance.now() > lastManual.current + 7000) setIndex((i) => (i + 1) % KEYS.length);
        }, 1000);
      }
    };
    // après le premier affichage : le texte et les boutons passent avant le 3D
    const hasIdle = "requestIdleCallback" in window;
    const idle = hasIdle ? window.requestIdleCallback(boot, { timeout: 1500 }) : window.setTimeout(boot, 300);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      if (hasIdle) window.cancelIdleCallback(idle);
      else window.clearTimeout(idle);
      sc.current?.dispose();
      sc.current = null;
      canvas.remove();
      setLive(false);
    };
  }, []);

  useEffect(() => {
    if (sc.current) sc.current.index = index;
  }, [index]);
  const [name, setName] = useState("Pendule simple");
  useEffect(() => {
    if (sc.current && live) setName(sc.current.show(KEYS[index]));
  }, [index, live]);

  return (
    <>
      <div className="stage-card" ref={host} aria-label="Aperçu 3D en direct d'un équipement">
        {!live && <img className="showcase-img" src="/img/labs/pendule.webp" width={720} height={405} alt="Pendule simple dans le laboratoire de physique" fetchPriority="high" />}
        <div className="stage-caption">
          <span className="live-dot" aria-hidden="true"></span>
          <span>{name}</span>
          <span className="stage-hint">Glissez pour tourner</span>
        </div>
      </div>
      {live && (
        <div className="dots" role="group" aria-label="Choisir l'aperçu">
          {KEYS.map((k, i) => (
            <button
              key={k}
              type="button"
              aria-label={`Aperçu : ${CATALOG.find((s) => s.key === k)?.name}`}
              aria-current={i === index ? "true" : undefined}
              onClick={() => {
                lastManual.current = performance.now() + 13000; // choix de l'utilisateur : pas de défilement automatique pendant 20 s
                setIndex(i);
              }}
            />
          ))}
        </div>
      )}
    </>
  );
}
