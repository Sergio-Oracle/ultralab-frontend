/**
 * Stratigraphie (vague E11) : lecture d'une coupe de fouille. Loi de superposition (une couche est plus récente que celle qu'elle recouvre),
 * recoupement (une fosse est plus récente que les couches qu'elle traverse et plus ancienne que celles qui la scellent), matrice de Harris,
 * terminus post quem (TPQ : une couche est postérieure à la date de début de fabrication de son objet le plus récent).
 * Les sites sont des cas d'école écrits à la main, pas des fouilles réelles. Années : négatives avant J.-C. ; il n'y a pas d'année 0.
 */
export interface Trouvaille { objet: string; debut: number; fin: number }
export interface Couche { id: number; nom: string; e: number; finds: Trouvaille[] }
export interface Fosse { id: string; nom: string; x0: number; x1: number; /** index de la couche à partir du sommet de laquelle elle est creusée */ depuis: number; /** profondeur du fond, en cm depuis la surface */ fond: number; finds: Trouvaille[] }
export interface Site { nom: string; largeur: number; couches: Couche[]; fosses: Fosse[] }
const T = (objet: string, debut: number, fin: number): Trouvaille => ({ objet, debut, fin });

export const SITES: readonly Site[] = [
  {
    nom: "Cour d'une villa romaine",
    largeur: 300,
    couches: [
      { id: 1, nom: "Terre végétale", e: 25, finds: [T("tesson de porcelaine", 1800, 2000)] },
      { id: 2, nom: "Remblai", e: 40, finds: [T("monnaie de Constantin", 330, 340), T("tuile plate", -100, 400)] },
      { id: 3, nom: "Niveau d'occupation", e: 30, finds: [T("sigillée africaine", 150, 400), T("lampe à huile", 100, 250)] },
      { id: 4, nom: "Sol de cour", e: 20, finds: [T("amphore Dressel 20", -50, 250), T("monnaie d'Auguste", -27, 14)] },
      { id: 5, nom: "Sol naturel", e: 40, finds: [T("silex taillés", -8000, -3000)] },
    ],
    fosses: [],
  },
  {
    nom: "Tertre fouillé avec une fosse",
    largeur: 300,
    couches: [
      { id: 1, nom: "Humus", e: 20, finds: [T("tesson moderne", 1850, 2000)] },
      { id: 2, nom: "Couche d'abandon", e: 30, finds: [T("céramique glaçurée médiévale", 1100, 1400)] },
      { id: 3, nom: "Remblai du tertre", e: 50, finds: [T("fibule de La Tène", -250, -50)] },
      { id: 4, nom: "Sol ancien", e: 30, finds: [T("céramique cordée", -2800, -2200)] },
      { id: 5, nom: "Substrat", e: 40, finds: [] },
    ],
    fosses: [
      { id: "F1", nom: "Fosse F1", x0: 100, x1: 180, depuis: 1, fond: 125, finds: [T("céramique glaçurée médiévale", 1100, 1400), T("monnaie de Louis IX", 1226, 1270)] },
    ],
  },
  {
    nom: "Tell à occupations multiples",
    largeur: 300,
    couches: [
      { id: 1, nom: "Humus", e: 20, finds: [T("tesson moderne", 1900, 2000)] },
      { id: 2, nom: "Niveau islamique", e: 40, finds: [T("céramique glaçurée islamique", 800, 1200), T("dinar", 850, 900)] },
      { id: 3, nom: "Niveau byzantin", e: 40, finds: [T("lampe byzantine", 450, 650), T("monnaie de Justinien", 527, 565), T("tesson néolithique", -5000, -3000)] },
      { id: 4, nom: "Niveau romain", e: 40, finds: [T("amphore Dressel 1", -150, -10), T("denier d'Auguste", -27, 14), T("verre moderne", 1700, 2000)] },
      { id: 5, nom: "Niveau de l'âge du fer", e: 40, finds: [T("céramique grise", -800, -500)] },
      { id: 6, nom: "Substrat", e: 40, finds: [] },
    ],
    fosses: [
      { id: "F2", nom: "Fosse F2", x0: 120, x1: 200, depuis: 2, fond: 160, finds: [T("lampe byzantine", 450, 650), T("lampe islamique", 700, 900)] },
    ],
  },
];

/** Profondeur (cm) du sommet de chaque couche. */
export const sommets = (s: Site): number[] => { let z = 0; return s.couches.map((c) => { const t = z; z += c.e; return t; }); };
export const profondeurTotale = (s: Site) => s.couches.reduce((a, c) => a + c.e, 0);

