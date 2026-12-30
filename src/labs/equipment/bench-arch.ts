import { bench, plot, title, txt } from "../bench";
import type { Reading } from "../kit";
import { SITES, annee, aretes, lecture, noeuds, nbPhases, plusRecent, profondeurTotale, rang, residuels, sommets, suspects, tpq, tpqDe } from "../sim/strati";
import { AUTONOMIE, INTERVALLE_MIN, SITES_PHOTO, VITESSE, plan, type PhotoSetup } from "../sim/photogram";
import { FORMES, hd, reconstituer, type PoterieSetup } from "../sim/poterie";
import { droneProp, stratiProp, tessonProp } from "./props-n";

const fix = (x: number, d: number) => x.toFixed(d).replace(".", ",");
const DIM = "#8fb3c8";
const ACC = "#ffd54f";
const CYAN = "#4dd0e1";
const ORANGE = "#ff9d3a";
const TERRES = ["#7a5a3a", "#b59468", "#8f7350", "#c7a97a", "#6b4f33", "#a08560"];

/* ================================================================== coupe stratigraphique */
interface StratiS { site: number; x: number; z: number }
export const stratigraphie = bench<StratiS>({
  key: "stratigraphie",
  name: "Coupe stratigraphique et matrice de Harris",
  lab: "archeologie",
  blurb: "Une coupe de fouille montre des couches (unités stratigraphiques, notées US) empilées par des dépôts successifs, et parfois des fosses creusées après coup. Deux règles donnent l'ordre dans le temps : la superposition (ce qui est dessous est plus ancien) et le recoupement (une fosse est plus récente que ce qu'elle traverse, plus ancienne que ce qui la recouvre). Les objets trouvés donnent un terminus post quem : une couche ne peut pas être plus ancienne que la fabrication de son objet le plus récent. L'instrument lit la coupe à l'endroit choisi et dessine la matrice de Harris, qui résume les relations d'ordre. Sites d'école écrits à la main, non issus d'une fouille réelle.",
  experiment:
    "Sur la cour de villa romaine, lis chaque couche et note son terminus post quem : sont-ils rangés dans l'ordre de la profondeur ? Passe au tertre : où se trouve la fosse, quelles couches traverse-t-elle, par quelle couche est-elle scellée ? Que peut-on dire de la date de son comblement ? Sur le tell, repère l'objet qui contredit la superposition et explique pourquoi il n'est pas à sa place ; repère aussi un objet plus ancien que sa couche sans la contredire.",
  params: [
    { id: "site", label: "Site", min: 0, max: SITES.length - 1, step: 1, value: 0, options: SITES.map((s) => s.nom) },
    { id: "x", label: "Position le long de la coupe", min: 0, max: 300, step: 10, value: 50, unit: "cm" },
    { id: "z", label: "Profondeur de lecture", min: 0, max: 220, step: 5, value: 0, unit: "cm" },
  ],
  short: { site: "Site", x: "Position", z: "Profondeur" },
  prop: (ctx, g, s) => {
    const p = stratiProp(ctx, g);
    const st = () => { const site = SITES[s.site], top = sommets(site); return { couches: site.couches.map((c) => ({ e: c.e })), fosses: site.fosses.map((f) => ({ x0: f.x0, x1: f.x1, haut: top[f.depuis], fond: f.fond })), largeur: site.largeur, x: s.x, z: s.z }; };
    return { update: () => p.update?.(st(), {}), tick: () => undefined };
  },
  init: () => ({ site: 0, x: 50, z: 0 }),
  update(s, v) { s.site = v.site; s.x = v.x; s.z = v.z; },
  draw(s, g, W, H) {
    const site = SITES[s.site], top = sommets(site), Zmax = 220;
    title(g, W, H, site.nom);
    const bx = W * 0.05, by = H * 0.14, bw = W * 0.5, bh = H * 0.7, kx = bw / site.largeur, kz = bh / Zmax;
    site.couches.forEach((c, i) => {
      g.fillStyle = TERRES[i % TERRES.length];
      g.fillRect(bx, by + top[i] * kz, bw, c.e * kz);
      txt(g, H, `US ${c.id}`, bx + 6, by + (top[i] + c.e / 2) * kz + H * 0.014, 0.036, "#10222c", "left", 700);
    });
    for (const f of site.fosses) {
      g.fillStyle = "#2e2418";
      g.fillRect(bx + f.x0 * kx, by + top[f.depuis] * kz, (f.x1 - f.x0) * kx, (f.fond - top[f.depuis]) * kz);
      txt(g, H, f.id, bx + ((f.x0 + f.x1) / 2) * kx, by + ((top[f.depuis] + f.fond) / 2) * kz + H * 0.014, 0.04, "#e8f1f7", "center", 700);
    }
    g.strokeStyle = "#e8f1f7"; g.lineWidth = 2; g.strokeRect(bx, by, bw, profondeurTotale(site) * kz);
    const L = lecture(site, s.x, s.z);
    g.strokeStyle = ACC; g.lineWidth = 2;
    g.beginPath(); g.moveTo(bx + s.x * kx, by); g.lineTo(bx + s.x * kx, by + bh); g.moveTo(bx, by + s.z * kz); g.lineTo(bx + bw, by + s.z * kz); g.stroke();
    g.fillStyle = "#d0342c"; g.beginPath(); g.arc(bx + s.x * kx, by + s.z * kz, 6, 0, Math.PI * 2); g.fill();
    txt(g, H, "profondeur (cm)", bx, by + bh + H * 0.05, 0.034, DIM);
    // matrice de Harris
    const N = noeuds(site), E = aretes(site), np = nbPhases(site);
    const hx = W * 0.62, hy = H * 0.16, hw = W * 0.34, hh = H * 0.66;
    txt(g, H, "matrice de Harris (haut = récent)", hx, hy - H * 0.03, 0.036, DIM);
    const pos = new Map<string, [number, number]>();
    for (let r = np; r >= 1; r--) {
      const row = N.filter((n) => rang(site, n) === r);
      row.forEach((n, i) => pos.set(n, [hx + (hw * (i + 1)) / (row.length + 1), hy + ((np - r + 0.5) * hh) / np]));
    }
    g.strokeStyle = DIM; g.lineWidth = 2;
    for (const [a, b] of E) { const p = pos.get(a)!, q = pos.get(b)!; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); }
    N.forEach((n) => {
      const [x, y] = pos.get(n)!, actif = n === L.id || (L.type === "fosse" && n === L.id);
      g.fillStyle = actif ? ACC : "#183142";
      g.strokeStyle = actif ? ACC : DIM; g.lineWidth = 2;
      g.beginPath(); g.roundRect(x - W * 0.035, y - H * 0.03, W * 0.07, H * 0.06, 6); g.fill(); g.stroke();
      txt(g, H, n, x, y + H * 0.013, 0.034, actif ? "#10222c" : "#e8f1f7", "center", 700);
    });
    txt(g, H, L.type === "hors" ? "hors de la coupe" : `${L.id} : ${L.nom}`, W * 0.05, H * 0.95, 0.044, L.type === "hors" ? ORANGE : "#e8f1f7", "left", 700);
  },
  readout(s) {
    const site = SITES[s.site], L = lecture(site, s.x, s.z);
    const out: Reading[] = [{ label: "Réglages", value: `${site.nom}, position ${s.x} cm le long de la coupe, profondeur ${s.z} cm` }];
    if (L.type === "hors") return [...out, { label: "Unité lue", value: s.z >= profondeurTotale(site) ? `sous le fond de la coupe (profondeur maximale ${profondeurTotale(site)} cm)` : "hors de la coupe" }];
    out.push({ label: "Unité lue", value: `${L.id} — ${L.nom}${L.type === "fosse" ? " (creusement recoupant les couches voisines)" : ""}` });
    out.push({ label: "Objets trouvés", value: L.finds.length ? L.finds.map((f) => `${f.objet} (${annee(f.debut)} à ${annee(f.fin)})`).join(" ; ") : "aucun objet" });
    const t = tpqDe(site, L.id);
    out.push({ label: "Terminus post quem", value: t === null ? "indéterminé (aucun objet datable)" : `${annee(t)} : l'unité est postérieure à cette date` });
    out.push({ label: "Rang dans la séquence", value: `${rang(site, L.id)} sur ${nbPhases(site)} (1 = plus ancien)` });
    const N = noeuds(site).filter((n) => n !== L.id);
    const rec = N.filter((n) => plusRecent(site, L.id, n)), anc = N.filter((n) => plusRecent(site, n, L.id));
    out.push({ label: "Certainement plus récente que", value: rec.length ? rec.join(", ") : "aucune unité de la coupe" });
    out.push({ label: "Certainement plus ancienne que", value: anc.length ? anc.join(", ") : "aucune unité de la coupe" });
    if (L.type === "couche") {
      const sus = suspects(site, L.id);
      if (sus.length) out.push({ label: "Contradiction avec la superposition", value: `${sus.map((f) => f.objet).join(", ")} : plus récent que le terminus post quem d'une couche située au-dessus ; objet intrusif probable (racine, terrier, fouille ancienne), à écarter pour dater la couche`, warn: true });
      const res = residuels(L.finds.filter((f) => !sus.includes(f)));
      if (res.length) out.push({ label: "Objets plus anciens que la couche", value: `${res.map((f) => f.objet).join(", ")} : réemployés ou remaniés ; ils ne datent pas le dépôt` });
    }
    if (L.type === "fosse") out.push({ label: "Date du comblement", value: `postérieur à ${annee(tpq(L.finds) as number)} et antérieur aux couches qui la recouvrent ; une borne haute précise exigerait un autre repère datant` });
    return out;
  },
});

