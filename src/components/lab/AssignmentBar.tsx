"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { observeParams } from "@/labs/kit";
import { CATALOG } from "@/labs/catalog";
import { ActionLog, clock, nextStep, remainingSeconds } from "@/lab/assignment";
import type { LabController } from "@/lab/controller";
import { notebook } from "@/lab/notebook";
import { policy } from "@/lab/policy";
import { ApiError, MODE_NAMES, api, fmtNum, maxPoints, type Assignment, type Submission } from "@/lib/classes";
import styles from "./assignment.module.css";

type Loaded = { assignment: Assignment; role: "teacher" | "student"; submission: Submission | null; offset: number };

/** Devoir en cours dans le laboratoire : énoncé, étapes guidées, aide, minuteur, conclusion et remise du travail. */
export function AssignmentBar({ ctl, id, onClass }: { ctl: LabController; id: number; onClass?: (classId: number, role: "teacher" | "student") => void }) {
  const [data, setData] = useState<Loaded | null>(null);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState(true);
  const [answer, setAnswer] = useState("");
  const [manual, setManual] = useState<ReadonlySet<number>>(new Set());
  const [hintFor, setHintFor] = useState<number | null>(null);
  const [helpUsed, setHelpUsed] = useState(0);
  const [saved, setSaved] = useState("");
  const [tick, setTick] = useState(0);
  const log = useRef<ActionLog | null>(null);
  const dirty = useRef(false);
  const posed = useRef(false);
  const nb = useSyncExternalStore(notebook.subscribe, notebook.get, notebook.get);
  const nowS = () => Math.floor(Date.now() / 1000) + (data?.offset ?? 0);

  // chargement, démarrage (étudiant) et mise en place du matériel
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const r = await api<{ assignment: Assignment; role: "teacher" | "student"; submission: Submission | null; now: number }>("GET", `/api/assignments/${id}`);
        let sub = r.submission;
        let now = r.now;
        if (r.role === "student" && !sub) {
          const s = await api<{ submission: Submission; now: number }>("POST", `/api/assignments/${id}/start`, {});
          sub = s.submission;
          now = s.now;
        }
        if (!live) return;
        const offset = now - Math.floor(Date.now() / 1000);
        log.current = new ActionLog(sub?.started ?? now);
        if (sub?.log) log.current.load(sub.log);
        if (sub?.notebook) notebook.replace(sub.notebook);
        else notebook.clear();
        setAnswer(sub?.answer ?? "");
        setHelpUsed(sub?.helpUsed ?? 0);
        policy.set(r.role === "student" ? r.assignment.mode : null);
        setData({ assignment: r.assignment, role: r.role, submission: sub, offset });
        onClass?.(r.assignment.classId, r.role);
      } catch (e) {
        if (live) setErr(e instanceof ApiError ? e.message : "Devoir inaccessible");
      }
    })();
    return () => {
      live = false;
      policy.set(null);
    };
  }, [id]);

  useEffect(() => {
    if (!data || posed.current) return;
    posed.current = true;
    const known = CATALOG.some((s) => s.key === data.assignment.equipment);
    if (!known) return setErr("L'instrument de ce devoir n'existe plus dans le catalogue.");
    ctl.clearAll();
    ctl.pose(data.assignment.equipment);
  }, [data, ctl]);

  // journal des réglages
  const readonly = !data || data.role === "teacher" || data.submission?.status === "rendu";
  useEffect(() => {
    if (readonly) return;
    return observeParams((_k, p, v, remote) => {
      log.current?.push(p, v, Math.floor(Date.now() / 1000) + (data?.offset ?? 0), remote); // réglé par l'enseignant : tracé comme une aide
      dirty.current = true;
    });
  }, [readonly, data?.offset]);

  const save = useCallback(
    async (submit: boolean) => {
      if (!data || data.role !== "student") return null;
      const r = await api<{ submission: Submission }>("PUT", `/api/assignments/${id}/submission`, {
        notebook: notebook.get(),
        log: log.current?.entries ?? [],
        answer,
        helpUsed,
        submit,
      });
      dirty.current = false;
      return r.submission;
    },
    [data, id, answer, helpUsed],
  );

  // enregistrement automatique et horloge
  useEffect(() => {
    if (readonly) return;
    const t = window.setInterval(() => {
      setTick((n) => n + 1);
      if (dirty.current) {
        save(false)
          .then(() => setSaved(`Enregistré à ${new Date().toLocaleTimeString("fr-FR")}`))
          .catch(() => setSaved("Enregistrement impossible : connexion perdue ?"));
      }
    }, 1000);
    return () => window.clearInterval(t);
  }, [readonly, save]);
  useEffect(() => {
    dirty.current = true;
  }, [answer, nb, helpUsed]);

  if (err) return <aside className={styles.bar} role="alert"><p className={styles.err}>{err}</p><a className={styles.link} href="/classes">Mes classes</a></aside>;
  if (!data) return <aside className={styles.bar}><p>Chargement du devoir…</p></aside>;

  const a = data.assignment;
  const sub = data.submission;
  void tick;
  const eq = ctl.activeEquipment();
  const get = (p: string) => (eq && eq.params.some((q) => q.id === p) ? eq.getParam(p) : undefined);
  const spec = CATALOG.find((s) => s.key === a.equipment);
  const label = (p: string) => spec?.params.find((q) => q.id === p)?.label ?? p;
  const shown = (p: string, v: number) => {
    const sp = spec?.params.find((q) => q.id === p);
    return sp?.options ? (sp.options[v] ?? String(v)) : `${fmtNum(v)}${sp?.unit ? ` ${sp.unit}` : ""}`;
  };
  const left = sub ? remainingSeconds(sub.started, a.durationMin, a.due, nowS()) : null;
  const guided = a.mode === "guide";
  const cur = guided ? nextStep(a.steps, get, manual) : -1;
  const done = sub?.status === "rendu";

  const askHelp = (kind: "hint" | "do") => {
    if (cur < 0) return;
    const st = a.steps[cur];
    setHelpUsed((n) => n + 1);
    if (kind === "hint") setHintFor(cur);
    else if (st.set && eq) {
      eq.setParam(st.set.param, st.set.value);
      log.current?.push(st.set.param, st.set.value, nowS(), true);
    } else setHintFor(cur);
  };

  const hand = async () => {
    if (!window.confirm("Rendre ton travail ? Tu ne pourras plus le modifier, sauf si l'enseignant le rouvre.")) return;
    try {
      const s = await save(true);
      if (s) setData({ ...data, submission: { ...(sub as Submission), ...s } });
    } catch (e) {
      setSaved(e instanceof ApiError ? e.message : "Remise impossible");
    }
  };

  return (
    <aside className={styles.bar} aria-label="Devoir">
      <header className={styles.head}>
        <div>
          <span className={`${styles.badge} ${styles[a.mode]}`}>{MODE_NAMES[a.mode]}</span>
          <h2>{a.title}</h2>
        </div>
        <button type="button" className={styles.fold} aria-expanded={open} aria-label={open ? "Replier le devoir" : "Déplier le devoir"} onClick={() => setOpen(!open)}>
          {open ? "−" : "+"}
        </button>
      </header>
      {open && (
        <div className={styles.body}>
          {data.role === "teacher" && <p className={styles.note}>Aperçu enseignant : rien n'est enregistré.</p>}
          {left !== null && !done && data.role === "student" && (
            <p className={`${styles.timer} ${left < 0 ? styles.late : left < 120 ? styles.soon : ""}`} role="timer">
              {left >= 0 ? `Temps restant ${clock(left)}` : "Temps écoulé : ton rendu sera marqué en retard"}
            </p>
          )}
          {a.instructions && <p className={styles.instr}>{a.instructions}</p>}
          {guided && a.steps.length > 0 && (
            <ol className={styles.steps}>
              {a.steps.map((s, i) => {
                const ok = i < (cur < 0 ? a.steps.length : cur) || cur < 0 || (!!s.when && get(s.when.param) !== undefined && get(s.when.param)! >= s.when.min - 1e-9 && get(s.when.param)! <= s.when.max + 1e-9) || manual.has(i);
                return (
                  <li key={i} className={`${ok ? styles.ok : ""} ${i === cur ? styles.current : ""}`}>
                    <span>{s.text}</span>
                    {s.when && <small> (règle « {label(s.when.param)} » sur {shown(s.when.param, s.when.min)}{s.when.max !== s.when.min ? ` à ${shown(s.when.param, s.when.max)}` : ""})</small>}
                    {!s.when && !ok && i === cur && (
                      <button type="button" className={styles.mini} onClick={() => setManual(new Set([...manual, i]))}>
                        C'est fait
                      </button>
                    )}
                    {hintFor === i && s.hint && <em className={styles.hint}>Indice : {s.hint}</em>}
                  </li>
                );
              })}
            </ol>
          )}
          {guided && !done && data.role === "student" && cur >= 0 && (
            <div className={styles.row}>
              <button type="button" className={styles.btn} onClick={() => askHelp("hint")}>
                Je suis perdu
              </button>
              {a.steps[cur]?.set && (
                <button type="button" className={styles.btn} onClick={() => askHelp("do")}>
                  Fais-le pour moi
                </button>
              )}
              <span className={styles.small}>
                Aides utilisées : {helpUsed}
                {a.helpPenalty > 0 ? ` (−${fmtNum(a.helpPenalty)} point par aide)` : ""}
              </span>
            </div>
          )}
          {a.rubric.length > 0 && (
            <details className={styles.rubric}>
              <summary>Barème sur {fmtNum(maxPoints(a.rubric))} points</summary>
              <ul>
                {a.rubric.map((c) => (
                  <li key={c.label}>
                    {c.label} <b>{fmtNum(c.points)}</b>
                  </li>
                ))}
              </ul>
            </details>
          )}
          {data.role === "student" && (
            <>
              <p className={styles.small}>
                Relève tes mesures avec « Cahier de mesures » (menu Matériel) : il est joint à ton rendu ({nb.length} relevé{nb.length > 1 ? "s" : ""}).
              </p>
              <label className={styles.lab}>
                Ta conclusion
                <textarea value={answer} readOnly={done} maxLength={8000} rows={5} placeholder="Résultats, incertitudes, ce que tu en conclus…" onChange={(e) => setAnswer(e.target.value)} />
              </label>
              {done ? (
                <div className={styles.final}>
                  <b>Travail rendu{sub?.late ? " (en retard)" : ""}.</b>
                  {sub?.grade != null && (
                    <p>
                      Note : <b>{fmtNum(sub.grade)}</b> / {fmtNum(maxPoints(a.rubric))}
                      {sub.penalty > 0 ? ` (dont −${fmtNum(sub.penalty)} pour les aides)` : ""}
                      {sub.comment ? <><br />{sub.comment}</> : null}
                    </p>
                  )}
                </div>
              ) : (
                <div className={styles.row}>
                  <button type="button" className={styles.btn} onClick={() => save(false).then(() => setSaved(`Enregistré à ${new Date().toLocaleTimeString("fr-FR")}`)).catch((e) => setSaved(e.message))}>
                    Enregistrer
                  </button>
                  <button type="button" className={`${styles.btn} ${styles.primary}`} onClick={() => void hand()}>
                    Rendre mon travail
                  </button>
                </div>
              )}
              {saved && <p className={styles.small} role="status">{saved}</p>}
            </>
          )}
          <a className={styles.link} href="/classes">← Mes classes</a>
        </div>
      )}
    </aside>
  );
}
