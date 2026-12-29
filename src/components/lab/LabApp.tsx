"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { LabController } from "@/lab/controller";
import { INITIAL } from "@/lab/store";
import { BackdropMenu } from "./BackdropMenu";
import { BrandMark, BrandName, BRAND } from "@/brand";
import { Drawer } from "./Drawer";
import { AssignmentBar } from "./AssignmentBar";
import { RoomBridge } from "./RoomBridge";
import styles from "./lab.module.css";

const noop = () => () => {};

export function LabApp({ account }: { account?: { name: string; logout: () => void } }) {
  const host = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const [ctl, setCtl] = useState<LabController | null>(null);
  const [drawer, setDrawer] = useState(true);
  const [help, setHelp] = useState(false);
  const [fond, setFond] = useState(false);
  const [diag, setDiag] = useState(false);
  const [devoir, setDevoir] = useState<number | null>(null);
  const [salle, setSalle] = useState<{ classId: number; mode: "student" | "follow" | "project"; uid?: number; assignmentId?: number } | null>(null);

  useEffect(() => {
    const c = new LabController(host.current!);
    c.attachCamera(video.current, overlay.current);
    setCtl(c);
    const q = new URLSearchParams(location.search);
    const cid = Number(q.get("salle"));
    if (Number.isInteger(cid) && cid > 0) {
      const suivre = Number(q.get("suivre"));
      if (Number.isInteger(suivre) && suivre > 0) setSalle({ classId: cid, mode: "follow", uid: suivre });
      else if (q.get("projeter") === "1") setSalle({ classId: cid, mode: "project" });
      else setSalle({ classId: cid, mode: "student" });
    }
    const d = Number(q.get("devoir"));
    if (Number.isInteger(d) && d > 0) {
      setDevoir(d);
      setDrawer(false);
    }
    if (c.store.get().equipment.length) setDrawer(false);
    return () => {
      c.dispose();
      setCtl(null);
    };
  }, []);

  const state = useSyncExternalStore(ctl ? ctl.store.subscribe : noop, ctl ? ctl.store.get : () => INITIAL, () => INITIAL);
  const camOn = state.phase === "running" || state.phase === "loading";
  const welcome = state.phase === "ready" || state.phase === "error" || state.phase === "loading";
  const p = state.perf;

  return (
    <div className={styles.root}>
      <div className={styles.stage} ref={host} />

      <header className={styles.top}>
        <Link className={styles.brand} href="/" aria-label={`${BRAND.full}, accueil`}>
          <BrandMark size={28} />
          <BrandName />
        </Link>
        <span className={styles.crumb}>Laboratoire virtuel · {state.equipment.find((e) => e.id === state.activeId)?.name ?? "paillasse vide"}</span>
        <span className={styles.spacer} />
        <Link className={`${styles.btn} ${styles.hideSmall}`} href="/classes">
          Mes classes
        </Link>
        <button type="button" className={`${styles.btn} ${drawer ? styles.on : ""}`} aria-pressed={drawer} onClick={() => setDrawer(!drawer)}>
          Matériel
        </button>
        <button
          type="button"
          className={`${styles.btn} ${styles.hideSmall} ${state.calib.active ? styles.on : ""}`}
          aria-pressed={state.calib.active}
          disabled={state.phase !== "running"}
          title="Pince aux deux extrémités de la zone où ta main est à l'aise"
          onClick={() => ctl?.toggleCalibration()}
        >
          Calibrer la zone
        </button>
        <button type="button" className={`${styles.btn} ${styles.hideSmall}`} disabled={!state.calib.custom} onClick={() => ctl?.resetCalibration()}>
          Zone par défaut
        </button>
        <button type="button" className={`${styles.btn} ${fond ? styles.on : ""}`} aria-pressed={fond} aria-haspopup="dialog" onClick={() => setFond(!fond)}>
          Fond
        </button>
        <button type="button" className={styles.btn} disabled={!state.equipment.length} onClick={() => ctl?.clearAll()}>
          Tout retirer
        </button>
        {account && (
          <span className={`${styles.who} ${styles.hideSmall}`} title="Compte connecté">
            {account.name}
          </span>
        )}
        {account && (
          <button type="button" className={`${styles.btn} ${styles.hideSmall}`} onClick={account.logout}>
            Se déconnecter
          </button>
        )}
        <button type="button" className={`${styles.btn} ${help ? styles.on : ""}`} aria-pressed={help} aria-label="Aide : gestes et souris" onClick={() => setHelp(!help)}>
          ?
        </button>
      </header>

      {ctl && fond && <BackdropMenu ctl={ctl} value={state.backdrop} onClose={() => setFond(false)} />}
      {ctl && devoir !== null && (
        <AssignmentBar ctl={ctl} id={devoir} onClass={(classId, role) => role === "student" && setSalle((s) => s ?? { classId, mode: "student", assignmentId: devoir })} />
      )}
      {ctl && salle && <RoomBridge ctl={ctl} classId={salle.classId} mode={salle.mode} uid={salle.uid} assignmentId={salle.assignmentId} />}
      {ctl && drawer && <Drawer ctl={ctl} state={state} onClose={() => setDrawer(false)} />}

      {state.toast && (
        <div className={`${styles.toast} ${state.toast.error ? styles.toastErr : ""}`} role="status">
          {state.toast.text}
        </div>
      )}

      {state.hint && (
        <div className={styles.hint} style={{ left: `${state.hint.x * 100}%`, top: `${state.hint.y * 100}%` }}>
          {state.hint.text}
        </div>
      )}

      {welcome && state.equipment.length === 0 && (
        <section className={styles.welcome} aria-labelledby="welcome-title">
          <h1 id="welcome-title">Bienvenue dans le laboratoire</h1>
          <p>
            Choisis un instrument dans le matériel, puis manipule-le à la souris tout de suite, ou active la caméra pour le saisir du bout des doigts : pincer pour attraper une pièce, deux mains pour agrandir ou tourner.
          </p>
          <div className={styles.actions}>
            <button type="button" className={`${styles.btn} ${styles.primary}`} disabled={state.phase === "loading" || !ctl} onClick={() => void ctl?.startCamera()}>
              {state.phase === "loading" ? state.message || "Chargement…" : "Activer la caméra"}
            </button>
            <button type="button" className={styles.btn} onClick={() => ctl?.useMouse()}>
              Continuer à la souris
            </button>
          </div>
          <p className={styles.err} role="alert">
            {state.phase === "error" ? state.message : !state.secure ? "Contexte non sécurisé : la caméra n'est autorisée que sur https ou localhost." : ""}
          </p>
          <p className={styles.fine}>La vidéo reste dans ton navigateur : rien n'est envoyé.</p>
        </section>
      )}
      {welcome && state.equipment.length > 0 && (
        <div className={styles.bar} role="region" aria-label="Gestes de la main">
          <span>{state.phase === "error" ? state.message : "Saisis les pièces à la souris, ou à la main avec la caméra."}</span>
          <button type="button" className={`${styles.btn} ${styles.primary} ${styles.small}`} disabled={state.phase === "loading" || !ctl} onClick={() => void ctl?.startCamera()}>
            {state.phase === "loading" ? state.message || "Chargement…" : "Activer la caméra"}
          </button>
          <button type="button" className={`${styles.btn} ${styles.small}`} onClick={() => ctl?.useMouse()}>
            Plus tard
          </button>
        </div>
      )}

      <div className={`${styles.dock} ${drawer ? styles.dockShift : ""}`}>
        {help && (
          <div className={styles.pop} role="dialog" aria-label="Aide">
            <h3>Comment manipuler</h3>
            <ul>
              <li>
                <b>Souris :</b> glisse une pièce (robinet, masse, cavalier) pour la régler ; glisse l'instrument pour le déplacer ; Maj + glisser ou clic droit pour le tourner ; molette pour l'agrandir.
              </li>
              <li>
                <b>Main :</b> pince pour saisir une pièce ou l'instrument ; deux mains pincées : agrandir, tourner à plat ; index pointé : le faire tourner dans tous les sens ; poing 0,6 s : tout remettre en place.
              </li>
              <li>Le panneau de commande flottant se règle à la souris comme au pincement.</li>
            </ul>
          </div>
        )}
        {p && state.phase === "running" && (
          <div className={styles.pop}>
            <button type="button" className={styles.chip} aria-expanded={diag} onClick={() => setDiag(!diag)}>
              {p.fps.toFixed(0)} images/s · diagnostic
            </button>
            {diag && (
              <div className={styles.perf} style={{ marginTop: 8 }}>
                <div>Détection : <span className={p.fps < 25 ? styles.bad : ""}>{p.fps.toFixed(0)} FPS</span> (cible ≥ 25)</div>
                <div>Inférence : <span className={p.inferMs > 30 ? styles.bad : ""}>{p.inferMs.toFixed(1)} ms</span> (max {p.inferMax.toFixed(0)})</div>
                <div>Latence ({p.latencyKind}) : <span className={p.latencyMs > 100 ? styles.bad : ""}>{p.latencyMs.toFixed(0)} ms</span> (cible &lt; 100)</div>
                <div>Calcul : {p.delegate} · caméra {p.camera}</div>
                <div>Zone : {p.zone}</div>
                <div>Mains : {p.hands}</div>
              </div>
            )}
          </div>
        )}
      </div>

      <div className={`${styles.cam} ${camOn ? "" : styles.camHidden}`}>
        <div className={styles.view}>
          <video ref={video} playsInline muted />
          <canvas ref={overlay} />
        </div>
        <div className={styles.cap}>
          <span>Tes mains</span>
          <span>{state.perf ? `${state.perf.fps.toFixed(0)} FPS` : "…"}</span>
        </div>
      </div>
    </div>
  );
}
