"use client";

import { useEffect, useRef, useState } from "react";
import { asRemote, observeParams, type Equipment } from "@/labs/kit";
import type { LabController } from "@/lab/controller";
import { openRoom, snapshotParams, type RoomEvent, type RoomHandle, type RoomStatus } from "@/lib/room";
import styles from "./room.module.css";

type Mode = "student" | "follow" | "project";
type Props = { ctl: LabController; classId: number; mode: Mode; uid?: number; assignmentId?: number };

const HEARTBEAT_MS = 5000;

/** Applique des réglages reçus à un équipement, sans les confondre avec ceux de la personne qui l'a devant elle. */
function applyRemote(eq: Equipment, params: Record<string, number>, skip?: (id: string) => boolean) {
  asRemote(() => {
    for (const [id, v] of Object.entries(params)) {
      if (!eq.params.some((p) => p.id === id) || skip?.(id)) continue;
      if (eq.getParam(id) !== v) eq.setParam(id, v);
    }
  });
}

/**
 * Salle de TP partagée, côté laboratoire :
 * - student : publie l'état de sa paillasse, reçoit les réglages de l'enseignant et sa projection, peut lever la main ;
 * - follow  : l'enseignant suit un étudiant, voit son instrument en 3D et peut le régler ;
 * - project : l'enseignant montre son instrument à toute la classe.
 */
