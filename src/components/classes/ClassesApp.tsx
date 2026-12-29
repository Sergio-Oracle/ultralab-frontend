"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { BrandMark, BrandName, BRAND } from "@/brand";
import { CATALOG } from "@/labs/catalog";
import {
  ApiError, MODE_NAMES, api, fmtDate, fmtNum, maxPoints, type Assignment, type ClassInfo, type Mode, type StudentRow,
} from "@/lib/classes";
import { AssignmentEditor } from "./AssignmentEditor";
import { Submissions } from "./Submissions";
import { RoomView } from "./RoomView";
import { SubmissionView } from "./SubmissionView";
import styles from "./classes.module.css";

/** Navigation par fragment d'adresse : #/classe/3, #/devoir/nouveau/3, #/devoir/5/modifier, #/devoir/5/rendus, #/rendu/9 */
function useRoute(): [string[], (to: string) => void] {
  const read = () => (typeof location === "undefined" ? [] : location.hash.replace(/^#\/?/, "").split("/").filter(Boolean));
  const [r, setR] = useState<string[]>(read);
  useEffect(() => {
    const f = () => setR(read());
    f();
    window.addEventListener("hashchange", f);
    return () => window.removeEventListener("hashchange", f);
  }, []);
  return [r, (to) => (location.hash = to ? `#/${to}` : "")];
}

export const equipmentName = (key: string) => CATALOG.find((s) => s.key === key)?.name ?? key;

export function ClassesApp({ account }: { account: { name: string; logout: () => void } }) {
  const [route, go] = useRoute();
  const [head, a, b] = route;
  return (
    <div className={styles.page}>
      <header className={`${styles.top} ${styles.noprint}`}>
        <Link href="/" className={styles.brand} aria-label={`${BRAND.full}, accueil`}>
          <BrandMark size={28} />
          <BrandName />
        </Link>
        <span className={styles.spacer} />
        <Link className={styles.btn} href="/lab">Laboratoire</Link>
        <span className={styles.who}>{account.name}</span>
        <button type="button" className={styles.btn} onClick={account.logout}>Se déconnecter</button>
      </header>
      <main className={styles.main}>
        {head === "classe" && a ? <ClassView id={Number(a)} go={go} />
          : head === "devoir" && a === "nouveau" && b ? <AssignmentEditor classId={Number(b)} go={go} />
          : head === "devoir" && a && b === "modifier" ? <AssignmentEditor assignmentId={Number(a)} go={go} />
          : head === "devoir" && a && b === "rendus" ? <Submissions assignmentId={Number(a)} go={go} />
          : head === "rendu" && a ? <SubmissionView id={Number(a)} go={go} />
          : head === "salle" && a ? <RoomView classId={Number(a)} go={go} />
          : <ClassList go={go} />}
      </main>
    </div>
  );
}

function Crumbs({ items }: { items: { to?: string; label: string }[] }) {
  return (
    <nav className={`${styles.crumbs} ${styles.noprint}`} aria-label="Fil d'Ariane">
      {items.map((it, i) => (
        <span key={i}>
          {i > 0 && " › "}
          {it.to !== undefined ? <a href={`#/${it.to}`}>{it.label}</a> : it.label}
        </span>
      ))}
    </nav>
  );
}
export { Crumbs };

function ClassList({ go }: { go: (to: string) => void }) {
  const [list, setList] = useState<ClassInfo[] | null>(null);
  const [err, setErr] = useState("");
  const load = useCallback(() => api<{ classes: ClassInfo[] }>("GET", "/api/classes").then((r) => setList(r.classes)).catch((e: ApiError) => setErr(e.message)), []);
  useEffect(() => void load(), [load]);

  const create = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const name = String(new FormData(e.currentTarget).get("name"));
    setErr("");
    try {
      const r = await api<{ class: ClassInfo }>("POST", "/api/classes", { name });
      go(`classe/${r.class.id}`);
    } catch (x) {
      setErr((x as ApiError).message);
    }
  };
  const join = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const code = String(new FormData(e.currentTarget).get("code"));
    setErr("");
    try {
      const r = await api<{ class: ClassInfo }>("POST", "/api/classes/join", { code });
      go(`classe/${r.class.id}`);
    } catch (x) {
      setErr((x as ApiError).message);
    }
  };

  return (
    <>
      <h1>Mes classes</h1>
      <p className={styles.muted}>Une classe réunit des étudiants autour de devoirs de laboratoire. Celui qui crée une classe en est l'enseignant ; les autres la rejoignent avec son code.</p>
      {err && <p className={styles.err} role="alert">{err}</p>}
      <section className={styles.grid} aria-label="Classes">
        {list === null && <p className={styles.muted}>Chargement…</p>}
        {list?.length === 0 && <p className={styles.muted}>Aucune classe pour l'instant : crée la tienne ou rejoins celle de ton enseignant.</p>}
        {list?.map((c) => (
          <button key={c.id} type="button" className={styles.tile} onClick={() => go(`classe/${c.id}`)}>
            <b>{c.name}</b>
            <span>
              <span className={`${styles.badge} ${c.role === "teacher" ? "" : styles.gray}`}>{c.role === "teacher" ? "Enseignant" : "Étudiant"}</span>
            </span>
            {c.role === "teacher" && <span className={styles.muted}>{c.students} étudiant{(c.students ?? 0) > 1 ? "s" : ""} · code {c.code}</span>}
          </button>
        ))}
      </section>
      <div className={styles.two}>
        <section className={styles.card}>
          <h2>Rejoindre une classe</h2>
          <form className={styles.form} onSubmit={(e) => void join(e)}>
            <label>
              Code donné par l'enseignant
              <input name="code" required maxLength={12} autoComplete="off" placeholder="K7M3QX" style={{ textTransform: "uppercase" }} />
            </label>
            <button className={`${styles.btn} ${styles.primary}`} type="submit">Rejoindre</button>
          </form>
        </section>
        <section className={styles.card}>
          <h2>Créer une classe</h2>
          <form className={styles.form} onSubmit={(e) => void create(e)}>
            <label>
              Nom de la classe
              <input name="name" required maxLength={80} placeholder="Licence 2 Physique — TP d'électronique" />
            </label>
            <button className={`${styles.btn} ${styles.primary}`} type="submit">Créer</button>
          </form>
        </section>
      </div>
    </>
  );
}

interface ClassData {
  class: ClassInfo;
  assignments: Assignment[];
  students?: { id: number; name: string; email: string; joined: number }[];
}

function ClassView({ id, go }: { id: number; go: (to: string) => void }) {
  const [d, setD] = useState<ClassData | null>(null);
  const [err, setErr] = useState("");
  const load = useCallback(() => api<ClassData>("GET", `/api/classes/${id}`).then(setD).catch((e: ApiError) => setErr(e.message)), [id]);
  useEffect(() => void load(), [load]);
  if (err) return <><Crumbs items={[{ to: "", label: "Mes classes" }]} /><p className={styles.err} role="alert">{err}</p></>;
  if (!d) return <p className={styles.muted}>Chargement…</p>;
  const teacher = d.class.role === "teacher";

  const newCode = async () => {
    if (!window.confirm("Générer un nouveau code ? L'ancien ne fonctionnera plus pour rejoindre la classe.")) return;
    await api("POST", `/api/classes/${id}/code`, {});
    void load();
  };
  const del = async (a: Assignment) => {
    if (!window.confirm(`Supprimer « ${a.title} » et tous les rendus associés ?`)) return;
    await api("DELETE", `/api/assignments/${a.id}`);
    void load();
  };

  return (
    <>
      <Crumbs items={[{ to: "", label: "Mes classes" }, { label: d.class.name }]} />
      <div className={styles.row}>
        <h1>{d.class.name}</h1>
        <span className={`${styles.badge} ${teacher ? "" : styles.gray}`}>{teacher ? "Enseignant" : "Étudiant"}</span>
        <span className={styles.spacer} />
        {teacher ? (
          <button type="button" className={`${styles.btn} ${styles.primary}`} onClick={() => go(`salle/${id}`)}>Salle de TP en direct</button>
        ) : (
          <Link className={styles.btn} href={`/lab?salle=${id}`}>Laboratoire de la classe</Link>
        )}
      </div>
      {teacher && (
        <section className={styles.card}>
          <div className={styles.row}>
            <span>Code d'accès :</span>
            <span className={styles.code} aria-label={`Code ${d.class.code}`}>{d.class.code}</span>
            <button type="button" className={styles.btn} onClick={() => void navigator.clipboard?.writeText(d.class.code ?? "")}>Copier</button>
            <button type="button" className={styles.btn} onClick={() => void newCode()}>Nouveau code</button>
          </div>
          <p className={styles.small}>Donne ce code à tes étudiants : ils le saisissent dans « Rejoindre une classe ».</p>
        </section>
      )}
      <section aria-label="Devoirs" className={styles.rows}>
        <div className={styles.row}>
          <h2 style={{ margin: 0 }}>Devoirs</h2>
          <span className={styles.spacer} />
          {teacher && <button type="button" className={`${styles.btn} ${styles.primary}`} onClick={() => go(`devoir/nouveau/${id}`)}>Nouveau devoir</button>}
        </div>
        {d.assignments.length === 0 && <p className={styles.muted}>{teacher ? "Aucun devoir : crée le premier." : "Aucun devoir publié pour l'instant."}</p>}
        {d.assignments.map((a) => (
          <article key={a.id} className={styles.card}>
            <div className={styles.row}>
              <b>{a.title}</b>
              <span className={`${styles.badge} ${styles[a.mode] ?? ""}`}>{MODE_NAMES[a.mode as Mode]}</span>
              {!a.published && <span className={`${styles.badge} ${styles.gray}`}>Brouillon</span>}
              <span className={styles.spacer} />
              {a.due && <span className={styles.muted}>À rendre avant le {fmtDate(a.due)}</span>}
            </div>
            <p className={styles.muted} style={{ margin: "4px 0 8px" }}>
              {equipmentName(a.equipment)}
              {a.durationMin ? ` · ${a.durationMin} min` : ""}
              {a.rubric.length ? ` · sur ${fmtNum(maxPoints(a.rubric))} points` : ""}
              {teacher && a.counts ? ` · ${a.counts.submitted} rendu${a.counts.submitted > 1 ? "s" : ""}, ${a.counts.started} commencé${a.counts.started > 1 ? "s" : ""}, ${a.counts.graded} noté${a.counts.graded > 1 ? "s" : ""}` : ""}
            </p>
            {a.instructions && <p style={{ margin: "0 0 10px" }}>{a.instructions.length > 220 ? a.instructions.slice(0, 220) + "…" : a.instructions}</p>}
            <div className={styles.row}>
              {teacher ? (
                <>
                  <button type="button" className={`${styles.btn} ${styles.primary}`} onClick={() => go(`devoir/${a.id}/rendus`)}>Rendus et notes</button>
                  <Link className={styles.btn} href={`/lab?devoir=${a.id}`}>Aperçu</Link>
                  <button type="button" className={styles.btn} onClick={() => go(`devoir/${a.id}/modifier`)}>Modifier</button>
                  <button type="button" className={`${styles.btn} ${styles.danger}`} onClick={() => void del(a)}>Supprimer</button>
                </>
              ) : (
                <>
                  {a.mine?.status === "rendu" ? (
                    <>
                      <span className={`${styles.badge} ${styles.green}`}>Rendu{a.mine.late ? " en retard" : ""}</span>
                      {a.mine.grade != null && <b>Note : {fmtNum(a.mine.grade)} / {fmtNum(maxPoints(a.rubric))}</b>}
                      <button type="button" className={styles.btn} onClick={() => go(`rendu/${a.mine!.id}`)}>Voir mon rendu</button>
                    </>
                  ) : (
                    <Link className={`${styles.btn} ${styles.primary}`} href={`/lab?devoir=${a.id}`}>{a.mine ? "Reprendre dans le laboratoire" : "Commencer dans le laboratoire"}</Link>
                  )}
                </>
              )}
            </div>
          </article>
        ))}
      </section>
      {teacher && (
        <section className={styles.card}>
          <h2>Étudiants ({d.students?.length ?? 0})</h2>
          {d.students?.length === 0 ? <p className={styles.muted}>Personne n'a encore rejoint la classe.</p> : (
            <div className={styles.scroll}>
              <table className={styles.table}>
                <thead><tr><th>Nom</th><th>E-mail</th><th>Inscrit le</th></tr></thead>
                <tbody>{d.students?.map((s) => <tr key={s.id}><td>{s.name}</td><td>{s.email}</td><td>{fmtDate(s.joined)}</td></tr>)}</tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </>
  );
}

export type { StudentRow };
