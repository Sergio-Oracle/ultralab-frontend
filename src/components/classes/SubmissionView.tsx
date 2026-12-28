"use client";

import { useEffect, useState } from "react";
import { CATALOG } from "@/labs/catalog";
import { ApiError, MODE_NAMES, api, fmtDate, fmtNum, maxPoints, type Assignment, type Submission } from "@/lib/classes";
import { Crumbs } from "./ClassesApp";
import styles from "./classes.module.css";

interface Data {
  submission: Submission;
  assignment: Assignment;
  student: { name: string; email: string };
}

/** Compte rendu d'un étudiant : mesures, conclusion, journal ; notation (enseignant) ; impression en PDF. */
export function SubmissionView({ id, go }: { id: number; go: (to: string) => void }) {
  const [d, setD] = useState<Data | null>(null);
  const [role, setRole] = useState<"teacher" | "student" | null>(null);
  const [scores, setScores] = useState<string[]>([]);
  const [comment, setComment] = useState("");
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");

  const load = () =>
    api<Data>("GET", `/api/submissions/${id}`)
      .then(async (x) => {
        setD(x);
        setScores(x.assignment.rubric.map((_, i) => (x.submission.scores ? String(x.submission.scores[i]) : "")));
        setComment(x.submission.comment);
        // l'enseignant de la classe peut noter : on le sait si la liste des rendus du devoir est accessible
        try {
          await api("GET", `/api/assignments/${x.assignment.id}/submissions`);
          setRole("teacher");
        } catch {
          setRole("student");
        }
      })
      .catch((e: ApiError) => setErr(e.message));
  useEffect(() => void load(), [id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (err) return <p className={styles.err} role="alert">{err}</p>;
  if (!d || !role) return <p className={styles.muted}>Chargement…</p>;
  const { submission: s, assignment: a } = d;
  const spec = CATALOG.find((x) => x.key === a.equipment);
  const label = (p: string) => spec?.params.find((q) => q.id === p)?.label ?? p;
  const show = (p: string, v: number) => {
    const sp = spec?.params.find((q) => q.id === p);
    return sp?.options ? sp.options[v] ?? String(v) : `${fmtNum(v)}${sp?.unit ? ` ${sp.unit}` : ""}`;
  };
  const teacher = role === "teacher";
  const raw = scores.reduce((t, x) => t + (Number(x.replace(",", ".")) || 0), 0);
  const penalty = a.helpPenalty * s.helpUsed;
  const total = Math.max(0, raw - penalty);

  const save = async () => {
    setMsg("");
    try {
      const r = await api<{ grade: number }>("PUT", `/api/submissions/${id}/grade`, { scores: scores.map((x) => Number(x.replace(",", ".")) || 0), comment });
      setMsg(`Note enregistrée : ${fmtNum(r.grade)}`);
      void load();
    } catch (e) {
      setMsg((e as ApiError).message);
    }
  };
  const reopen = async () => {
    if (!window.confirm("Rouvrir ce devoir ? L'étudiant pourra modifier et rendre à nouveau son travail.")) return;
    await api("PUT", `/api/submissions/${id}/grade`, { reopen: true });
    go(`devoir/${a.id}/rendus`);
  };

  return (
    <>
      <Crumbs items={teacher ? [{ to: "", label: "Mes classes" }, { to: `classe/${a.classId}`, label: "Classe" }, { to: `devoir/${a.id}/rendus`, label: a.title }, { label: d.student.name }] : [{ to: "", label: "Mes classes" }, { to: `classe/${a.classId}`, label: "Classe" }, { label: a.title }]} />
      <section className={styles.card}>
        <div className={styles.row}>
          <h1>Compte rendu : {a.title}</h1>
          <span className={styles.spacer} />
          <button type="button" className={`${styles.btn} ${styles.noprint}`} onClick={() => window.print()}>Imprimer / PDF</button>
        </div>
        <p className={styles.muted}>
          {d.student.name} ({d.student.email}) · {spec?.name ?? a.equipment} · mode {MODE_NAMES[a.mode]}
          <br />
          Commencé le {fmtDate(s.started)} · rendu le {fmtDate(s.submitted)}{s.late ? " (en retard)" : ""} · aides utilisées : {s.helpUsed}
        </p>
        {a.instructions && <p className={styles.pre}>{a.instructions}</p>}
      </section>
      <section className={styles.card}>
        <h2>Mesures relevées ({s.notebook?.length ?? 0})</h2>
        {s.notebook?.length === 0 && <p className={styles.muted}>Aucun relevé dans le cahier de mesures.</p>}
        {s.notebook?.map((e, i) => (
          <div key={i}>
            <b>{e.equipment}</b> <span className={styles.small}>{new Date(e.t).toLocaleString("fr-FR")}</span>
            <table className={styles.nbt}>
              <tbody>
                {e.settings.map((r) => <tr key={"s" + r.label}><td className={styles.small}>réglage · {r.label}</td><td>{r.value}</td></tr>)}
                {e.readings.map((r) => <tr key={"m" + r.label}><td>{r.label}</td><td><b>{r.value}</b></td></tr>)}
              </tbody>
            </table>
          </div>
        ))}
      </section>
      <section className={styles.card}>
        <h2>Conclusion de l'étudiant</h2>
        {s.answer ? <p className={styles.pre}>{s.answer}</p> : <p className={styles.muted}>Aucune conclusion écrite.</p>}
      </section>
      <section className={styles.card}>
        <h2>Journal des manipulations ({s.log?.length ?? 0})</h2>
        <details>
          <summary className={styles.noprint} style={{ cursor: "pointer" }}>Afficher le détail</summary>
          <div className={styles.scroll}>
            <table className={styles.table}>
              <thead><tr><th>Temps</th><th>Réglage</th><th>Valeur</th><th /></tr></thead>
              <tbody>
                {s.log?.slice(0, 400).map((l, i) => (
                  <tr key={i}>
                    <td>{Math.floor(l.t / 60)} min {String(l.t % 60).padStart(2, "0")} s</td>
                    <td>{label(l.p)}</td>
                    <td>{show(l.p, l.v)}</td>
                    <td>{l.help ? <span className={`${styles.badge} ${styles.gray}`}>aide</span> : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>
      <section className={styles.card}>
        <h2>Notation</h2>
        {a.rubric.length === 0 ? <p className={styles.muted}>Ce devoir n'a pas de barème.</p> : (
          <table className={styles.table}>
            <thead><tr><th>Critère</th><th className={styles.num}>Points</th></tr></thead>
            <tbody>
              {a.rubric.map((c, i) => (
                <tr key={i}>
                  <td>{c.label}</td>
                  <td className={styles.num}>
                    {teacher ? (
                      <input aria-label={`Note pour ${c.label}`} inputMode="decimal" value={scores[i]} onChange={(e) => setScores(scores.map((x, k) => (k === i ? e.target.value : x)))} style={{ width: 70, textAlign: "right" }} />
                    ) : fmtNum(s.scores?.[i] ?? null)}{" "}
                    / {fmtNum(c.points)}
                  </td>
                </tr>
              ))}
              {a.helpPenalty > 0 && <tr><td>Pénalité d'aide ({s.helpUsed} × {fmtNum(a.helpPenalty)})</td><td className={styles.num}>− {fmtNum(teacher ? penalty : s.penalty)}</td></tr>}
            </tbody>
            <tfoot>
              <tr><td className={styles.total}>Total</td><td className={`${styles.num} ${styles.total}`}>{teacher ? fmtNum(total) : fmtNum(s.grade)} / {fmtNum(maxPoints(a.rubric))}</td></tr>
            </tfoot>
          </table>
        )}
        {teacher ? (
          <div className={`${styles.form} ${styles.noprint}`} style={{ marginTop: 10 }}>
            <label>
              Commentaire pour l'étudiant
              <textarea rows={3} maxLength={2000} value={comment} onChange={(e) => setComment(e.target.value)} />
            </label>
            <div className={styles.row}>
              <button type="button" className={`${styles.btn} ${styles.primary}`} onClick={() => void save()}>Enregistrer la note</button>
              {s.status === "rendu" && <button type="button" className={styles.btn} onClick={() => void reopen()}>Rouvrir le devoir</button>}
              {msg && <span className={styles.ok} role="status">{msg}</span>}
            </div>
          </div>
        ) : s.comment ? <p className={styles.pre}>{s.comment}</p> : null}
      </section>
    </>
  );
}
