import { bench, plot, title, txt } from "../bench";
import type { Reading } from "../kit";
import { ISOLANTS, MURS, POSITIONS, paroi, type ParoiSetup } from "../sim/paroi";
import { CLASSES, DIAMETRES, poutre, type PoutreSetup } from "../sim/beton";
import { AZ_FACADE, FENETRE_H, FENETRE_HAUT, ORIENTATIONS, VILLES, dateDuJour, instant, jour, position, type SolSetup } from "../sim/soleil";
import { maisonProp, paroiProp, poutreProp } from "./props-m";

const fix = (x: number, d: number) => x.toFixed(d).replace(".", ",");
const DIM = "#8fb3c8";
const ACC = "#ffd54f";
const CYAN = "#4dd0e1";
const ORANGE = "#ff9d3a";
const GREEN = "#6fdc8c";
const COUL = ["#e8e2d0", "#b9b2a4", "#f0d98a", "#d9b27c", "#c7cdd1", "#d8c7a0"];

/* ================================================================== paroi multicouche */
const paroiSetup = (v: Record<string, number>): ParoiSetup => ({ mur: v.mur, iso: v.iso, eIso: v.eIso, pos: v.pos, Ti: v.Ti, Te: v.Te, hr: v.hr });
interface ParoiS { setup: ParoiSetup }
export const paroiThermique = bench<ParoiS>({
  key: "paroi-thermique",
  name: "Paroi multicouche : flux, températures, condensation",
  lab: "batiment",
  blurb: "Une paroi de bâtiment est une succession de couches (enduit, mur porteur, isolant, enduit extérieur) traversées par un flux de chaleur. En régime permanent, chaque couche oppose une résistance thermique R = e/λ ; ajoutée aux résistances superficielles de l'air (0,13 côté intérieur, 0,04 côté extérieur m²·K/W), elle donne le coefficient de transmission U = 1/ΣR. Le même flux traverse toutes les couches, ce qui fixe la température à chaque interface. Le tracé montre le profil de température et le point de rosée de l'air intérieur : une surface plus froide que lui voit l'eau se condenser. Modèle unidimensionnel, matériaux homogènes, sans pont thermique ni transport de vapeur.",
  experiment:
    "Pour le mur de béton nu, relève R, U et le flux par mètre carré avec 20 °C dedans et 0 °C dehors, puis vérifie que flux = U × écart de température. Ajoute de l'isolant par l'intérieur et fais varier son épaisseur de 0 à 20 cm : U baisse-t-il autant à chaque centimètre ajouté ? Compare ensuite l'isolation par l'intérieur et par l'extérieur : où passe le mur porteur (chaud ou froid) et que devient la température de la surface intérieure ? À quelle humidité relative la surface intérieure atteint-elle le point de rosée ?",
  params: [
    { id: "mur", label: "Mur porteur", min: 0, max: MURS.length - 1, step: 1, value: 0, options: MURS.map((m) => m.name) },
    { id: "iso", label: "Isolant", min: 0, max: ISOLANTS.length - 1, step: 1, value: 0, options: ISOLANTS.map((m) => m.name) },
    { id: "eIso", label: "Épaisseur d'isolant", min: 0, max: 20, step: 1, value: 0, unit: "cm" },
    { id: "pos", label: "Position de l'isolant", min: 0, max: 1, step: 1, value: 0, options: [...POSITIONS] },
    { id: "Ti", label: "Température intérieure", min: 15, max: 30, step: 1, value: 20, unit: "°C" },
    { id: "Te", label: "Température extérieure", min: -10, max: 45, step: 1, value: 0, unit: "°C" },
    { id: "hr", label: "Humidité relative intérieure", min: 30, max: 90, step: 5, value: 60, unit: "%" },
  ],
  short: { mur: "Mur", iso: "Isolant", eIso: "Épaisseur", pos: "Position", Ti: "T int.", Te: "T ext.", hr: "Humidité" },
  prop: (ctx, g, s) => {
    const p = paroiProp(ctx, g);
    const st = () => { const r = paroi(s.setup); return { couches: r.couches.map((c) => ({ nom: c.nom, e: c.e })), Tsi: r.Tsi, cond: r.condSurface, Ti: s.setup.Ti, Te: s.setup.Te }; };
    return { update: () => p.update?.(st(), {}), tick: () => undefined };
  },
  init: () => ({ setup: { mur: 0, iso: 0, eIso: 0, pos: 0, Ti: 20, Te: 0, hr: 60 } }),
  update(s, v) { s.setup = paroiSetup(v); },
  draw(s, g, W, H) {
    const st = s.setup, r = paroi(st);
    title(g, W, H, `${MURS[st.mur].name}${st.iso && st.eIso ? ` + ${st.eIso} cm d'isolant` : ""}`);
    const tot = r.couches.reduce((a, c) => a + c.e, 0) * 100;
    const tmin = Math.min(st.Te, st.Ti, r.rosee) - 1, tmax = Math.max(st.Te, st.Ti, r.rosee) + 1;
    const lo = Math.floor(tmin / 5) * 5, hi = Math.ceil(tmax / 5) * 5;
    const box = { x: W * 0.09, y: H * 0.16, w: W * 0.55, h: H * 0.5 };
    const p = plot(g, box, [0, tot], [lo, hi], { xLabel: "épaisseur traversée (cm), de l'intérieur vers l'extérieur", yLabel: "température (°C)", nx: 4, ny: Math.max(2, (hi - lo) / 5), fmtX: (v) => String(Math.round(v)), fmtY: (v) => String(Math.round(v)) });
    // bandeaux colorés des couches sous le tracé
    let x = 0;
    r.couches.forEach((c, i) => {
      const w = (c.e * 100 * box.w) / tot, vif = /laine|polystyr|polyur|liège/i.test(c.nom);
      g.fillStyle = vif ? "#f0d98a" : COUL[i % COUL.length];
      g.fillRect(box.x + (x * box.w) / tot, box.y + box.h * 1.22, Math.max(2, w - 1), H * 0.06);
      x += c.e * 100;
    });
    // point de rosée de l'air intérieur
    g.setLineDash([8, 6]);
    g.strokeStyle = ORANGE;
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(box.x, p.py(r.rosee)); g.lineTo(box.x + box.w, p.py(r.rosee)); g.stroke();
    g.setLineDash([]);
    txt(g, H, `rosée ${fix(r.rosee, 1)} °C`, box.x + box.w - 4, p.py(r.rosee) - 6, 0.036, ORANGE, "right", 600);
    // profil : linéaire dans chaque couche
    let cum = 0;
    const xs = [0], ys = [r.T[0]];
    r.couches.forEach((c, i) => { cum += c.e * 100; xs.push(cum); ys.push(r.T[i + 1]); });
    p.line(xs, ys, CYAN, 3);
    g.fillStyle = ACC;
    xs.forEach((xv, i) => { g.beginPath(); g.arc(p.px(xv), p.py(ys[i]), 4, 0, Math.PI * 2); g.fill(); });
    // colonne de droite
    const cx = W * 0.7, lh = H * 0.085;
    txt(g, H, "U", cx, H * 0.2, 0.04, DIM);
    txt(g, H, `${fix(r.U, 2)} W/m²·K`, cx + W * 0.04, H * 0.2, 0.052, ACC, "left", 700);
    txt(g, H, "R", cx, H * 0.2 + lh, 0.04, DIM);
    txt(g, H, `${fix(r.Rtot, 2)} m²·K/W`, cx + W * 0.04, H * 0.2 + lh, 0.046, "#e8f1f7", "left", 600);
    txt(g, H, "flux", cx, H * 0.2 + lh * 2, 0.04, DIM);
    txt(g, H, `${fix(r.q, 1)} W/m²`, cx + W * 0.07, H * 0.2 + lh * 2, 0.046, "#e8f1f7", "left", 600);
    txt(g, H, "surface int.", cx, H * 0.2 + lh * 3, 0.04, DIM);
    txt(g, H, `${fix(r.Tsi, 1)} °C`, cx + W * 0.15, H * 0.2 + lh * 3, 0.046, r.condSurface ? ORANGE : GREEN, "left", 700);
    if (r.condSurface) txt(g, H, "condensation en surface", cx, H * 0.2 + lh * 4, 0.04, ORANGE, "left", 700);
    else if (r.froides.length) txt(g, H, "interface sous la rosée", cx, H * 0.2 + lh * 4, 0.04, ORANGE, "left", 600);
    txt(g, H, "intérieur à gauche, extérieur à droite", W * 0.04, H * 0.96, 0.036, DIM);
  },
  readout(s) {
    const st = s.setup, r = paroi(st);
    const out: Reading[] = [
      { label: "Réglages", value: `${MURS[st.mur].name}, isolant : ${st.eIso > 0 && st.iso > 0 ? `${ISOLANTS[st.iso].name.split(" (")[0].toLowerCase()} ${st.eIso} cm, ${POSITIONS[st.pos].toLowerCase()}` : "aucun"} ; ${st.Ti} °C dedans, ${st.Te} °C dehors, ${st.hr} % d'humidité` },
      { label: "Résistance thermique totale R", value: `${fix(r.Rtot, 3)} m²·K/W (surfaces comprises)` },
      { label: "Coefficient de transmission U", value: `${fix(r.U, 3)} W/m²·K` },
      { label: "Densité de flux", value: `${fix(Math.abs(r.q), 2)} W/m² ${r.q >= 0 ? "(pertes vers l'extérieur)" : "(apports depuis l'extérieur)"}` },
      { label: "Température de la surface intérieure", value: `${fix(r.Tsi, 2)} °C` },
      { label: "Température de la surface extérieure", value: `${fix(r.Tse, 2)} °C` },
      { label: "Point de rosée de l'air intérieur", value: `${fix(r.rosee, 2)} °C` },
      ...r.couches.map((c, i) => ({ label: `Couche ${i + 1} : ${c.nom}`, value: `${fix(c.e * 100, 1)} cm, λ = ${fix(c.lam, 3)} W/m·K, R = ${fix(c.R, 3)} m²·K/W, ${fix(r.T[i], 1)} → ${fix(r.T[i + 1], 1)} °C` })),
    ];
    if (r.condSurface) out.push({ label: "Condensation", value: "la surface intérieure est plus froide que le point de rosée de l'air intérieur : de l'eau se dépose sur la paroi", warn: true });
    else if (r.froides.length) out.push({ label: "Interface froide", value: "une interface interne passe sous le point de rosée de l'air intérieur : indicateur de risque de condensation dans la paroi (le calcul complet de la diffusion de vapeur n'est pas fait ici)", warn: true });
    return out;
  },
});

/* ================================================================== poutre en béton armé */
const poutreSetup = (v: Record<string, number>): PoutreSetup => ({ classe: v.classe, b: v.b, h: v.h, nb: v.nb, diam: DIAMETRES[v.diam], L: v.L, q: v.q });
interface PoutreS { setup: PoutreSetup }
export const poutreBeton = bench<PoutreS>({
  key: "poutre-beton-arme",
  name: "Poutre en béton armé sur deux appuis",
  lab: "batiment",
  blurb: "Une poutre rectangulaire repose sur deux appuis et porte une charge répartie. Le béton résiste bien en compression mais très mal en traction ; les barres d'acier, placées en bas, reprennent la traction. La section est calculée à l'état limite ultime avec le bloc rectangulaire de contraintes de l'Eurocode 2 (béton à fcd = fck/1,5, acier à fyd = 500/1,15 MPa, enrobage 30 mm, cadres de 8 mm). On en tire la hauteur comprimée, le moment résistant et le taux de travail. Seule la flexion simple est traitée : ni effort tranchant, ni flèche réglementaire, ni ancrage. La charge q est une valeur de calcul déjà pondérée ; le poids propre est ajouté ici avec son coefficient 1,35.",
  experiment:
    "Pour la poutre proposée, calcule à la main le moment résistant puis compare à la valeur de l'instrument. Augmente la charge jusqu'à la rupture : que se passe-t-il d'abord (fissuration, puis rupture) ? Ajoute des barres : le moment résistant augmente-t-il toujours proportionnellement ? Avec beaucoup de grosses barres, l'acier cesse de plastifier : la rupture est alors fragile. Compare l'effet d'une hauteur plus grande et d'un béton de meilleure classe pour la même charge.",
  params: [
    { id: "classe", label: "Classe de béton", min: 0, max: CLASSES.length - 1, step: 1, value: 1, options: CLASSES.map((c) => c.name) },
    { id: "b", label: "Largeur b", min: 150, max: 400, step: 50, value: 250, unit: "mm" },
    { id: "h", label: "Hauteur h", min: 300, max: 800, step: 50, value: 500, unit: "mm" },
    { id: "nb", label: "Nombre de barres", min: 1, max: 8, step: 1, value: 3 },
    { id: "diam", label: "Diamètre des barres", min: 0, max: DIAMETRES.length - 1, step: 1, value: 3, options: DIAMETRES.map((d) => `Ø${d}`) },
    { id: "L", label: "Portée L", min: 2, max: 10, step: 0.5, value: 6, unit: "m" },
    { id: "q", label: "Charge répartie q", min: 0, max: 150, step: 5, value: 10, unit: "kN/m" },
  ],
  short: { classe: "Béton", b: "Largeur", h: "Hauteur", nb: "Barres", diam: "Diamètre", L: "Portée", q: "Charge" },
  prop: (ctx, g, s) => {
    const p = poutreProp(ctx, g);
    const st = () => { const r = poutre(s.setup); return { b: s.setup.b, h: s.setup.h, nb: s.setup.nb, etat: r.etat, taux: r.taux, xi: r.xi, d: r.d, x: r.x }; };
    return { update: () => p.update?.(st(), {}), tick: () => undefined };
  },
  init: () => ({ setup: { classe: 1, b: 250, h: 500, nb: 3, diam: 16, L: 6, q: 10 } }),
  update(s, v) { s.setup = poutreSetup(v); },
  draw(s, g, W, H) {
    const st = s.setup, r = poutre(st);
    title(g, W, H, `${CLASSES[st.classe].name}, ${st.b} × ${st.h} mm, ${st.nb} Ø${st.diam}, portée ${fix(st.L, 1)} m`);
    // élévation
    const ex = W * 0.06, ey = H * 0.2, ew = W * 0.58, eh = H * 0.2;
    const flecheMax = H * 0.05, f = Math.min(1, r.taux) * flecheMax * (r.etat === "rupture" ? 1.4 : 1);
    g.fillStyle = r.etat === "rupture" ? "#6e2a24" : "#3a4b57";
    g.beginPath();
    for (let i = 0; i <= 20; i++) { const u = i / 20; g.lineTo(ex + u * ew, ey + f * 4 * u * (1 - u)); }
    for (let i = 20; i >= 0; i--) { const u = i / 20; g.lineTo(ex + u * ew, ey + eh + f * 4 * u * (1 - u)); }
    g.fill();
    g.strokeStyle = DIM;
    g.lineWidth = 2;
    g.stroke();
    // acier
    g.strokeStyle = ORANGE;
    g.lineWidth = 4;
    g.beginPath();
    for (let i = 0; i <= 20; i++) { const u = i / 20; g.lineTo(ex + u * ew, ey + eh * 0.9 + f * 4 * u * (1 - u)); }
    g.stroke();
    // fissures
    if (r.etat !== "non fissurée") {
      const n = r.etat === "fissurée" ? 5 : 9, hf = eh * Math.max(0.2, 1 - r.x / r.d * 0.95) * 0.9;
      g.strokeStyle = "#e8f1f7";
      g.lineWidth = 2;
      for (let i = 0; i < n; i++) {
        const u = 0.18 + (0.64 * i) / (n - 1), y1 = ey + eh + f * 4 * u * (1 - u);
        g.beginPath(); g.moveTo(ex + u * ew, y1); g.lineTo(ex + u * ew + (i % 2 ? 4 : -4), y1 - hf); g.stroke();
      }
    }
    // appuis et charge
    g.fillStyle = DIM;
    for (const u of [0, 1]) { g.beginPath(); g.moveTo(ex + u * ew, ey + eh + 2); g.lineTo(ex + u * ew - 12, ey + eh + 24); g.lineTo(ex + u * ew + 12, ey + eh + 24); g.fill(); }
    g.strokeStyle = ACC;
    g.lineWidth = 2;
    for (let i = 0; i <= 10; i++) { const x = ex + (ew * i) / 10; g.beginPath(); g.moveTo(x, ey - 20); g.lineTo(x, ey - 4); g.stroke(); }
    txt(g, H, `q = ${st.q} kN/m`, ex + ew / 2, ey - 26, 0.04, ACC, "center", 600);
    // jauge de moments
    const gx = ex, gy = H * 0.64, gw = ew, gh = H * 0.07;
    const mmax = Math.max(r.MRd, r.MEd, r.Mcr) * 1.15 || 1;
    g.fillStyle = "#10222c";
    g.fillRect(gx, gy, gw, gh);
    g.fillStyle = r.etat === "rupture" ? "#d0342c" : ORANGE;
    g.fillRect(gx, gy, (gw * r.MEd) / mmax, gh);
    const mark = (m: number, c: string, t: string, dy: number) => {
      const x = gx + (gw * m) / mmax;
      g.strokeStyle = c; g.lineWidth = 3;
      g.beginPath(); g.moveTo(x, gy - 6); g.lineTo(x, gy + gh + 6); g.stroke();
      txt(g, H, t, x, gy + gh + dy, 0.036, c, "center", 600);
    };
    mark(r.Mcr, CYAN, `fissuration ${fix(r.Mcr, 0)}`, H * 0.07);
    mark(r.MRd, GREEN, `résistant ${fix(r.MRd, 0)}`, H * 0.07 + H * 0.05);
    txt(g, H, `sollicitant ${fix(r.MEd, 1)} kN·m (${fix(r.taux * 100, 0)} % du moment résistant)`, gx, gy - H * 0.03, 0.04, "#e8f1f7", "left", 600);
    // section
    const sx = W * 0.7, sy = H * 0.2, sw = W * 0.24, sh = H * 0.5;
    const k = Math.min(sw / st.b, sh / st.h), bw = st.b * k, bh = st.h * k, x0 = sx + (sw - bw) / 2;
    g.fillStyle = "#3a4b57"; g.fillRect(x0, sy, bw, bh);
    g.fillStyle = "rgba(77,208,225,0.45)"; g.fillRect(x0, sy, bw, Math.min(bh, r.x * k));
    g.strokeStyle = DIM; g.lineWidth = 2; g.strokeRect(x0, sy, bw, bh);
    g.strokeStyle = "#6fdc8c"; g.lineWidth = 2;
    g.strokeRect(x0 + 8 * k, sy + 8 * k, bw - 16 * k, bh - 16 * k); // cadre
    const dr = Math.max(4, st.diam * k * 0.5);
    g.fillStyle = ORANGE;
    for (let i = 0; i < st.nb; i++) {
      const row = Math.floor(i / 4), nrow = Math.min(4, st.nb - row * 4), kk = i % 4;
      const xx = nrow > 1 ? x0 + 38 * k + (kk * (bw - 76 * k)) / (nrow - 1) : x0 + bw / 2;
      g.beginPath(); g.arc(xx, sy + bh - (38 + row * (st.diam + 25)) * k, dr, 0, Math.PI * 2); g.fill();
    }
    txt(g, H, `x = ${fix(r.x, 0)} mm`, sx + sw / 2, sy + bh + H * 0.06, 0.04, CYAN, "center", 600);
    txt(g, H, `${r.etat}${r.ductile ? "" : ", acier non plastifié"}`, W * 0.04, H * 0.95, 0.045, r.etat === "rupture" ? ORANGE : r.ductile ? GREEN : ORANGE, "left", 700);
  },
  readout(s) {
    const st = s.setup, r = poutre(st);
    const out: Reading[] = [
      { label: "Réglages", value: `${CLASSES[st.classe].name}, ${st.b} × ${st.h} mm, ${st.nb} barres Ø${st.diam}, portée ${fix(st.L, 1)} m, q = ${st.q} kN/m` },
      { label: "Hauteur utile d", value: `${fix(r.d, 1)} mm (enrobage ${30} mm, cadre 8 mm)` },
      { label: "Section d'acier As", value: `${fix(r.As, 0)} mm² (${fix(r.rho * 100, 2)} % de b·d ; minimum ${fix(r.AsMin, 0)} mm², maximum ${fix(r.AsMax, 0)} mm²)` },
      { label: "Hauteur comprimée x", value: `${fix(r.x, 1)} mm (x/d = ${fix(r.xi, 3)}, limite 0,617 pour que l'acier plastifie)` },
      { label: "Moment résistant", value: `${fix(r.MRd, 1)} kN·m` },
      { label: "Poids propre", value: `${fix(r.g, 2)} kN/m (non pondéré)` },
      { label: "Moment sollicitant", value: `${fix(r.MEd, 1)} kN·m, soit ${fix(r.taux * 100, 0)} % du moment résistant` },
      { label: "Moment de fissuration", value: `${fix(r.Mcr, 1)} kN·m (section non fissurée, béton à fctm)` },
      { label: "État", value: r.etat },
      { label: "Charge de rupture", value: r.qRupture > 0 ? `q = ${fix(r.qRupture, 1)} kN/m` : "le poids propre seul dépasse déjà le moment résistant" },
    ];
    if (r.As < r.AsMin) out.push({ label: "Armature minimale", value: "As est sous le minimum réglementaire : rupture fragile dès la fissuration", warn: true });
    if (r.As > r.AsMax) out.push({ label: "Armature maximale", value: "As dépasse le maximum réglementaire (4 % de la section de béton)", warn: true });
    if (!r.ductile) out.push({ label: "Section sur-armée", value: "le béton s'écrase avant que l'acier ne plastifie : rupture brutale, sans préavis", warn: true });
    if (r.etat === "rupture") out.push({ label: "Rupture", value: "le moment sollicitant dépasse le moment résistant", warn: true });
    return out;
  },
});

/* ================================================================== ensoleillement d'une façade */
const solSetup = (v: Record<string, number>): SolSetup => ({ ville: v.ville, jour: v.jour, heure: v.heure, orient: v.orient, debord: v.debord });
interface SolS { setup: SolSetup }
export const ensoleillement = bench<SolS>({
  key: "ensoleillement",
  name: "Soleil et façade : hauteur, éclairement, débord",
  lab: "batiment",
  blurb: "Le soleil décrit chaque jour un arc dont la hauteur dépend de la latitude et de la date par la déclinaison (±23,45° aux solstices). L'instrument calcule sa hauteur et son azimut en heure solaire vraie, puis l'éclairement reçu par une façade verticale en ciel clair (modèle ASHRAE : direct sur la façade selon l'angle d'incidence, plus un diffus simple). Un débord horizontal au-dessus de la fenêtre l'abrite plus ou moins selon la hauteur du soleil. Les valeurs de ciel sont des ordres de grandeur : ni nuages, ni poussière, ni réflexion du sol, ni équation du temps.",
  experiment:
    "À Dakar, relève la hauteur du soleil à midi aux équinoxes et aux solstices : retrouves-tu 90° − latitude + déclinaison ? Cherche les jours où le soleil passe au zénith. Compare l'énergie reçue en une journée par les quatre façades en juin et en décembre. À Paris, cherche la profondeur de débord qui protège entièrement une fenêtre sud en été sans la priver du soleil d'hiver.",
  params: [
    { id: "ville", label: "Ville", min: 0, max: VILLES.length - 1, step: 1, value: 0, options: VILLES.map((c) => c.name) },
    { id: "jour", label: "Jour de l'année", min: 1, max: 365, step: 1, value: 80 },
    { id: "heure", label: "Heure solaire", min: 5, max: 19, step: 0.5, value: 10, unit: "h" },
    { id: "orient", label: "Orientation de la façade", min: 0, max: 3, step: 1, value: 2, options: ORIENTATIONS.map((o) => o) },
    { id: "debord", label: "Profondeur du débord", min: 0, max: 2, step: 0.1, value: 0, unit: "m" },
  ],
  short: { ville: "Ville", jour: "Jour", heure: "Heure", orient: "Façade", debord: "Débord" },
  prop: (ctx, g, s) => {
    const p = maisonProp(ctx, g);
    const st = () => { const i = instant(s.setup); return { hauteur: i.hauteur, azRel: i.azimut - AZ_FACADE[s.setup.orient], ombre: i.ombre, debord: s.setup.debord, jour: i.hauteur > 0 }; };
    return { update: () => p.update?.(st(), {}), tick: () => undefined };
  },
  init: () => ({ setup: { ville: 0, jour: 80, heure: 10, orient: 2, debord: 0 } }),
  update(s, v) { s.setup = solSetup(v); },
  draw(s, g, W, H) {
    const st = s.setup, now = instant(st), lat = VILLES[st.ville].lat;
    title(g, W, H, `${VILLES[st.ville].name.split(" (")[0]}, ${dateDuJour(st.jour)}, façade ${ORIENTATIONS[st.orient].toLowerCase()}`);
    const hs: number[] = [], alt: number[] = [], tot: number[] = [], dir: number[] = [];
    for (let h = 4; h <= 20.001; h += 0.25) {
      const i = instant({ ...st, heure: h });
      hs.push(h); alt.push(Math.max(0, position(lat, st.jour, h).hauteur)); tot.push(i.total); dir.push(i.direct);
    }
    const fx = (v: number) => String(Math.round(v));
    const p1 = plot(g, { x: W * 0.07, y: H * 0.16, w: W * 0.25, h: H * 0.5 }, [4, 20], [0, 90], { xLabel: "heure solaire", yLabel: "hauteur du soleil (°)", nx: 4, ny: 3, fmtX: fx, fmtY: fx });
    p1.line(hs, alt, CYAN, 3);
    if (now.hauteur > 0) { g.fillStyle = ACC; g.beginPath(); g.arc(p1.px(st.heure), p1.py(now.hauteur), 6, 0, Math.PI * 2); g.fill(); }
    const p2 = plot(g, { x: W * 0.42, y: H * 0.16, w: W * 0.25, h: H * 0.5 }, [4, 20], [0, 1000], { xLabel: "heure solaire", yLabel: "éclairement façade (W/m²)", nx: 4, ny: 5, fmtX: fx, fmtY: fx });
    p2.line(hs, tot, ORANGE, 3);
    p2.line(hs, dir, "#e8f1f7", 1.5);
    if (now.hauteur > 0) { g.fillStyle = ACC; g.beginPath(); g.arc(p2.px(st.heure), p2.py(now.total), 6, 0, Math.PI * 2); g.fill(); }
    // coupe : mur, débord, fenêtre, rayon
    const k = H * 0.13, wx = W * 0.77, wy = H * 0.2;
    g.fillStyle = "#3a4b57"; g.fillRect(wx - 10, wy - 6, 10, 3.6 * k);
    g.fillStyle = "#7fb7d8"; g.fillRect(wx - 10, wy + FENETRE_HAUT * k, 10, FENETRE_H * k);
    const D = st.debord;
    if (D > 0) { g.fillStyle = "#b4b8ba"; g.fillRect(wx, wy - 6, D * k, 8); }
    if (now.hauteur > 0 && now.devant) {
      const dg = ((now.azimut - AZ_FACADE[st.orient]) * Math.PI) / 180, tanO = Math.tan((now.hauteur * Math.PI) / 180) / Math.cos(dg);
      const len = 1.8, sxr = wx + len * k, syr = wy - len * k * tanO;
      g.strokeStyle = ACC; g.lineWidth = 2;
      g.beginPath(); g.moveTo(sxr, Math.max(H * 0.1, syr)); g.lineTo(wx, wy); g.stroke();
      if (D > 0) {
        const drop = Math.min(3.4, D * tanO);
        g.strokeStyle = ORANGE; g.lineWidth = 5;
        g.beginPath(); g.moveTo(wx - 4, wy); g.lineTo(wx - 4, wy + drop * k); g.stroke();
      }
    }
    txt(g, H, "coupe (profil)", wx + W * 0.05, H * 0.75, 0.036, DIM, "center");
    const j = jour(st);
    const bas = H * 0.86;
    txt(g, H, now.hauteur > 0 ? `hauteur ${fix(now.hauteur, 1)}°, ${Math.abs(now.azimut) < 0.5 ? "plein sud" : `azimut ${fix(Math.abs(now.azimut), 0)}° ${now.azimut < 0 ? "est" : "ouest"} du sud`}` : "le soleil est sous l'horizon", W * 0.04, bas, 0.044, "#e8f1f7", "left", 600);
    txt(g, H, `façade : ${fix(now.total, 0)} W/m²${st.debord > 0 && now.devant ? `, fenêtre ombrée à ${fix(now.ombre * 100, 0)} %` : ""}   |   journée : ${fix(j.energie, 2)} kWh/m²`, W * 0.04, bas + H * 0.075, 0.042, ACC, "left", 600);
  },
  readout(s) {
    const st = s.setup, now = instant(st), j = jour(st), lat = VILLES[st.ville].lat;
    const out: Reading[] = [
      { label: "Réglages", value: `${VILLES[st.ville].name}, jour ${st.jour} (${dateDuJour(st.jour)}), ${fix(st.heure, 1)} h solaire, façade ${ORIENTATIONS[st.orient].toLowerCase()}, débord ${fix(st.debord, 1)} m` },
      { label: "Déclinaison du soleil", value: `${fix(j.dec, 2)}°` },
      { label: "Hauteur du soleil à midi solaire", value: `${fix(j.hMidi, 1)}°` },
      { label: "Durée du jour", value: j.duree >= 24 ? "24 h (soleil de minuit)" : j.duree <= 0 ? "0 h (nuit polaire)" : `${fix(j.duree, 2)} h, du lever à ${fix(j.lever as number, 2)} h au coucher à ${fix(j.coucher as number, 2)} h` },
      { label: "Hauteur du soleil à l'instant choisi", value: now.hauteur > 0 ? `${fix(now.hauteur, 1)}°` : `${fix(now.hauteur, 1)}° (sous l'horizon)` },
      { label: "Azimut", value: now.hauteur > 0 ? `${fix(Math.abs(now.azimut), 1)}° ${Math.abs(now.azimut) < 0.05 ? "(plein sud)" : now.azimut < 0 ? "à l'est du sud" : "à l'ouest du sud"}` : "soleil couché" },
      { label: "Éclairement direct normal", value: `${fix(now.Gdn, 0)} W/m²` },
      { label: "Éclairement reçu par la façade", value: now.total > 0 ? `${fix(now.total, 0)} W/m² (direct ${fix(now.direct, 0)} + diffus ${fix(now.diffus, 0)})` : "aucun" },
      { label: "Énergie reçue dans la journée", value: `${fix(j.energie, 2)} kWh/m² sur la façade ${ORIENTATIONS[st.orient].toLowerCase()}` },
    ];
    if (st.debord > 0) {
      out.push({ label: "Fenêtre ombrée à l'instant choisi", value: now.devant ? `${fix(now.ombre * 100, 0)} % (fenêtre de ${FENETRE_H} m de haut, située ${FENETRE_HAUT} m sous le débord)` : "le soleil n'est pas devant la façade" });
      out.push({ label: "Énergie journalière avec débord", value: `${fix(j.energieAvecDebord, 2)} kWh/m² (au lieu de ${fix(j.energie, 2)})` });
    }
    if (Math.abs(lat) < 25 && j.hMidi > 85) out.push({ label: "Soleil presque au zénith", value: "à midi les façades verticales ne reçoivent presque plus de direct : c'est la toiture qui chauffe", warn: true });
    return out;
  },
});