export interface Lecture { type: "couche" | "fosse" | "hors"; id: string; nom: string; finds: Trouvaille[] }
/** Ce que l'on voit sur la coupe à l'abscisse x et à la profondeur z (cm). */
export function lecture(s: Site, x: number, z: number): Lecture {
  if (z < 0 || z >= profondeurTotale(s) || x < 0 || x > s.largeur) return { type: "hors", id: "", nom: "hors de la coupe", finds: [] };
  const top = sommets(s);
  for (const f of s.fosses) if (x >= f.x0 && x <= f.x1 && z >= top[f.depuis] && z < f.fond) return { type: "fosse", id: f.id, nom: `Comblement de ${f.nom}`, finds: f.finds };
  const i = top.findIndex((t, k) => z >= t && z < t + s.couches[k].e);
  const c = s.couches[i];
  return { type: "couche", id: `US ${c.id}`, nom: c.nom, finds: c.finds };
}

/** Nœuds de la matrice de Harris : couches (« US n ») puis fosses. */
export const noeuds = (s: Site): string[] => [...s.couches.map((c) => `US ${c.id}`), ...s.fosses.map((f) => f.id)];
/** Relations directes (plus récent → plus ancien) : superposition, recoupement, scellement. */
export function aretes(s: Site): [string, string][] {
  const e: [string, string][] = [];
  for (let i = 0; i + 1 < s.couches.length; i++) e.push([`US ${s.couches[i].id}`, `US ${s.couches[i + 1].id}`]);
  const top = sommets(s);
  for (const f of s.fosses) {
    // couches recoupées : celles qui contiennent une partie du creusement
    s.couches.forEach((c, k) => { if (k >= f.depuis && top[k] < f.fond) e.push([f.id, `US ${c.id}`]); });
    if (f.depuis > 0) e.push([`US ${s.couches[f.depuis - 1].id}`, f.id]);
  }
  return e;
}
/** Fermeture transitive : `plusRecent(a, b)` vrai si a est certainement plus récente que b. */
export function plusRecent(s: Site, a: string, b: string): boolean {
  const seen = new Set<string>([a]);
  const pile = [a];
  const E = aretes(s);
  while (pile.length) {
    const u = pile.pop()!;
    for (const [p, q] of E) if (p === u && !seen.has(q)) { seen.add(q); pile.push(q); }
  }
  return a !== b && seen.has(b);
}
/** Rang dans la séquence : 1 pour le plus ancien ; les unités sans relation d'ordre se partagent un même rang si elles ont les mêmes antécédents. */
export function rang(s: Site, id: string): number {
  const N = noeuds(s), E = aretes(s);
  const memo = new Map<string, number>();
  const prof = (u: string): number => {
    if (memo.has(u)) return memo.get(u)!;
    const olds = E.filter(([p]) => p === u).map(([, q]) => q);
    const r = olds.length ? 1 + Math.max(...olds.map(prof)) : 1;
    memo.set(u, r);
    return r;
  };
  void N;
  return prof(id);
}
export const nbPhases = (s: Site) => Math.max(...noeuds(s).map((n) => rang(s, n)));

/** Terminus post quem d'un lot de trouvailles : le début de fabrication le plus récent. */
export const tpq = (finds: readonly Trouvaille[]): number | null => (finds.length ? Math.max(...finds.map((f) => f.debut)) : null);
export const tpqDe = (s: Site, id: string): number | null => {
  const c = s.couches.find((k) => `US ${k.id}` === id);
  if (c) return tpq(c.finds);
  const f = s.fosses.find((k) => k.id === id);
  return f ? tpq(f.finds) : null;
};
/** Objets d'une couche dont le début est postérieur au TPQ d'une couche située au-dessus : contradiction avec la superposition (objet intrusif probable). */
export function suspects(s: Site, id: string): Trouvaille[] {
  const i = s.couches.findIndex((c) => `US ${c.id}` === id);
  if (i <= 0) return [];
  const dessus = s.couches.slice(0, i).map((c) => tpq(c.finds)).filter((v): v is number => v !== null);
  if (!dessus.length) return [];
  const m = Math.min(...dessus);
  return s.couches[i].finds.filter((f) => f.debut > m);
}
/** Objets dont la période de fabrication se termine avant le TPQ de leur couche : plus vieux que la couche (réemploi ou résiduel). */
export function residuels(finds: readonly Trouvaille[], seuil: number | null = null): Trouvaille[] {
  const t = seuil ?? tpq(finds);
  return t === null ? [] : finds.filter((f) => f.fin < t);
}
/** Années → texte : « 330 ap. J.-C. », « 150 av. J.-C. ». */
export const annee = (a: number) => (a < 0 ? `${-a} av. J.-C.` : `${a} ap. J.-C.`);
