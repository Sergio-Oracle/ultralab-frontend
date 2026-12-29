"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { CATALOG, inLab } from "@/labs/catalog";
import { LABS, type LabId } from "@/labs/kit";
import type { LabController } from "@/lab/controller";
import type { LabState } from "@/lab/store";
import { notebook, toCsv } from "@/lab/notebook";
import { AnalysisTools } from "./Analysis";
import { Carnet } from "./Carnet";
import styles from "./lab.module.css";

/** Réglages au clavier et pour lecteur d'écran : les mêmes que ceux du panneau 3D, repliés par défaut. */
function AccessibleSettings({ ctl, activeId }: { ctl: LabController; activeId: string }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => tick((n) => n + 1), 300);
    return () => window.clearInterval(t);
  }, []);
  const eq = ctl.activeEquipment();
  if (!eq || eq.id !== activeId) return null;
  return (
    <details className={styles.access}>
      <summary>Réglages au clavier (accessibilité)</summary>
      {eq.params.map((p) => {
        const v = eq.getParam(p.id);
        const text = p.options ? p.options[v] : `${Number(v.toFixed(3))}${p.unit ? ` ${p.unit}` : ""}`;
        return (
          <label key={p.id} className={styles.param}>
            <span>{p.label}</span>
            <span className={styles.pv}>{text}</span>
            <input type="range" min={p.min} max={p.max} step={p.step} value={v} aria-label={p.label} onChange={(e) => eq.setParam(p.id, Number(e.target.value))} />
          </label>
        );
      })}
      <div className={styles.readout} role="status">
        {eq.readout().map((r) => (
          <div key={r.label} className={r.warn ? styles.warn : undefined}>
            <span>{r.label}</span>
            <span>{r.value}</span>
          </div>
        ))}
      </div>
    </details>
  );
}

/** Cahier de mesures : relever l'instrument actif, relire, exporter en CSV pour le compte rendu. */
function Notebook({ ctl }: { ctl: LabController }) {
  const list = useSyncExternalStore(notebook.subscribe, notebook.get, notebook.get);
  const download = () => {
    const url = URL.createObjectURL(new Blob([toCsv(list)], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "cahier-de-mesures.csv";
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <details className={styles.access}>
      <summary>Cahier de mesures ({list.length})</summary>
      <div className={styles.row}>
        <button
          type="button"
          className={`${styles.btn} ${styles.small}`}
          onClick={() => {
            const eq = ctl.activeEquipment();
            if (eq) notebook.record(eq);
          }}
        >
          Relever les mesures
        </button>
        <button type="button" className={`${styles.btn} ${styles.small}`} disabled={list.length === 0} onClick={download}>
          Exporter (CSV)
        </button>
        <button type="button" className={`${styles.btn} ${styles.small} ${styles.warnBtn}`} disabled={list.length === 0} onClick={() => notebook.clear()}>
          Vider
        </button>
      </div>
      {list.map((e, i) => (
        <div key={e.t + "-" + i} className={styles.readout}>
          <div>
            <b>{e.equipment}</b>
            <span>
              {new Date(e.t).toLocaleTimeString("fr-FR")}{" "}
              <button type="button" className={styles.x} aria-label="Supprimer ce relevé" onClick={() => notebook.remove(i)}>
                ×
              </button>
            </span>
          </div>
          {e.readings.map((r) => (
            <div key={r.label}>
              <span>{r.label}</span>
              <span>{r.value}</span>
            </div>
          ))}
        </div>
      ))}
    </details>
  );
}

/** Tiroir « Matériel du laboratoire » : on choisit la discipline, puis on pose l'instrument sur la paillasse. */
export function Drawer({ ctl, state, onClose }: { ctl: LabController; state: LabState; onClose: () => void }) {
  const [lab, setLab] = useState<LabId>(() => (CATALOG.find((s) => s.key === new URLSearchParams(location.search).get("poser"))?.lab ?? "physique"));
  const active = state.equipment.find((e) => e.id === state.activeId) ?? null;
  return (
    <aside className={styles.drawer} aria-label="Matériel du laboratoire">
      <div className={styles.drawerHead}>
        <h2>Matériel du laboratoire</h2>
        <button className={styles.x} type="button" aria-label="Fermer le matériel" onClick={onClose}>
          ×
        </button>
      </div>
      <div className={styles.chips} role="group" aria-label="Discipline">
        {LABS.filter((l) => inLab(l.id).length > 0).map((l) => (
          <button key={l.id} type="button" className={styles.chip} aria-pressed={l.id === lab} title={l.blurb} onClick={() => setLab(l.id)}>
            {l.name}
          </button>
        ))}
      </div>
      <div className={styles.list}>
        {inLab(lab).map((s) => (
          <div key={s.key} className={styles.card}>
            <img src={`/img/labs/${s.key}.webp`} alt="" width={720} height={405} loading="lazy" decoding="async" />
            <div>
              <h3>{s.name}</h3>
              <p>{s.blurb}</p>
              <button
                type="button"
                onClick={() => {
                  ctl.pose(s.key);
                  onClose();
                }}
              >
                Poser sur la paillasse
              </button>
            </div>
          </div>
        ))}
      </div>
      {active ? (
        <div className={styles.current}>
          <div className={styles.currentHead}>
            <b>Sur la paillasse : {active.name}</b>
          </div>
          {state.equipment.length > 1 && (
            <div className={styles.row}>
              {state.equipment.map((e) => (
                <button key={e.id} type="button" className={styles.chip} aria-pressed={e.id === active.id} onClick={() => ctl.select(e.id)}>
                  {e.name}
                </button>
              ))}
            </div>
          )}
          <div className={styles.row}>
            {state.panelFor !== active.id && (
              <button type="button" className={`${styles.btn} ${styles.small}`} onClick={() => ctl.select(active.id)}>
                Afficher le panneau de commande
              </button>
            )}
            <button type="button" className={`${styles.btn} ${styles.small} ${styles.warnBtn}`} onClick={() => ctl.remove(active.id)}>
              Retirer
            </button>
          </div>
          <AccessibleSettings ctl={ctl} activeId={active.id} />
          <Notebook ctl={ctl} />
          <AnalysisTools ctl={ctl} />
          <Carnet />
        </div>
      ) : (
        <p className={styles.empty}>Rien sur la paillasse pour l'instant : choisis un instrument ci-dessus.</p>
      )}
    </aside>
  );
}
