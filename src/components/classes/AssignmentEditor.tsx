"use client";

import { useEffect, useState, type FormEvent } from "react";
import { CATALOG } from "@/labs/catalog";
import { LABS } from "@/labs/kit";
import { TPS, tpById, type TP } from "@/labs/tp";
import { ApiError, MODE_HELP, MODE_NAMES, api, fmtNum, maxPoints, type Assignment, type Criterion, type Mode, type Step } from "@/lib/classes";
import { Crumbs } from "./ClassesApp";
import styles from "./classes.module.css";

const toLocal = (s: number | null) => {
  if (!s) return "";
  const d = new Date(s * 1000);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

/** Création et modification d'un devoir : tout ce qui touche à la notation est fixé ici par l'enseignant. */
export function AssignmentEditor({ classId, assignmentId, go }: { classId?: number; assignmentId?: number; go: (to: string) => void }) {
  const [cid, setCid] = useState(classId ?? 0);
  const [loaded, setLoaded] = useState(!assignmentId);
  const [title, setTitle] = useState("");
  const [equipment, setEquipment] = useState(CATALOG[0].key);
  const [mode, setMode] = useState<Mode>("libre");
  const [instructions, setInstructions] = useState("");
  const [due, setDue] = useState("");
  const [duration, setDuration] = useState("");
  const [penalty, setPenalty] = useState("0");
  const [rubric, setRubric] = useState<Criterion[]>([]);
  const [steps, setSteps] = useState<Step[]>([]);
  const [published, setPublished] = useState(true);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [tp, setTp] = useState<TP | null>(null);

  useEffect(() => {
    if (!assignmentId) return;
    api<{ assignment: Assignment }>("GET", `/api/assignments/${assignmentId}`)
      .then(({ assignment: a }) => {
        setCid(a.classId);
        setTitle(a.title);
        setEquipment(a.equipment);
        setMode(a.mode);
        setInstructions(a.instructions);
        setDue(toLocal(a.due));
        setDuration(a.durationMin ? String(a.durationMin) : "");
        setPenalty(String(a.helpPenalty));
        setRubric(a.rubric);
        setSteps(a.steps);
        setPublished(a.published);
        setLoaded(true);
      })
      .catch((e: ApiError) => setErr(e.message));
  }, [assignmentId]);

  /** Remplit le devoir avec un TP de la bibliothèque : tout reste modifiable, et les points restent à fixer par l'enseignant. */
  const applyTp = (id: string) => {
    const t = tpById(id) ?? null;
    setTp(t);
    if (!t) return;
    setTitle(t.titre);
    setEquipment(t.equipment);
    setMode("guide");
    setInstructions(t.enonce);
    setDuration(String(t.duree));
    setSteps(t.steps.map((x) => ({ ...x })));
    setRubric(t.criteres.map((label) => ({ label, points: 0 })));
  };

  const spec = CATALOG.find((s) => s.key === equipment);
  const params = spec?.params ?? [];

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    const body = {
      title, equipment, mode, instructions, rubric, published,
      steps: mode === "guide" ? steps.filter((s) => s.text.trim()) : [],
      helpPenalty: Number(penalty.replace(",", ".")) || 0,
      due: due ? Math.floor(new Date(due).getTime() / 1000) : null,
      durationMin: duration ? Number(duration) : null,
    };
    try {
      if (assignmentId) await api("PATCH", `/api/assignments/${assignmentId}`, body);
      else await api("POST", `/api/classes/${cid}/assignments`, body);
      go(`classe/${cid}`);
    } catch (x) {
      setErr(x instanceof ApiError ? x.message : "Enregistrement impossible");
      setBusy(false);
    }
  };

  const upStep = (i: number, p: Partial<Step>) => setSteps(steps.map((s, k) => (k === i ? { ...s, ...p } : s)));
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= steps.length) return;
    const c = steps.slice();
    [c[i], c[j]] = [c[j], c[i]];
    setSteps(c);
  };

  if (!loaded) return err ? <p className={styles.err} role="alert">{err}</p> : <p className={styles.muted}>Chargement…</p>;

  return (
    <>
      <Crumbs items={[{ to: "", label: "Mes classes" }, { to: `classe/${cid}`, label: "Classe" }, { label: assignmentId ? "Modifier le devoir" : "Nouveau devoir" }]} />
      <h1>{assignmentId ? "Modifier le devoir" : "Nouveau devoir"}</h1>
      {!assignmentId && (
        <section className={`${styles.card} ${styles.form}`} aria-label="Bibliothèque de TP">
          <label>
            Partir d'un TP de la bibliothèque (facultatif)
            <select value={tp?.id ?? ""} onChange={(e) => applyTp(e.target.value)}>
              <option value="">Je pars d'une page blanche</option>
              {[...new Set(TPS.map((t) => t.equipment))].map((k) => (
                <optgroup key={k} label={CATALOG.find((s) => s.key === k)?.name ?? k}>
                  {TPS.filter((t) => t.equipment === k).map((t) => <option key={t.id} value={t.id}>{t.niveau} · {t.titre}</option>)}
                </optgroup>
              ))}
            </select>
          </label>
          {tp && (
            <>
              <p className={styles.small}>Durée conseillée {tp.duree} min · niveau {tp.niveau}. Objectifs : {tp.objectifs.join(" ; ")}. <b>Les points du barème restent à fixer par toi</b> : les critères sont proposés, à 0 point.</p>
              <details>
                <summary>Corrigé (valeurs exactes du modèle de l'instrument, à garder pour toi)</summary>
                <ul>{tp.corrige().map((a) => <li key={a.label}><b>{a.label}</b> : {a.value}</li>)}</ul>
              </details>
            </>
          )}
        </section>
      )}
      <form className={styles.form} onSubmit={(e) => void submit(e)}>
        <section className={`${styles.card} ${styles.form}`}>
          <label>
            Titre
            <input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={120} placeholder="Filtre RC : fréquence de coupure" />
          </label>
          <label>
            Instrument
            <select value={equipment} onChange={(e) => setEquipment(e.target.value)}>
              {LABS.map((l) => {
                const items = CATALOG.filter((s) => s.lab === l.id);
                return items.length ? (
                  <optgroup key={l.id} label={l.name}>
                    {items.map((s) => <option key={s.key} value={s.key}>{s.name}</option>)}
                  </optgroup>
                ) : null;
              })}
            </select>
          </label>
          <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className={styles.lab}>Mode</legend>
            <div className={styles.modes}>
              {(Object.keys(MODE_NAMES) as Mode[]).map((m) => (
                <label key={m} className={`${styles.mode} ${mode === m ? styles.on : ""}`}>
                  <span><input type="radio" name="mode" checked={mode === m} onChange={() => setMode(m)} /> <b>{MODE_NAMES[m]}</b></span>
                  <span className={styles.small}>{MODE_HELP[m]}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <label>
            Énoncé
            <textarea value={instructions} onChange={(e) => setInstructions(e.target.value)} rows={6} maxLength={4000} placeholder="Ce que l'étudiant doit réaliser, mesurer et rendre…" />
          </label>
          <div className={styles.two}>
            <label>
              À rendre avant (facultatif)
              <input type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} />
            </label>
            <label>
              Durée en minutes (facultatif)
              <input type="number" min={1} max={480} value={duration} onChange={(e) => setDuration(e.target.value)} />
              <span className={styles.small}>Comptée à partir du moment où l'étudiant commence. Un rendu plus tardif est marqué « en retard », jamais refusé.</span>
            </label>
          </div>
        </section>

        <section className={`${styles.card} ${styles.form}`}>
          <h2>Barème et pénalités</h2>
          <p className={styles.small}>Rien n'est imposé par la plateforme : tu fixes ici les critères, leurs points et la pénalité éventuelle. Les étudiants voient ces règles avant de commencer. Sans critère, le devoir n'est pas noté par points.</p>
          <div className={styles.rows}>
            {rubric.map((c, i) => (
              <div key={i} className={styles.inline}>
                <label className={styles.cell} style={{ flex: "3 1 220px" }}>
                  Critère
                  <input value={c.label} maxLength={120} onChange={(e) => setRubric(rubric.map((x, k) => (k === i ? { ...x, label: e.target.value } : x)))} placeholder="Qualité des mesures et incertitudes" />
                </label>
                <label className={styles.cell}>
                  Points
                  <input type="number" min={0} max={100} step={0.5} value={c.points} onChange={(e) => setRubric(rubric.map((x, k) => (k === i ? { ...x, points: Number(e.target.value) } : x)))} />
                </label>
                <button type="button" className={`${styles.btn} ${styles.danger}`} style={{ flex: "0 0 auto" }} onClick={() => setRubric(rubric.filter((_, k) => k !== i))}>Retirer</button>
              </div>
            ))}
          </div>
          <div className={styles.row}>
            <button type="button" className={styles.btn} disabled={rubric.length >= 20} onClick={() => setRubric([...rubric, { label: "", points: 5 }])}>Ajouter un critère</button>
            {rubric.length > 0 && <b>Total : {fmtNum(maxPoints(rubric))} points</b>}
          </div>
          <label>
            Points retirés pour chaque aide utilisée (mode guidé)
            <input type="number" min={0} max={100} step={0.25} value={penalty} onChange={(e) => setPenalty(e.target.value)} />
            <span className={styles.small}>0 = aucune pénalité. Chaque clic sur « Je suis perdu » ou « Fais-le pour moi » compte pour une aide.</span>
          </label>
        </section>

        {mode === "guide" && (
          <section className={`${styles.card} ${styles.form}`}>
            <h2>Étapes guidées</h2>
            <p className={styles.small}>Chaque étape peut proposer un indice, un réglage que « Fais-le pour moi » appliquera, et une condition qui la valide automatiquement quand l'étudiant règle l'instrument comme demandé.</p>
            {steps.map((s, i) => (
              <div key={i} className={styles.edrow}>
                <label className={styles.cell}>
                  Étape {i + 1}
                  <input value={s.text} maxLength={500} onChange={(e) => upStep(i, { text: e.target.value })} placeholder="Règle la fréquence du générateur sur 1 kHz" />
                </label>
                <label className={styles.cell}>
                  Indice (« Je suis perdu »)
                  <input value={s.hint} maxLength={500} onChange={(e) => upStep(i, { hint: e.target.value })} />
                </label>
                <div className={styles.inline}>
                  <label className={styles.cell}>
                    Réglage imposé par « Fais-le pour moi »
                    <select value={s.set?.param ?? ""} onChange={(e) => upStep(i, { set: e.target.value ? { param: e.target.value, value: s.set?.value ?? params.find((p) => p.id === e.target.value)?.value ?? 0 } : undefined })}>
                      <option value="">— aucun —</option>
                      {params.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                    </select>
                  </label>
                  {s.set && <ParamValue spec={params.find((p) => p.id === s.set!.param)} value={s.set.value} onChange={(v) => upStep(i, { set: { param: s.set!.param, value: v } })} />}
                </div>
                <div className={styles.inline}>
                  <label className={styles.cell}>
                    Validée automatiquement quand
                    <select value={s.when?.param ?? ""} onChange={(e) => upStep(i, { when: e.target.value ? { param: e.target.value, min: s.when?.min ?? 0, max: s.when?.max ?? 0 } : undefined })}>
                      <option value="">— à cocher par l'étudiant —</option>
                      {params.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                    </select>
                  </label>
                  {s.when && (
                    <>
                      <label className={styles.cell}>
                        entre
                        <input type="number" step="any" value={s.when.min} onChange={(e) => upStep(i, { when: { ...s.when!, min: Number(e.target.value) } })} />
                      </label>
                      <label className={styles.cell}>
                        et
                        <input type="number" step="any" value={s.when.max} onChange={(e) => upStep(i, { when: { ...s.when!, max: Number(e.target.value) } })} />
                      </label>
                    </>
                  )}
                </div>
                <div className={styles.row}>
                  <button type="button" className={styles.btn} onClick={() => move(i, -1)} disabled={i === 0} aria-label="Monter l'étape">↑</button>
                  <button type="button" className={styles.btn} onClick={() => move(i, 1)} disabled={i === steps.length - 1} aria-label="Descendre l'étape">↓</button>
                  <button type="button" className={`${styles.btn} ${styles.danger}`} onClick={() => setSteps(steps.filter((_, k) => k !== i))}>Retirer l'étape</button>
                </div>
              </div>
            ))}
            <div><button type="button" className={styles.btn} disabled={steps.length >= 30} onClick={() => setSteps([...steps, { text: "", hint: "" }])}>Ajouter une étape</button></div>
          </section>
        )}

        <label className={styles.row} style={{ fontWeight: 600 }}>
          <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} style={{ width: "auto" }} />
          Publié : visible par les étudiants de la classe (décoché = brouillon)
        </label>
        {err && <p className={styles.err} role="alert">{err}</p>}
        <div className={styles.row}>
          <button className={`${styles.btn} ${styles.primary}`} type="submit" disabled={busy}>{busy ? "Enregistrement…" : "Enregistrer le devoir"}</button>
          <button type="button" className={styles.btn} onClick={() => go(`classe/${cid}`)}>Annuler</button>
        </div>
      </form>
    </>
  );
}

function ParamValue({ spec, value, onChange }: { spec?: { options?: readonly string[]; min: number; max: number; step: number; unit?: string }; value: number; onChange: (v: number) => void }) {
  if (!spec) return null;
  if (spec.options)
    return (
      <label className={styles.cell}>
        valeur
        <select value={value} onChange={(e) => onChange(Number(e.target.value))}>
          {spec.options.map((o, i) => <option key={i} value={i}>{o}</option>)}
        </select>
      </label>
    );
  return (
    <label className={styles.cell}>
      valeur{spec.unit ? ` (${spec.unit})` : ""}
      <input type="number" min={spec.min} max={spec.max} step={spec.step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}
