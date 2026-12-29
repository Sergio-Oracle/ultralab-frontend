"use client";

import { useEffect, useRef, useState } from "react";
import { CATALOG } from "@/labs/catalog";
import { openRoom, type RoomEvent, type RoomHandle, type RoomStatus, type RoomUser } from "@/lib/room";
import { Crumbs } from "./ClassesApp";
import styles from "./classes.module.css";

const IDLE_S = 30;

/** Salle de TP en direct : la paillasse de chaque étudiant, les mains levées, le dépannage et la projection à la classe. */
export function RoomView({ classId, go }: { classId: number; go: (to: string) => void }) {
  const [users, setUsers] = useState<Record<number, RoomUser>>({});
  const [hands, setHands] = useState<Set<number>>(new Set());
  const [status, setStatus] = useState<RoomStatus>("connexion");
  const [projecting, setProjecting] = useState(false);
  const [now, setNow] = useState(() => Date.now() / 1000);
  const [err, setErr] = useState("");
  const room = useRef<RoomHandle | null>(null);

  useEffect(() => {
    const onEvent = (e: RoomEvent) => {
      if (e.type === "hello") {
        if (e.role !== "teacher") return setErr("Cette salle est réservée à l'enseignant de la classe.");
        setUsers(Object.fromEntries((e.users ?? []).map((u) => [u.uid, u])));
        setHands(new Set(e.hands ?? []));
        setProjecting(!!e.projection);
      } else if (e.type === "state") {
        setUsers((u) => ({ ...u, [e.uid]: { uid: e.uid, name: e.name, key: e.key, params: e.params, readout: e.readout, ts: e.ts, assignmentId: e.assignmentId } }));
      } else if (e.type === "join") {
        setUsers((u) => (u[e.uid] ? u : { ...u, [e.uid]: { uid: e.uid, name: e.name, key: null, params: {}, readout: [], ts: 0 } }));
      } else if (e.type === "leave") {
        setUsers((u) => {
          const { [e.uid]: _gone, ...rest } = u;
          void _gone;
          return rest;
        });
        setHands((h) => new Set([...h].filter((x) => x !== e.uid)));
      } else if (e.type === "hand") {
        setHands((h) => {
          const n = new Set(h);
          if (e.up) n.add(e.uid);
          else n.delete(e.uid);
          return n;
        });
      }
    };
    const r = openRoom(classId, onEvent, setStatus);
    room.current = r;
    const t = window.setInterval(() => setNow(Date.now() / 1000), 1000);
    return () => {
      window.clearInterval(t);
      r.close();
    };
  }, [classId]);

  const list = Object.values(users).sort((a, b) => Number(hands.has(b.uid)) - Number(hands.has(a.uid)) || a.name.localeCompare(b.name));
  const age = (ts: number) => (ts ? Math.max(0, Math.round(now - ts)) : null);
  const stopProjection = () => {
    void room.current?.send({ type: "project_stop" });
    setProjecting(false);
  };

  if (err) return <><Crumbs items={[{ to: "", label: "Mes classes" }]} /><p className={styles.err} role="alert">{err}</p></>;
  return (
    <>
      <Crumbs items={[{ to: "", label: "Mes classes" }, { to: `classe/${classId}`, label: "Classe" }, { label: "Salle de TP en direct" }]} />
      <div className={styles.row}>
        <h1>Salle de TP en direct</h1>
        <span className={`${styles.badge} ${status === "connecté" ? styles.green : styles.gray}`} role="status">{status === "connecté" ? `${list.length} présent${list.length > 1 ? "s" : ""}` : status === "reconnexion" ? "connexion perdue, nouvel essai…" : "connexion…"}</span>
        <span className={styles.spacer} />
        <a className={`${styles.btn} ${styles.primary}`} href={`/lab?salle=${classId}&projeter=1`}>Projeter mon instrument</a>
        {projecting && <button type="button" className={styles.btn} onClick={stopProjection}>Arrêter la projection</button>}
      </div>
      <p className={styles.muted}>Chaque carte montre la paillasse d'un étudiant connecté à la classe. « Suivre et dépanner » ouvre son instrument en 3D : tu le vois bouger et tu peux le régler à sa place, il le voit aussi.</p>
      {list.length === 0 && <p className={styles.card}>Personne n'est connecté pour l'instant. Les étudiants apparaissent ici dès qu'ils ouvrent le laboratoire de la classe ou un devoir.</p>}
      <section className={styles.grid} aria-label="Paillasses des étudiants">
        {list.map((u) => {
          const a = age(u.ts);
          const idle = a === null || a > IDLE_S;
          const name = CATALOG.find((s) => s.key === u.key)?.name;
          return (
            <article key={u.uid} className={styles.card} style={{ opacity: idle ? 0.7 : 1, borderColor: hands.has(u.uid) ? "#e6b800" : undefined }}>
              <div className={styles.row}>
                <b>{u.name}</b>
                {hands.has(u.uid) && <span className={`${styles.badge}`} style={{ background: "#fff4d6", color: "#7a5a00" }}>✋ main levée</span>}
              </div>
              <p className={styles.muted} style={{ margin: "2px 0 6px" }}>
                {name ?? (u.key ? u.key : "pas encore d'instrument")}
                {a !== null ? ` · il y a ${a} s` : ""}
                {u.assignmentId ? " · en devoir" : ""}
              </p>
              {u.readout.slice(0, 4).map((r) => (
                <div key={r.label} className={styles.small} style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <span>{r.label}</span>
                  <b>{r.value}</b>
                </div>
              ))}
              <div className={styles.row} style={{ marginTop: 8 }}>
                <a className={styles.btn} aria-disabled={!u.key} style={u.key ? undefined : { pointerEvents: "none", opacity: 0.5 }} href={`/lab?salle=${classId}&suivre=${u.uid}`}>Suivre et dépanner</a>
              </div>
            </article>
          );
        })}
      </section>
      <p className={styles.small}>
        <button type="button" className={styles.link} onClick={() => go(`classe/${classId}`)}>← Retour à la classe</button>
      </p>
    </>
  );
}