/* ================================================================== photogrammétrie */
const photoSetup = (v: Record<string, number>): PhotoSetup => ({ site: v.site, H: v.H, f: v.f, ovL: v.ovL, ovT: v.ovT, sigma: v.sigma, graine: v.graine });
interface PhotoS { setup: PhotoSetup }
export const photogrammetrie = bench<PhotoS>({
  key: "photogrammetrie",
  name: "Photogrammétrie d'un site par drone",
  lab: "archeologie",
  blurb: "Pour relever un site en 3D, un drone photographie le sol à la verticale en suivant des lignes parallèles ; deux photos qui se recouvrent donnent le relief par stéréoscopie. La taille d'un pixel au sol (GSD) vaut H·p/f ; la distance entre prises de vue découle du recouvrement ; la précision en altitude vaut σZ = (H/B)·GSD·σpixel, où B est la base entre deux prises de vue. Le capteur est celui d'un drone courant (13,2 mm, 5472 × 3648 pixels), la vitesse est de 5 m/s et deux photos doivent être espacées d'au moins 2 s. Terrain plat, vol parfait à la verticale : le relief, le flou de bougé et l'auto-étalonnage ne sont pas modélisés.",
  experiment:
    "Sur la nécropole de 100 × 60 m, relève le GSD, le nombre de photos et la précision en altitude pour 30, 60 et 100 m de hauteur avec la même focale. Quelle hauteur faut-il pour distinguer des détails de 2 cm ? Compare un recouvrement longitudinal de 60 %, 80 % et 90 % : la précision en altitude s'améliore-t-elle ? Quelles contraintes de vol deviennent impossibles ? Compare l'erreur quadratique des 100 points de contrôle simulés à σZ pour plusieurs graines.",
  params: [
    { id: "site", label: "Site", min: 0, max: SITES_PHOTO.length - 1, step: 1, value: 1, options: SITES_PHOTO.map((s) => s.nom) },
    { id: "H", label: "Hauteur de vol", min: 20, max: 120, step: 5, value: 60, unit: "m" },
    { id: "f", label: "Focale", min: 8, max: 35, step: 1, value: 9, unit: "mm" },
    { id: "ovL", label: "Recouvrement longitudinal", min: 50, max: 90, step: 5, value: 80, unit: "%" },
    { id: "ovT", label: "Recouvrement latéral", min: 40, max: 80, step: 5, value: 60, unit: "%" },
    { id: "sigma", label: "Erreur de pointé", min: 0.2, max: 2, step: 0.1, value: 0.5, unit: "pixel" },
    { id: "graine", label: "Graine du hasard", min: 1, max: 20, step: 1, value: 1 },
  ],
  short: { site: "Site", H: "Hauteur", f: "Focale", ovL: "Recouv. long.", ovT: "Recouv. lat.", sigma: "Pointé", graine: "Graine" },
  prop: (ctx, g, s) => {
    const p = droneProp(ctx, g);
    const st = () => { const pl = plan(s.setup), site = SITES_PHOTO[s.setup.site]; return { H: s.setup.H, a: pl.a, b: pl.b, L: site.L, l: site.l }; };
    return { update: () => p.update?.(st(), {}), tick: () => undefined };
  },
  init: () => ({ setup: { site: 1, H: 60, f: 9, ovL: 80, ovT: 60, sigma: 0.5, graine: 1 } }),
  update(s, v) { s.setup = photoSetup(v); },
  draw(s, g, W, H) {
    const st = s.setup, p = plan(st), site = SITES_PHOTO[st.site];
    title(g, W, H, `${site.nom}, vol à ${st.H} m`);
    const bx = W * 0.05, by = H * 0.16, bw = W * 0.5, bh = H * 0.6, k = Math.min(bw / site.L, bh / site.l);
    const sw = site.L * k, sh = site.l * k;
    g.fillStyle = "#3a3224"; g.fillRect(bx, by, sw, sh);
    g.strokeStyle = "#e8f1f7"; g.lineWidth = 2; g.strokeRect(bx, by, sw, sh);
    // lignes de vol (au centre des bandes) et centres de prise de vue
    g.fillStyle = "rgba(255,213,79,0.18)";
    for (let j = 0; j < Math.min(p.lignes, 40); j++) {
      const yc = Math.min(site.l - p.b / 2, p.b / 2 + j * p.E);
      g.strokeStyle = "rgba(255,213,79,0.55)"; g.lineWidth = 1;
      g.beginPath(); g.moveTo(bx, by + yc * k); g.lineTo(bx + sw, by + yc * k); g.stroke();
      for (let i = 0; i < Math.min(p.parLigne, 60); i++) { const xc = Math.min(site.L - p.a / 2, p.a / 2 + i * p.B); g.fillStyle = ACC; g.fillRect(bx + xc * k - 1.5, by + yc * k - 1.5, 3, 3); }
    }
    g.fillStyle = "rgba(77,208,225,0.22)"; g.strokeStyle = CYAN; g.lineWidth = 2;
    for (let i = 0; i < 2; i++) { const xc = p.a / 2 + i * p.B; g.fillRect(bx + (xc - p.a / 2) * k, by, Math.min(p.a, site.L) * k, Math.min(p.b, site.l) * k); g.strokeRect(bx + (xc - p.a / 2) * k, by, Math.min(p.a, site.L) * k, Math.min(p.b, site.l) * k); }
    txt(g, H, "cyan : deux photos successives ; points : prises de vue", bx, by + sh + H * 0.06, 0.032, DIM);
    // précision en altitude selon la hauteur
    const hs: number[] = [], zs: number[] = [];
    for (let h = 20; h <= 120; h += 5) { hs.push(h); zs.push(plan({ ...st, H: h }).sigmaZ * 100); }
    const zmax = Math.max(1, Math.ceil(Math.max(...zs) / 2) * 2);
    const pl = plot(g, { x: W * 0.68, y: H * 0.18, w: W * 0.28, h: H * 0.4 }, [20, 120], [0, zmax], { xLabel: "hauteur de vol (m)", yLabel: "σZ (cm)", nx: 5, ny: 4, fmtX: (v) => String(Math.round(v)), fmtY: (v) => String(Math.round(v * 10) / 10) });
    pl.line(hs, zs, ORANGE, 3);
    g.fillStyle = ACC; g.beginPath(); g.arc(pl.px(st.H), pl.py(p.sigmaZ * 100), 6, 0, Math.PI * 2); g.fill();
    txt(g, H, `GSD ${fix(p.gsd * 100, 2)} cm/pixel`, W * 0.64, H * 0.74, 0.04, ACC, "left", 700);
    txt(g, H, `${p.photos} photos, ${fix(p.duree / 60, 1)} min de vol`, W * 0.64, H * 0.82, 0.036, p.autonomieOk ? "#e8f1f7" : ORANGE, "left", 600);
    txt(g, H, `σZ ${fix(p.sigmaZ * 100, 1)} cm, intervalle ${fix(p.intervalle, 1)} s`, W * 0.64, H * 0.9, 0.036, p.intervalleOk ? "#e8f1f7" : ORANGE, "left", 600);
  },
  readout(s) {
    const st = s.setup, p = plan(st), site = SITES_PHOTO[st.site];
    const out: Reading[] = [
      { label: "Réglages", value: `${site.nom}, ${st.H} m de hauteur, focale ${st.f} mm, recouvrements ${st.ovL} % et ${st.ovT} %, pointé à ${fix(st.sigma, 1)} pixel` },
      { label: "Taille du pixel au sol (GSD)", value: `${fix(p.gsd * 100, 2)} cm` },
      { label: "Emprise d'une photo", value: `${fix(p.a, 1)} m le long de la ligne de vol × ${fix(p.b, 1)} m en travers` },
      { label: "Distance entre prises de vue", value: `${fix(p.B, 1)} m le long de la ligne ; ${fix(p.E, 1)} m entre deux lignes` },
      { label: "Lignes de vol et photos", value: `${p.lignes} lignes de ${p.parLigne} photos, soit ${p.photos} photos` },
      { label: "Durée de vol", value: `${fix(p.duree / 60, 1)} min (${fix(p.distance, 0)} m à ${VITESSE} m/s)` },
      { label: "Intervalle entre photos", value: `${fix(p.intervalle, 1)} s (minimum ${INTERVALLE_MIN} s)` },
      { label: "Base sur hauteur B/H", value: fix(p.bh, 3) },
      { label: "Précision en altitude σZ", value: `${fix(p.sigmaZ * 100, 2)} cm (en plan : ${fix(p.sigmaXY * 100, 2)} cm)` },
      { label: "Images qui voient un même point", value: fix(p.vues, 1) },
      { label: "Erreur sur 100 points de contrôle simulés", value: `${fix(p.rmse * 100, 2)} cm (erreur quadratique moyenne, graine ${st.graine})` },
    ];
    if (!p.intervalleOk) out.push({ label: "Intervalle trop court", value: `le drone ne peut pas photographier plus d'une fois toutes les ${INTERVALLE_MIN} s : il faut voler plus haut, moins vite ou réduire le recouvrement longitudinal`, warn: true });
    if (!p.autonomieOk) out.push({ label: "Autonomie dépassée", value: `${fix(p.duree / 60, 1)} min dépassent les ${AUTONOMIE / 60} min de batterie : le levé doit être coupé en plusieurs vols`, warn: true });
    if (st.ovL < 60 || st.ovT < 50) out.push({ label: "Recouvrement faible", value: "en dessous d'environ 60 % le long de la ligne et 50 % en travers, la reconstruction perd des points de liaison", warn: true });
    return out;
  },
});