export function RoomBridge({ ctl, classId, mode, uid, assignmentId }: Props) {
  const [status, setStatus] = useState<RoomStatus>("connexion");
  const [role, setRole] = useState<"teacher" | "student" | null>(null);
  const [note, setNote] = useState("");
  const [hand, setHand] = useState(false);
  const [proj, setProj] = useState<{ key: string; params: Record<string, number> } | null>(null);
  const [watching, setWatching] = useState(false);
  const [who, setWho] = useState("");
  const room = useRef<RoomHandle | null>(null);
  const mirror = useRef<Equipment | null>(null);
  const noteTimer = useRef<number | undefined>(undefined);
  const roleRef = useRef<"teacher" | "student" | null>(null);
  const projRef = useRef<{ key: string; params: Record<string, number> } | null>(null);
  const watchingRef = useRef(false);
  const localAt = useRef<Record<string, number>>({});
  const pending = useRef<Record<string, number>>({});
  const flash = (t: string) => {
    setNote(t);
    window.clearTimeout(noteTimer.current);
    noteTimer.current = window.setTimeout(() => setNote(""), 5000);
  };

  const own = (): Equipment | null => {
    const act = ctl.activeEquipment();
    if (act && act !== mirror.current) return act;
    return ctl.allEquipment().find((e) => e !== mirror.current) ?? null;
  };
  const dropMirror = () => {
    if (mirror.current) ctl.remove(mirror.current.id);
    mirror.current = null;
    watchingRef.current = false;
    setWatching(false);
  };
  const showKey = (key: string, params: Record<string, number>, skip?: (id: string) => boolean) => {
    if (!mirror.current || mirror.current.key !== key || !ctl.allEquipment().includes(mirror.current)) {
      dropMirror();
      ctl.pose(key);
      mirror.current = ctl.activeEquipment();
      watchingRef.current = true;
      setWatching(true);
    }
    if (mirror.current) applyRemote(mirror.current, params, skip);
  };

  useEffect(() => {
    projRef.current = proj;
  }, [proj]);

  useEffect(() => {
    const onEvent = (e: RoomEvent) => {
      if (e.type === "hello") {
        roleRef.current = e.role;
        setRole(e.role);
        if (mode === "student" && e.projection) {
          projRef.current = e.projection;
          setProj(e.projection);
        }
        if (mode === "follow") {
          const u = e.users?.find((x) => x.uid === uid);
          if (u) {
            setWho(u.name);
            if (u.key) showKey(u.key, u.params);
          }
        }
        return;
      }
      if (mode === "student") {
        if (e.type === "set") {
          const eq = ctl.allEquipment().find((x) => x !== mirror.current && x.key === e.key);
          if (eq) {
            applyRemote(eq, e.params);
            flash("Ton enseignant a réglé ton instrument.");
          }
        } else if (e.type === "project") {
          projRef.current = { key: e.key, params: e.params };
          setProj({ key: e.key, params: e.params });
          if (watchingRef.current) showKey(e.key, e.params);
        } else if (e.type === "project_stop") {
          projRef.current = null;
          setProj(null);
          if (watchingRef.current) {
            dropMirror();
            flash("La démonstration est terminée.");
          }
        }
      } else if (mode === "follow" && e.type === "state" && e.uid === uid) {
        setWho(e.name);
        if (e.key) showKey(e.key, e.params, (id) => Date.now() - (localAt.current[id] ?? 0) < 1500);
      } else if (mode === "follow" && e.type === "leave" && e.uid === uid) {
        flash(`${e.name} a quitté la salle.`);
      }
    };
    const handle = openRoom(classId, onEvent, setStatus);
    room.current = handle;

    // envoi : état de la paillasse (étudiant) ou projection (enseignant), au plus ~5 fois par seconde
    let last = "";
    let lastAt = 0;
    const push = (force = false) => {
      if (mode === "follow") return;
      if (mode === "student" && roleRef.current === "teacher") return;
      const eq = mode === "project" ? ctl.activeEquipment() : own();
      if (!eq) return;
      const params = snapshotParams(eq);
      const sig = eq.key + JSON.stringify(params);
      const now = Date.now();
      if (!force && sig === last && now - lastAt < HEARTBEAT_MS) return;
      last = sig;
      lastAt = now;
      if (mode === "project") void handle.send({ type: "project", key: eq.key, params });
      else void handle.state({ key: eq.key, params, readout: eq.readout().slice(0, 6), assignmentId });
    };
    const tick = window.setInterval(() => push(), 1000);
    let debounce = 0;
    const off = observeParams((key, id, value, remote) => {
      if (mode === "follow") {
        if (remote || key !== mirror.current?.key) return; // seuls les gestes de l'enseignant partent vers l'étudiant
        localAt.current[id] = Date.now();
        pending.current[id] = value;
        window.clearTimeout(debounce);
        debounce = window.setTimeout(() => {
          const params = pending.current;
          pending.current = {};
          void handle.send({ type: "set", to: uid, key, params });
        }, 120);
      } else {
        window.clearTimeout(debounce);
        debounce = window.setTimeout(() => push(), 250);
      }
    });
    return () => {
      off();
      window.clearInterval(tick);
      window.clearTimeout(debounce);
      window.clearTimeout(noteTimer.current);
      if (mode === "project") void handle.send({ type: "project_stop" });
      handle.close();
      room.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classId, mode, uid, assignmentId, ctl]);

  const toggleHand = () => {
    const up = !hand;
    setHand(up);
    void room.current?.send({ type: "hand", up });
  };
  const watch = () => {
    if (proj) showKey(proj.key, proj.params);
  };
  const leaveWatch = () => {
    dropMirror();
    setNote("");
  };

  const chip =
    status === "connecté" ? (mode === "follow" ? `Tu suis ${who || "un étudiant"} : tu peux régler son instrument` : mode === "project" ? "Projection à la classe en cours" : "Salle de TP : connecté") : status === "reconnexion" ? "Salle de TP : connexion perdue, nouvel essai…" : "Salle de TP : connexion…";

  return (
    <div className={styles.wrap} role="region" aria-label="Salle de TP">
      <div className={`${styles.chip} ${status === "connecté" ? styles.on : styles.off}`} role="status">
        <span className={styles.dot} aria-hidden="true" />
        {chip}
        {mode === "student" && role === "student" && (
          <button type="button" className={`${styles.mini} ${hand ? styles.active : ""}`} aria-pressed={hand} onClick={toggleHand}>
            {hand ? "Baisser la main" : "Lever la main"}
          </button>
        )}
        {mode !== "student" && (
          <a className={styles.mini} href={`/classes#/salle/${classId}`}>
            Retour à la salle
          </a>
        )}
      </div>
      {note && <div className={styles.note} role="status">{note}</div>}
      {mode === "student" && proj && !watching && (
        <div className={styles.proj}>
          <b>Démonstration de l'enseignant</b>
          <span>Il montre un instrument à toute la classe.</span>
          <div className={styles.row}>
            <button type="button" className={styles.go} onClick={watch}>
              Regarder
            </button>
            <button type="button" className={styles.mini} onClick={() => setProj(null)}>
              Ignorer
            </button>
          </div>
        </div>
      )}
      {mode === "student" && watching && (
        <div className={styles.proj}>
          <b>Tu regardes la démonstration</b>
          <span>L'instrument suit celui de l'enseignant. Le tien est resté en place.</span>
          <button type="button" className={styles.mini} onClick={leaveWatch}>
            Revenir à ma paillasse
          </button>
        </div>
      )}
    </div>
  );
}
