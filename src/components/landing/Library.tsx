"use client";

import Link from "next/link";
import { useState } from "react";
import { CATALOG } from "@/labs/catalog";
import { LABS, type LabId } from "@/labs/kit";

/** Bibliothèque filtrable par discipline : chaque carte ouvre le laboratoire avec l'équipement déjà posé. */
export function Library() {
  const [current, setCurrent] = useState<LabId | "all">("all");
  const list = CATALOG.filter((s) => current === "all" || s.lab === current);
  const chips: { id: LabId | "all"; label: string }[] = [
    { id: "all", label: `Toutes (${CATALOG.length})` },
    ...LABS.map((l) => ({ id: l.id, label: `${l.name} (${CATALOG.filter((s) => s.lab === l.id).length})` })).filter((c) => !c.label.endsWith("(0)")),
  ];
  return (
    <>
      <div className="chips" role="group" aria-label="Filtrer par discipline">
        {chips.map((c) => (
          <button key={c.id} type="button" className="chip" aria-pressed={c.id === current} onClick={() => setCurrent(c.id)}>
            {c.label}
          </button>
        ))}
      </div>
      <div className="grid" aria-live="polite">
        {list.map((s) => (
          <Link key={s.key} className="card" href={`/lab?poser=${s.key}`}>
            <img src={`/img/labs/${s.key}.webp`} width={720} height={405} alt={s.name} loading="lazy" decoding="async" />
            <div className="ct">
              <span className="lab">{LABS.find((l) => l.id === s.lab)?.name}</span>
              <h3>{s.name}</h3>
              <p>{s.blurb}</p>
              <span className="go">Essayer →</span>
            </div>
          </Link>
        ))}
      </div>
    </>
  );
}