/* ================================================================== tesson de bord */
const poterieSetup = (v: Record<string, number>): PoterieSetup => ({ forme: v.forme, D: v.D, frac: v.frac, sigma: v.sigma, n: v.n, graine: v.graine, e: v.e });
interface PotS { setup: PoterieSetup }
export const tessonPoterie = bench<PotS>({
  key: "tesson-poterie",
  name: "Tesson de bord : reconstituer le diamètre d'un vase",
  lab: "archeologie",
  blurb: "Un tesson de bord est un morceau de l'ouverture d'un vase. C'est un arc de cercle : en mesurant sa corde c et sa flèche s, on retrouve le diamètre par D = c²/(4s) + s. Mais la flèche d'un petit arc est minuscule, donc très sensible à l'erreur de mesure. Une fois D connu et la forme du vase reconnue (bol, jatte, jarre ou cruche), on en déduit la hauteur et la capacité, qui varie comme D³. Les formes sont des profils types simplifiés, pas des relevés de céramiques réelles. Le diamètre réel du vase est réglé ici pour te laisser comparer à l'estimation, ce qu'on ne sait pas en fouille.",
  experiment:
    "Pour un vase de 20 cm d'ouverture, mesure la corde et la flèche d'un tesson qui conserve 20 % du bord et calcule D. Compare avec l'instrument. Réduis la part conservée à 5 % : que devient l'incertitude ? Répète la mesure plusieurs fois : comment décroît-elle ? Reconnais la forme, puis estime la capacité et son incertitude : pourquoi l'incertitude relative sur le volume est-elle environ trois fois celle sur le diamètre ?",
  params: [
    { id: "forme", label: "Forme du vase", min: 0, max: FORMES.length - 1, step: 1, value: 2, options: FORMES.map((f) => f.nom) },
    { id: "D", label: "Diamètre réel de l'ouverture", min: 8, max: 40, step: 1, value: 20, unit: "cm" },
    { id: "frac", label: "Part du bord conservée", min: 5, max: 50, step: 5, value: 20, unit: "%" },
    { id: "sigma", label: "Précision de chaque mesure", min: 0.5, max: 3, step: 0.5, value: 1, unit: "mm" },
    { id: "n", label: "Nombre de mesures moyennées", min: 1, max: 20, step: 1, value: 1 },
    { id: "e", label: "Épaisseur de paroi", min: 0.5, max: 2, step: 0.1, value: 0.8, unit: "cm" },
    { id: "graine", label: "Graine du hasard", min: 1, max: 20, step: 1, value: 1 },
  ],
  short: { forme: "Forme", D: "Diamètre", frac: "Bord", sigma: "Précision", n: "Mesures", e: "Paroi", graine: "Graine" },
  prop: (ctx, g, s) => {
    const p = tessonProp(ctx, g);
    const st = () => ({ forme: s.setup.forme, D: s.setup.D, theta: reconstituer(s.setup).theta });
    return { update: () => p.update?.(st(), {}), tick: () => undefined };
  },
  init: () => ({ setup: { forme: 2, D: 20, frac: 20, sigma: 1, n: 1, graine: 1, e: 0.8 } }),
  update(s, v) { s.setup = poterieSetup(v); },
  draw(s, g, W, H) {
    const st = s.setup, r = reconstituer(st);
    title(g, W, H, `${FORMES[st.forme].nom} de ${st.D} cm, tesson de ${st.frac} % du bord`);
    // le tesson : arc de cercle de rayon fixe à l'écran, avec corde et flèche
    const t = r.theta / 2, cx = W * 0.27, R = (W * 0.2) / Math.sin(t), cy = H * 0.34 + R;
    g.strokeStyle = ORANGE; g.lineWidth = 8; g.lineCap = "round";
    g.beginPath(); g.arc(cx, cy, R, -Math.PI / 2 - t, -Math.PI / 2 + t); g.stroke();
    g.lineCap = "butt";
    const ax = cx - R * Math.sin(t), ay = cy - R * Math.cos(t), bx2 = cx + R * Math.sin(t), top = cy - R, chordY = cy - R * Math.cos(t);
    g.strokeStyle = CYAN; g.lineWidth = 2; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx2, ay); g.stroke();
    g.strokeStyle = ACC; g.beginPath(); g.moveTo(cx, chordY); g.lineTo(cx, top); g.stroke();
    txt(g, H, `corde c = ${fix(r.cordeMes, 2)} cm`, cx, chordY + H * 0.07, 0.04, CYAN, "center", 600);
    txt(g, H, `flèche s = ${fix(r.flecheMes, 2)} cm`, cx + W * 0.2 + W * 0.02, top - H * 0.04, 0.036, ACC, "right", 600);
    // incertitude selon la part conservée
    const xs: number[] = [], us: number[] = [];
    for (let f = 5; f <= 50; f += 5) { xs.push(f); us.push(reconstituer({ ...st, frac: f }).uD / st.D * 100); }
    const umax = Math.min(100, Math.max(5, Math.ceil(Math.max(...us) / 5) * 5));
    const pl = plot(g, { x: W * 0.62, y: H * 0.18, w: W * 0.33, h: H * 0.42 }, [5, 50], [0, umax], { xLabel: "part du bord conservée (%)", yLabel: "u(D)/D (%)", nx: 3, ny: 4, fmtX: (v) => String(Math.round(v)), fmtY: (v) => String(Math.round(v)) });
    pl.line(xs, us, ORANGE, 3);
    g.fillStyle = ACC; g.beginPath(); g.arc(pl.px(st.frac), pl.py(r.uD / st.D * 100), 6, 0, Math.PI * 2); g.fill();
    txt(g, H, Number.isFinite(r.Dest) ? `D estimé ${fix(r.Dest, 1)} ± ${fix(r.uD, 1)} cm` : "flèche trop petite", W * 0.62, H * 0.76, 0.046, ACC, "left", 700);
    txt(g, H, `capacité ${Number.isFinite(r.capaciteEst) ? fix(r.capaciteEst, 1) : "—"} ± ${fix(r.uV, 1)} L`, W * 0.62, H * 0.85, 0.042, "#e8f1f7", "left", 600);
  },
  readout(s) {
    const st = s.setup, r = reconstituer(st), f = FORMES[st.forme];
    const out: Reading[] = [
      { label: "Réglages", value: `${f.nom} de ${st.D} cm d'ouverture, ${st.frac} % du bord conservé, ${fix(st.sigma, 1)} mm de précision, ${st.n} mesure${st.n > 1 ? "s" : ""} moyennée${st.n > 1 ? "s" : ""} (graine ${st.graine})` },
      { label: "Arc du tesson", value: `${fix((r.theta * 180) / Math.PI, 0)}° (vraie corde ${fix(r.corde, 2)} cm, vraie flèche ${fix(r.fleche, 3)} cm)` },
      { label: "Mesures moyennées", value: `corde ${fix(r.cordeMes, 3)} cm, flèche ${fix(r.flecheMes, 3)} cm` },
      { label: "Diamètre estimé", value: Number.isFinite(r.Dest) ? `${fix(r.Dest, 2)} cm ± ${fix(r.uD, 2)} (incertitude-type, ${fix((r.uD / st.D) * 100, 1)} %)` : "impossible : flèche mesurée trop petite" },
      { label: "Écart au diamètre réel", value: Number.isFinite(r.erreur) ? `${r.erreur >= 0 ? "+" : "−"}${fix(Math.abs(r.erreur), 2)} cm (réel ${st.D} cm, inconnu en fouille)` : "indéterminé" },
      { label: "Hauteur reconstituée", value: Number.isFinite(r.hauteurEst) ? `${fix(r.hauteurEst, 1)} cm (rapport H/D de la forme : ${fix(hd(st.forme), 2)})` : "indéterminée" },
      { label: "Capacité estimée", value: Number.isFinite(r.capaciteEst) ? `${fix(r.capaciteEst, 2)} L ± ${fix(r.uV, 2)} (vraie : ${fix(r.capaciteVraie, 2)} L)` : "indéterminée" },
    ];
    if (Number.isFinite(r.Dest) && r.uD / st.D > 0.1) out.push({ label: "Mesure très incertaine", value: "l'incertitude dépasse 10 % du diamètre : la flèche du petit arc est trop faible devant l'erreur de mesure ; moyenne plusieurs mesures ou cherche un tesson plus grand", warn: true });
    return out;
  },
});
