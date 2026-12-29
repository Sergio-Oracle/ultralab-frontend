/* Python scientifique dans un Web Worker de type module (Pyodide servi en local ; les workers classiques ne sont plus pris en charge). Messages reçus : {type:"run", id, code, data} ; envoyés : {type:"status"|"result", id, ...}. */
let py = null;
let starting = null;
const post = (m) => self.postMessage(m);

const PRELUDE = `
import os, sys, json, math, warnings
os.environ["MPLBACKEND"] = "agg"
warnings.filterwarnings("ignore", message=".*non-interactive.*")
warnings.filterwarnings("ignore", category=DeprecationWarning)
import numpy as np
cahier = {}
unites = {}
genres = {}
def _charger(j):
    global cahier, unites, genres
    d = json.loads(j)
    cahier = {k: np.array([float("nan") if x is None else x for x in v["values"]], dtype=float) for k, v in d.items()}
    unites = {k: v["unit"] for k, v in d.items()}
    genres = {k: v.get("kind", "") for k, v in d.items()}
def col(nom):
    """Colonne du cahier (tableau numpy, nan si le relevé n'a pas cette valeur). Le nom peut être abrégé ; à nom proche, le réglage l'emporte."""
    if nom in cahier: return cahier[nom]
    k = [c for c in cahier if c.lower().startswith(nom.lower())] or [c for c in cahier if nom.lower() in c.lower()]
    if len(k) > 1:
        r = [c for c in k if genres.get(c) == "réglage"]
        if len(r) == 1: k = r  # à nom proche, le réglage l'emporte sur la mesure qui le recopie
    if len(k) == 1: return cahier[k[0]]
    raise KeyError(f"Colonne « {nom} » " + ("ambiguë : " + " ; ".join(k) if k else "introuvable. Colonnes : " + " ; ".join(cahier)))
def paire():
    """(x, y, nom_x, nom_y) : le premier réglage qui varie et la première mesure qui varie sans le recopier, relevés complets seulement."""
    noms = list(cahier)
    var = lambda n: len(set(v for v in cahier[n] if v == v)) > 1
    reg = [n for n in noms if genres.get(n) == "réglage" and var(n)]
    mes = [n for n in noms if genres.get(n) == "mesure" and var(n)]
    if not noms: raise ValueError("Le cahier est vide : relève d'abord des mesures.")
    nx = reg[0] if reg else noms[0]
    def copie(n):
        a, b = cahier[nx], cahier[n]
        ok = ~np.isnan(a) & ~np.isnan(b)
        return bool(ok.any()) and np.allclose(a[ok], b[ok])
    cand = [n for n in mes if n != nx and not copie(n)] or [n for n in noms if n != nx]
    if not cand: raise ValueError("Il faut au moins deux colonnes numériques dans le cahier.")
    ny = cand[0]
    x, y = cahier[nx], cahier[ny]
    ok = ~np.isnan(x) & ~np.isnan(y)
    return x[ok], y[ok], nx, ny
def _figures():
    if "matplotlib.pyplot" not in sys.modules: return []
    import io, base64
    import matplotlib.pyplot as plt
    out = []
    for n in plt.get_fignums():
        b = io.BytesIO()
        plt.figure(n).savefig(b, format="png", dpi=110, bbox_inches="tight")
        out.append(base64.b64encode(b.getvalue()).decode())
    plt.close("all")
    return out
`;

async function start() {
  if (py) return py;
  if (!starting) {
    starting = (async () => {
      post({ type: "status", text: "Chargement de Python (première fois : quelques secondes)…" });
      const { loadPyodide } = await import("/pyodide/pyodide.mjs");
      const p = await loadPyodide({ indexURL: "/pyodide/" });
      await p.loadPackage("numpy", { messageCallback: () => {} });
      p.runPython(PRELUDE);
      py = p;
      return p;
    })();
  }
  return starting;
}

self.onmessage = async (ev) => {
  const m = ev.data;
  if (m.type !== "run") return;
  const out = [];
  try {
    const p = await start();
    p.setStdout({ batched: (s) => out.push({ k: "out", t: s }) });
    p.setStderr({ batched: (s) => out.push({ k: "err", t: s }) });
    post({ type: "status", id: m.id, text: "Chargement des modules…" });
    await p.loadPackagesFromImports(m.code, { messageCallback: (t) => post({ type: "status", id: m.id, text: t }), errorCallback: () => {} });
    post({ type: "status", id: m.id, text: "Calcul en cours…" });
    p.globals.get("_charger")(JSON.stringify(m.data ?? {}));
    const r = await p.runPythonAsync(m.code);
    let res;
    if (r !== undefined && r !== null) {
      res = typeof r === "object" && r.toString ? String(r.toString()) : String(r);
      if (r && r.destroy) r.destroy();
    }
    const figs = p.globals.get("_figures")().toJs();
    post({ type: "result", id: m.id, out, res, figs: [...figs] });
  } catch (e) {
    let msg = String((e && e.message) || e);
    // on ne garde que la partie utile de la trace Python : à partir du code de l'étudiant
    const i = msg.indexOf('File "<exec>"');
    if (i >= 0) msg = msg.slice(i);
    post({ type: "result", id: m.id, out, error: msg.trim() });
  }
};
