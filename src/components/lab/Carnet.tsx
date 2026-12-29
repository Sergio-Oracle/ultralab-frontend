"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { instruments, variables } from "@/lab/analyse";
import { notebook } from "@/lab/notebook";
import styles from "./lab.module.css";

const KEY = "ultralab.carnet";
const LIMIT_S = 60;

const EXEMPLES: { name: string; code: string }[] = [
  { name: "Lister les colonnes du cahier", code: "# Les colonnes numériques relevées dans le cahier, par instrument\nfor nom, v in cahier.items():\n    print(f\"{nom} ({unites[nom]}) : {v}\")\n" },
  {
    name: "Ajustement linéaire et graphique",
    code: "import matplotlib.pyplot as plt\n\n# paire() prend le premier réglage qui varie et la première mesure ;\n# pour choisir : x = col(\"Masse\"), y = col(\"Lecture\")  (début du nom d'une colonne)\nx, y, nx, ny = paire()\na, b = np.polyfit(x, y, 1)\nprint(f\"{ny} = a·{nx} + b : a = {a:.5g}, b = {b:.5g}\")\nplt.plot(x, y, \"o\", label=\"mesures\")\nplt.plot(x, a * x + b, label=\"droite ajustée\")\nplt.xlabel(nx.split(\" (\")[0]); plt.ylabel(ny.split(\" (\")[0]); plt.legend(); plt.grid(alpha=.3)\nplt.show()\n",
  },
  {
    name: "Ajustement non linéaire avec incertitudes (scipy)",
    code: "from scipy.optimize import curve_fit\nimport matplotlib.pyplot as plt\n\nt, y, nt, ny = paire()   # ou col(\"...\")\n\ndef modele(t, A, k):         # décroissance exponentielle : adapte le modèle\n    return A * np.exp(-k * t)\n\npopt, pcov = curve_fit(modele, t, y, p0=(y[0], 0.01), maxfev=10000)\nperr = np.sqrt(np.diag(pcov))\nprint(f\"A = {popt[0]:.4g} ± {perr[0]:.2g}\")\nprint(f\"k = {popt[1]:.4g} ± {perr[1]:.2g}\")\nplt.plot(t, y, \"o\"); plt.plot(t, modele(t, *popt)); plt.show()\n",
  },
  {
    name: "Statistiques d'une série : moyenne, écart-type, IC à 95 %",
    code: "from scipy import stats\nimport matplotlib.pyplot as plt\n\n_, x, _, nom = paire()   # ou x = col(\"...\")\nn = len(x)\nm, s = x.mean(), x.std(ddof=1)\nic = stats.t.ppf(0.975, n - 1) * s / np.sqrt(n)\nprint(f\"{nom} : n = {n}, moyenne = {m:.5g}, écart-type = {s:.3g}, IC à 95 % = ± {ic:.2g}\")\nplt.hist(x, bins=\"auto\", edgecolor=\"white\"); plt.axvline(m, color=\"C1\"); plt.show()\n",
  },
];

type Out = { out: { k: "out" | "err"; t: string }[]; res?: string; error?: string; figs: string[] };

