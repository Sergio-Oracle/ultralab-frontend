"use client";

import { useEffect, useState } from "react";
import { ApiError, api, fmtDate, fmtNum, maxPoints, type Assignment, type Criterion, type StudentRow } from "@/lib/classes";
import { Crumbs } from "./ClassesApp";
import styles from "./classes.module.css";

/** Rendus d'un devoir : état de chaque étudiant, notes, export CSV. */
export function Submissions({ assignmentId, go }: { assignmentId: number; go: (to: string) => void }) {
  const [a, setA] = useState<Assignment | null>(null);
  const [rows, setRows] = useState<StudentRow[] | null>(null);
  const [rubric, setRubric] = useState<Criterion[]>([]);
  const [err, setErr] = useState("");
  useEffect(() => {
    Promise.all([api<{ assignment: Assignment }>("GET", `/api/assignments/${assignmentId}`), api<{ students: StudentRow[]; rubric: Criterion[] }>("GET", `/api/assignments/${assignmentId}/submissions`)])
      .then(([x, y]) => {
        setA(x.assignment);
        setRows(y.students);
        setRubric(y.rubric);
      })
      .catch((e: ApiError) => setErr(e.message));
  }, [assignmentId]);

  const exportCsv = async () => {
    const res = await fetch(`/api/assignments/${assignmentId}/export.csv`, { credentials: "same-origin" });
    if (!res.ok) return setErr("Export impossible");
    const url = URL.createObjectURL(await res.blob());
    const link = document.createElement("a");
    link.href = url;
    link.download = `notes-${(a?.title ?? "devoir").replace(/[^\p{L}\p{N}]+/gu, "-")}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (err) return <p className={styles.err} role="alert">{err}</p>;
  if (!a || !rows) return <p className={styles.muted}>Chargement…</p>;
  const graded = rows.filter((r) => r.grade !== null);
  const mean = graded.length ? graded.reduce((s, r) => s + (r.grade ?? 0), 0) / graded.length : null;
  return (
    <>
      <Crumbs items={[{ to: "", label: "Mes classes" }, { to: `classe/${a.classId}`, label: "Classe" }, { label: a.title }]} />
      <div className={styles.row}>
        <h1>{a.title}</h1>
        <span className={styles.spacer} />
        <button type="button" className={styles.btn} onClick={() => void exportCsv()}>Exporter les notes (CSV)</button>
      </div>
      <p className={styles.muted}>
        {rows.filter((r) => r.status === "rendu").length} rendu(s) sur {rows.length} étudiant(s) · {graded.length} noté(s)
        {mean !== null ? ` · moyenne ${fmtNum(mean)}${rubric.length ? ` / ${fmtNum(maxPoints(rubric))}` : ""}` : ""}
      </p>
      <section className={`${styles.card} ${styles.scroll}`}>
        {rows.length === 0 ? <p className={styles.muted}>Aucun étudiant dans la classe.</p> : (
          <table className={styles.table}>
            <thead>
              <tr><th>Étudiant</th><th>État</th><th>Commencé</th><th>Rendu</th><th className={styles.num}>Aides</th><th className={styles.num}>Note</th><th /></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.userId}>
                  <td><b>{r.name}</b><br /><span className={styles.small}>{r.email}</span></td>
                  <td>
                    <span className={`${styles.badge} ${r.status === "rendu" ? styles.green : styles.gray}`}>{r.status}</span>
                    {r.late && <span className={`${styles.badge} ${styles.red}`} style={{ marginLeft: 4 }}>en retard</span>}
                  </td>
                  <td>{fmtDate(r.started)}</td>
                  <td>{fmtDate(r.submitted)}</td>
                  <td className={styles.num}>{r.helpUsed ?? "—"}</td>
                  <td className={styles.num}>{r.grade === null ? "—" : `${fmtNum(r.grade)}${rubric.length ? ` / ${fmtNum(maxPoints(rubric))}` : ""}`}</td>
                  <td>{r.submissionId !== null && <button type="button" className={styles.btn} onClick={() => go(`rendu/${r.submissionId}`)}>{r.grade === null ? "Corriger" : "Revoir"}</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}
