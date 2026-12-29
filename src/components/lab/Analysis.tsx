"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import type { LabController } from "@/lab/controller";
import { calcul, serie } from "@/lab/incertitude";
import { normalizedError } from "@/labs/sim/metrology";
import { analyse, defaultPair, describe, instruments, TRANSFORMS, variables, type Analysis as Result, type Transform } from "@/lab/analyse";
import { notebook } from "@/lab/notebook";
import { policy } from "@/lab/policy";
import { MAX_SWEEP, runSweep, sweepValues, sweepable } from "@/lab/sweep";
import styles from "./lab.module.css";

const sig = (v: number) => String(Number(v.toPrecision(3))).replace(".", ",");

/** Nuage de points et droite d'ajustement ; les points aberrants sont cerclés. */
function Plot({ a, xl, yl }: { a: Result; xl: string; yl: string }) {
  const W = 320, H = 210, L = 46, B = 34, T = 10, R = 10;
  const xs = a.pts.map((p) => p.X), ys = a.pts.map((p) => p.Y);
  const pad = (lo: number, hi: number) => (hi === lo ? [lo - 1, hi + 1] : [lo - (hi - lo) * 0.06, hi + (hi - lo) * 0.06]);
  const [x0, x1] = pad(Math.min(...xs), Math.max(...xs)), [y0, y1] = pad(Math.min(...ys), Math.max(...ys));
  const px = (v: number) => L + ((v - x0) / (x1 - x0)) * (W - L - R), py = (v: number) => H - B - ((v - y0) / (y1 - y0)) * (H - B - T);
  const ticks = (lo: number, hi: number) => [0, 1, 2, 3, 4].map((k) => lo + ((hi - lo) * k) / 4);
  return (
    <svg className={styles.plot} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Nuage de points : ${yl} en fonction de ${xl}`}>
      {ticks(x0, x1).map((v) => (
        <g key={`x${v}`}>
          <line x1={px(v)} x2={px(v)} y1={T} y2={H - B} stroke="#dbe3ea" />
          <text x={px(v)} y={H - B + 14} fontSize="9" textAnchor="middle" fill="#5b6b78">{sig(v)}</text>
        </g>
      ))}
      {ticks(y0, y1).map((v) => (
        <g key={`y${v}`}>
          <line x1={L} x2={W - R} y1={py(v)} y2={py(v)} stroke="#dbe3ea" />
          <text x={L - 4} y={py(v) + 3} fontSize="9" textAnchor="end" fill="#5b6b78">{sig(v)}</text>
        </g>
      ))}
      {a.fit && <line x1={px(x0)} y1={py(a.fit.slope * x0 + a.fit.intercept)} x2={px(x1)} y2={py(a.fit.slope * x1 + a.fit.intercept)} stroke="#0f7b8c" strokeWidth="1.6" />}
      {a.pts.map((p, k) => (
        <g key={p.i}>
          {a.outliers.includes(k) && <circle cx={px(p.X)} cy={py(p.Y)} r="7" fill="none" stroke="#c4511b" strokeWidth="1.4" />}
          <circle cx={px(p.X)} cy={py(p.Y)} r="3.2" fill="#154c79" />
        </g>
      ))}
      <text x={(L + W - R) / 2} y={H - 5} fontSize="10" textAnchor="middle" fill="#1d2b36">{xl}</text>
      <text transform={`translate(10 ${(T + H - B) / 2}) rotate(-90)`} fontSize="10" textAnchor="middle" fill="#1d2b36">{yl}</text>
    </svg>
  );
}

/** Analyse du cahier : choisir deux grandeurs, une transformation, et lire la droite ajustée avec ses incertitudes. */
function Fit() {
  const list = useSyncExternalStore(notebook.subscribe, notebook.get, notebook.get);
  const names = instruments(list);
  const [inst, setInst] = useState("");
  const [xk, setXk] = useState("");
  const [yk, setYk] = useState("");
  const [tx, setTx] = useState<Transform>("id");
  const [ty, setTy] = useState<Transform>("id");
  const [copied, setCopied] = useState(false);
  const name = names.includes(inst) ? inst : (names.at(-1) ?? "");
  const vars = useMemo(() => variables(list, name), [list, name]);
  const def = useMemo(() => defaultPair(vars), [vars]);
  const x = vars.find((v) => v.key === xk) ?? def?.x;
  const y = vars.find((v) => v.key === yk) ?? (def && def.x === x ? def.y : vars.find((v) => v !== x));
  const a = useMemo(() => (x && y ? analyse(x, y, tx, ty) : null), [x, y, tx, ty]);
  const lab = (v: { label: string; unit: string }) => (v.unit ? `${v.label} (${v.unit})` : v.label);
  const shortLab = (v: { label: string; unit: string }) => (v.unit ? `${v.label.split(" (")[0]} (${v.unit})` : v.label.split(" (")[0]);
  const sentence = x && y && a ? describe(a, x.label, y.label, tx, ty) : "";
  return (
    <details className={styles.access}>
      <summary>Analyser les mesures (droite d'ajustement)</summary>
      {list.length < 3 || vars.length < 2 || !x || !y || !a ? (
        <p className={styles.note}>Relève au moins trois fois l'instrument (en changeant un réglage), puis reviens ici : le cahier doit contenir deux grandeurs numériques.</p>
      ) : (
        <>
          {names.length > 1 && (
            <label className={styles.param}>
              <span>Instrument</span>
              <select className={styles.sel} value={name} onChange={(e) => { setInst(e.target.value); setXk(""); setYk(""); }}>
                {names.map((n) => <option key={n}>{n}</option>)}
              </select>
            </label>
          )}
          {([["En abscisse", x, setXk, tx, setTx], ["En ordonnée", y, setYk, ty, setTy]] as const).map(([title, v, setK, t, setT]) => (
            <div key={title} className={styles.pair}>
              <label className={styles.param}>
                <span>{title}</span>
                <select className={styles.sel} value={v.key} onChange={(e) => setK(e.target.value)}>
                  {vars.map((o) => <option key={o.key} value={o.key}>{o.kind === "réglage" ? "Réglage : " : ""}{lab(o)}</option>)}
                </select>
              </label>
              <select className={styles.sel} aria-label={`Transformation ${title.toLowerCase()}`} value={t} onChange={(e) => setT(e.target.value as Transform)}>
                {(Object.keys(TRANSFORMS) as Transform[]).map((k) => <option key={k} value={k}>{TRANSFORMS[k].name}</option>)}
              </select>
            </div>
          ))}
          {a.fit ? (
            <>
              <Plot a={a} xl={tx === "id" ? shortLab(x) : `${TRANSFORMS[tx].name}(${x.label.split(" (")[0]})`} yl={ty === "id" ? shortLab(y) : `${TRANSFORMS[ty].name}(${y.label.split(" (")[0]})`} />
              <p className={styles.note} role="status">{sentence}</p>
              {a.outliers.length > 0 && <p className={`${styles.note} ${styles.warnText}`}>Point{a.outliers.length > 1 ? "s" : ""} à plus de 2,5 écarts-types de la droite : relevé{a.outliers.length > 1 ? "s" : ""} n° {a.outliers.map((k) => a.pts[k].i + 1).join(", ")} de cet instrument. Refais la mesure avant de l'écarter.</p>}
              {a.skipped > 0 && <p className={styles.note}>{a.skipped} relevé{a.skipped > 1 ? "s" : ""} écarté{a.skipped > 1 ? "s" : ""} (valeur absente ou transformation impossible).</p>}
              <div className={styles.row}>
                <button type="button" className={`${styles.btn} ${styles.small}`} onClick={() => { void navigator.clipboard?.writeText(sentence).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }); }}>
                  {copied ? "Copié" : "Copier le résultat"}
                </button>
              </div>
            </>
          ) : (
            <p className={styles.note}>{describe(a, x.label, y.label, tx, ty)}</p>
          )}
        </>
      )}
    </details>
  );
}


type Row = { id: number; name: string; value: string; u: string };
const num = (t: string) => (t.trim() === "" ? NaN : Number(t.trim().replace(",", ".").replace("−", "-")));
const fr = (v: number) => String(Number(v.toPrecision(6))).replace(".", ",");

/** Calcul d'une grandeur dérivée (g = 4π²L/T², résistivité…) : valeurs et incertitudes saisies ou importées du cahier, formule libre. */
function Calc() {
  const list = useSyncExternalStore(notebook.subscribe, notebook.get, notebook.get);
  const names = instruments(list);
  const [inst, setInst] = useState("");
  const name = names.includes(inst) ? inst : (names.at(-1) ?? "");
  const vars = useMemo(() => variables(list, name), [list, name]);
  const [rows, setRows] = useState<Row[]>([{ id: 1, name: "x", value: "", u: "" }]);
  const [formula, setFormula] = useState("");
  const [unit, setUnit] = useState("");
  const [ref, setRef] = useState("");
  const [uref, setUref] = useState("");
  const set = (id: number, patch: Partial<Row>) => setRows((r) => r.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  const inputs = rows.filter((r) => r.name.trim() !== "").map((r) => ({ name: r.name.trim(), value: num(r.value), u: r.u.trim() === "" ? 0 : num(r.u) }));
  const res = formula.trim() ? calcul(formula, inputs, unit.trim()) : null;
  const refV = num(ref), refU = uref.trim() === "" ? 0 : num(uref);
  const en = res?.ok && Number.isFinite(refV) && Number.isFinite(refU) ? normalizedError(res.y, res.U, refV, 2 * refU) : null;
  return (
    <details className={styles.access}>
      <summary>Calculer avec incertitudes</summary>
      <p className={styles.note}>Donne un nom à chaque grandeur (L, T…), sa valeur et son incertitude-type, ou importe la moyenne d'une colonne du cahier (incertitude s/√n). Écris ensuite la formule avec + − * / ^, pi, sqrt(), ln()…</p>
      {names.length > 1 && (
        <label className={styles.param}>
          <span>Cahier : instrument</span>
          <select className={styles.sel} value={name} onChange={(e) => setInst(e.target.value)}>
            {names.map((n) => <option key={n}>{n}</option>)}
          </select>
        </label>
      )}
      {rows.map((r) => (
        <div key={r.id} className={styles.pair}>
          <label className={styles.param}><span>Nom</span><input className={styles.sel} value={r.name} maxLength={12} onChange={(e) => set(r.id, { name: e.target.value })} /></label>
          <label className={styles.param}><span>Valeur</span><input className={styles.sel} inputMode="decimal" value={r.value} onChange={(e) => set(r.id, { value: e.target.value })} /></label>
          <label className={styles.param}><span>± u</span><input className={styles.sel} inputMode="decimal" value={r.u} onChange={(e) => set(r.id, { u: e.target.value })} /></label>
          {vars.length > 0 && (
            <label className={styles.param}>
              <span>Importer</span>
              <select
                className={styles.sel}
                value=""
                onChange={(e) => {
                  const v = vars.find((q) => q.key === e.target.value);
                  if (!v) return;
                  const t = serie(v.values.filter((x): x is number => x !== null));
                  set(r.id, { value: fr(t.value), u: fr(t.u) });
                }}
              >
                <option value="">colonne du cahier…</option>
                {vars.map((q) => <option key={q.key} value={q.key}>{q.label.split(" (")[0]}</option>)}
              </select>
            </label>
          )}
          {rows.length > 1 && <button type="button" className={styles.x} aria-label={`Retirer la grandeur ${r.name}`} onClick={() => setRows((q) => q.filter((x) => x.id !== r.id))}>×</button>}
        </div>
      ))}
      <div className={styles.row}>
        <button type="button" className={`${styles.btn} ${styles.small}`} disabled={rows.length >= 8} onClick={() => setRows((q) => [...q, { id: Math.max(...q.map((x) => x.id)) + 1, name: "", value: "", u: "" }])}>
          Ajouter une grandeur
        </button>
      </div>
      <div className={styles.pair}>
        <label className={styles.param}><span>Formule</span><input className={styles.sel} value={formula} placeholder="4*pi^2*L/T^2" onChange={(e) => setFormula(e.target.value)} /></label>
        <label className={styles.param}><span>Unité du résultat</span><input className={styles.sel} value={unit} maxLength={14} onChange={(e) => setUnit(e.target.value)} /></label>
      </div>
      {res && !res.ok && <p className={`${styles.note} ${styles.warnText}`} role="alert">{res.error}</p>}
      {res?.ok && (
        <div role="status">
          <p className={styles.note}><b>Résultat : {res.text}</b><br />Incertitude-type u = {fr(res.u)} (méthode GUM, dérivées numériques).</p>
          <p className={styles.note}>
            Monte-Carlo (20 000 tirages) : moyenne {fr(res.mc.mean)}, u = {fr(res.mc.u)}, intervalle à 95 % [{fr(res.mc.lo)} ; {fr(res.mc.hi)}].
            {res.agree ? " Les deux méthodes s'accordent." : " Les deux méthodes diffèrent de plus de 5 % : la formule est très non linéaire ou les incertitudes sont grandes."}
          </p>
          <p className={styles.note}>Part de chaque grandeur dans l'incertitude : {[...res.shares].sort((a, b) => b.pct - a.pct).map((q) => `${q.name} ${fr(Math.round(q.pct * 10) / 10)} %`).join(" ; ")}. Améliore d'abord la mesure de la première.</p>
          <div className={styles.pair}>
            <label className={styles.param}><span>Valeur de référence</span><input className={styles.sel} inputMode="decimal" value={ref} onChange={(e) => setRef(e.target.value)} /></label>
            <label className={styles.param}><span>± u de la référence</span><input className={styles.sel} inputMode="decimal" value={uref} onChange={(e) => setUref(e.target.value)} /></label>
          </div>
          {en !== null && <p className={`${styles.note} ${en > 1 ? styles.warnText : ""}`}>Écart normalisé Eₙ = {fr(en)} : {en <= 1 ? "ton résultat est compatible avec la référence (Eₙ ≤ 1)." : "ton résultat n'est pas compatible avec la référence (Eₙ > 1) : cherche une erreur systématique ou une incertitude oubliée."}</p>}
        </div>
      )}
    </details>
  );
}

/** Balayage automatique d'un réglage : un relevé du cahier par valeur. Interdit en évaluation. */
function Sweep({ ctl }: { ctl: LabController }) {
  const allowed = useSyncExternalStore(policy.subscribe, policy.autoSweep, () => true);
  const eq = ctl.activeEquipment();
  const params = eq ? sweepable(eq.params) : [];
  const [pid, setPid] = useState("");
  const p = params.find((q) => q.id === pid) ?? params[0];
  const [from, setFrom] = useState<string>("");
  const [to, setTo] = useState<string>("");
  const [n, setN] = useState("10");
  const [msg, setMsg] = useState("");
  if (!eq || !p) return null;
  const lo = from === "" ? p.min : Number(from.replace(",", ".")), hi = to === "" ? p.max : Number(to.replace(",", "."));
  const count = Math.max(2, Math.min(MAX_SWEEP, Math.floor(Number(n) || 10)));
  return (
    <details className={styles.access}>
      <summary>Balayage automatique d'un réglage</summary>
      {!allowed ? (
        <p className={styles.note}>Désactivé en évaluation : tu relèves toi-même chaque mesure.</p>
      ) : (
        <>
          <label className={styles.param}>
            <span>Réglage à balayer</span>
            <select className={styles.sel} value={p.id} onChange={(e) => { setPid(e.target.value); setFrom(""); setTo(""); setMsg(""); }}>
              {params.map((q) => <option key={q.id} value={q.id}>{q.label}</option>)}
            </select>
          </label>
          <div className={styles.pair}>
            <label className={styles.param}><span>De</span><input className={styles.sel} inputMode="decimal" placeholder={String(p.min)} value={from} onChange={(e) => setFrom(e.target.value)} /></label>
            <label className={styles.param}><span>à</span><input className={styles.sel} inputMode="decimal" placeholder={String(p.max)} value={to} onChange={(e) => setTo(e.target.value)} /></label>
            <label className={styles.param}><span>Points</span><input className={styles.sel} inputMode="numeric" value={n} onChange={(e) => setN(e.target.value)} /></label>
          </div>
          <div className={styles.row}>
            <button
              type="button"
              className={`${styles.btn} ${styles.small}`}
              disabled={!Number.isFinite(lo) || !Number.isFinite(hi)}
              onClick={() => {
                const values = sweepValues(p, lo, hi, count);
                const k = runSweep(eq, p.id, values, (s) => notebook.record(s));
                setMsg(`${k} relevé${k > 1 ? "s" : ""} ajouté${k > 1 ? "s" : ""} au cahier. Le réglage est remis comme avant.`);
              }}
            >
              Lancer le balayage
            </button>
          </div>
          <p className={styles.note}>{msg || `Jusqu'à ${MAX_SWEEP} points ; les valeurs sont ramenées au pas du réglage. Les instruments animés (chronomètres, suivi d'une réaction) ne sont relevés qu'à l'instant du réglage.`}</p>
        </>
      )}
    </details>
  );
}

export function AnalysisTools({ ctl }: { ctl: LabController }) {
  return (
    <>
      <Sweep ctl={ctl} />
      <Fit />
      <Calc />
    </>
  );
}