/** Carnet Python : calcul scientifique (numpy, scipy, matplotlib, pandas) exécuté dans le navigateur, sur les données du cahier. */
export function Carnet() {
  const list = useSyncExternalStore(notebook.subscribe, notebook.get, notebook.get);
  const names = instruments(list);
  const [inst, setInst] = useState("");
  const name = names.includes(inst) ? inst : (names.at(-1) ?? "");
  const vars = useMemo(() => variables(list, name), [list, name]);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [result, setResult] = useState<Out | null>(null);
  const worker = useRef<Worker | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const seq = useRef(0);

  useEffect(() => {
    try { setCode(localStorage.getItem(KEY) ?? EXEMPLES[1].code); } catch { setCode(EXEMPLES[1].code); }
    return () => { worker.current?.terminate(); window.clearTimeout(timer.current); };
  }, []);
  const edit = (c: string) => {
    setCode(c);
    try { localStorage.setItem(KEY, c); } catch { /* stockage refusé */ }
  };
  const stop = (msg: string) => {
    window.clearTimeout(timer.current);
    worker.current?.terminate();
    worker.current = null;
    setBusy(false);
    setStatus(msg);
  };
  const arm = (ms: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => stop(ms === LIMIT_S * 1000 ? `Calcul interrompu après ${LIMIT_S} s : boucle infinie ou calcul trop long. Python est réinitialisé.` : "Python met trop de temps à démarrer (connexion trop lente ?). Réessaie."), ms);
  };
  const run = () => {
    if (busy) return;
    if (!worker.current) {
      const w = new Worker("/py-worker.js", { type: "module" });
      w.onmessage = (ev: MessageEvent) => {
        const m = ev.data;
        if (m.type === "status") {
          setStatus(m.text);
          // la limite de 60 s ne court qu'à partir du début du calcul (le chargement de Python peut être long)
          if (m.text === "Calcul en cours…" && m.id === seq.current) arm(LIMIT_S * 1000);
          return;
        }
        if (m.id !== seq.current) return;
        window.clearTimeout(timer.current);
        setBusy(false);
        setStatus("");
        setResult({ out: m.out ?? [], res: m.res, error: m.error, figs: m.figs ?? [] });
      };
      w.onerror = () => stop("Python n'a pas pu démarrer sur ce navigateur.");
      worker.current = w;
    }
    const id = ++seq.current;
    const data = Object.fromEntries(vars.map((v) => [v.kind === "réglage" && vars.some((o) => o !== v && o.label === v.label) ? `${v.label} (réglage)` : v.label, { unit: v.unit, kind: v.kind, values: v.values }]));
    setBusy(true);
    setResult(null);
    setStatus("Démarrage…");
    arm(180000);
    worker.current.postMessage({ type: "run", id, code, data });
  };
  return (
    <details className={styles.access}>
      <summary>Carnet Python (calcul scientifique)</summary>
      <p className={styles.note}>
        Python, numpy, scipy, matplotlib et pandas s'exécutent dans ton navigateur, sans rien envoyer à un serveur. Les colonnes numériques du cahier sont disponibles : <code>col(&quot;Masse&quot;)</code> donne un tableau numpy (nan si le relevé n'a pas cette valeur), <code>paire()</code> prend d'office un réglage et une mesure, <code>cahier</code> et <code>unites</code> listent toutes les colonnes.
        {vars.length > 0 ? ` Colonnes de « ${name} » : ${vars.map((v) => v.label.split(" (")[0]).join(" ; ")}.` : " Le cahier est vide : relève d'abord quelques mesures."}
      </p>
      {names.length > 1 && (
        <label className={styles.param}>
          <span>Cahier : instrument</span>
          <select className={styles.sel} value={name} onChange={(e) => setInst(e.target.value)}>{names.map((n) => <option key={n}>{n}</option>)}</select>
        </label>
      )}
      <label className={styles.param}>
        <span>Exemple</span>
        <select className={styles.sel} value="" onChange={(e) => { const x = EXEMPLES.find((q) => q.name === e.target.value); if (x) edit(x.code); }}>
          <option value="">charger un exemple…</option>
          {EXEMPLES.map((x) => <option key={x.name}>{x.name}</option>)}
        </select>
      </label>
      <textarea className={styles.code} value={code} spellCheck={false} aria-label="Code Python" rows={10} onChange={(e) => edit(e.target.value)} onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); run(); } }} />
      <div className={styles.row}>
        <button type="button" className={`${styles.btn} ${styles.small}`} disabled={busy || code.trim() === ""} onClick={run}>Exécuter (Ctrl+Entrée)</button>
        <button type="button" className={`${styles.btn} ${styles.small} ${styles.warnBtn}`} disabled={!busy} onClick={() => stop("Calcul arrêté. Python est réinitialisé.")}>Arrêter</button>
      </div>
      {status && <p className={styles.note} role="status">{status}</p>}
      {result && (
        <div className={styles.outBox} role="region" aria-label="Résultat du calcul">
          {result.out.length > 0 && <pre className={styles.pre}>{result.out.map((o, i) => <span key={i} className={o.k === "err" ? styles.warnText : undefined}>{o.t + "\n"}</span>)}</pre>}
          {result.res !== undefined && <pre className={styles.pre}>{result.res}</pre>}
          {result.error && <pre className={`${styles.pre} ${styles.warnText}`}>{result.error}</pre>}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {result.figs.map((f, i) => <img key={i} className={styles.fig} alt={`Graphique ${i + 1}`} src={`data:image/png;base64,${f}`} />)}
          {!result.out.length && result.res === undefined && !result.error && !result.figs.length && <p className={styles.note}>Terminé, rien à afficher (utilise print() ou plt.show()).</p>}
        </div>
      )}
    </details>
  );
}
